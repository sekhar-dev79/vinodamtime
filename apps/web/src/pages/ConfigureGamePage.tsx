import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  Crown,
  Gamepad2,
  Mic,
  Minus,
  Play,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  applyRecommendedPreset,
  calculateRewardPool,
  distributePoolEqually,
} from '@vinodam/coin-engine';
import {
  AUTO_CALL_PRESET_SECONDS,
  MAX_TICKETS_PER_PLAYER,
  SUPPORTED_LOCALES_META,
  TICKET_COST_PRESETS,
} from '@vinodam/config';
import { createDefaultJaldiFiveConfig } from '@vinodam/game-jaldi-five';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type {
  CallingMode,
  ClaimMode,
  GenericGameStateDto,
  HostParticipationMode,
  JaldiFiveConfig,
  JaldiGameStateDto,
  JaldiPatternConfig,
  Locale,
  RoomDto,
  TiePolicy,
  UnclaimedPolicy,
} from '@vinodam/shared-types';
import { Avatar, Badge, Button, Card, cn, Input, Select, Switch } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

function normalizeConfig(raw: JaldiFiveConfig | null | undefined): JaldiFiveConfig {
  const defaults = createDefaultJaldiFiveConfig();
  if (!raw) return defaults;
  return {
    ...defaults,
    ...raw,
    hostMode: raw.hostMode ?? 'play_and_call',
    paymentMode: raw.paymentMode ?? 'postpaid',
    finishCondition: raw.finishCondition ?? 'full_house_or_90',
    playerTicketOverrides:
      raw.playerTicketOverrides && typeof raw.playerTicketOverrides === 'object'
        ? raw.playerTicketOverrides
        : {},
    patterns:
      Array.isArray(raw.patterns) && raw.patterns.length > 0 ? raw.patterns : defaults.patterns,
  };
}

export const ConfigureGamePage: React.FC = () => {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').toUpperCase();
  const navigate = useNavigate();

  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const setRoom = useAppStore((s) => s.setRoom);
  const setJaldiState = useAppStore((s) => s.setJaldiState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const [config, setConfig] = useState<JaldiFiveConfig>(() =>
    normalizeConfig(room?.pendingConfig as unknown as JaldiFiveConfig | null),
  );
  const [autoMode, setAutoMode] = useState<'priority' | 'equal' | 'manual'>('priority');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customKind, setCustomKind] = useState<'count' | 'range'>('range');
  const [customMin, setCustomMin] = useState(1);
  const [customMax, setCustomMax] = useState(45);
  const [customCount, setCustomCount] = useState(6);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (room || !session || !roomCode) return;
    const sock = connectSocket();
    emitWithAck<{ room: RoomDto; game: JaldiGameStateDto | GenericGameStateDto | null }>((cb) =>
      sock.emit('room:reconnect', { roomCode }, cb),
    )
      .then((res) => {
        if (res.room) {
          setRoom(res.room);
          setConfig(normalizeConfig(res.room.pendingConfig as unknown as JaldiFiveConfig | null));
        }
      })
      .catch(() => {});
  }, [room, session, roomCode, connectSocket, setRoom]);

  const players = room?.players ?? [];
  const coinEnabled = (room?.coinConfig?.enabled ?? true) && !config.coinFree;

  // Compute live per-player ticket counts honoring Host Participation Mode + Lobby requests!
  const ticketCounts = useMemo(() => {
    const overrides = config.playerTicketOverrides ?? {};
    const map: Record<string, number> = {};
    for (const p of players) {
      if (p.isHost && config.hostMode === 'only_call') {
        map[p.playerId] = 0;
      } else {
        const requested = overrides[p.playerId] ?? (p.requestedTickets >= 1 ? p.requestedTickets : 1);
        map[p.playerId] = Math.max(1, Math.min(MAX_TICKETS_PER_PLAYER, requested));
      }
    }
    return map;
  }, [players, config.playerTicketOverrides, config.hostMode]);

  const totalTickets = Object.values(ticketCounts).reduce((s, c) => s + c, 0);
  const totalPool = coinEnabled ? totalTickets * config.coinsPerTicket : 0;

  // Live auto-apply Smart Priority or Equal Split whenever pool or enabled patterns change!
  const effectivePatterns = useMemo(() => {
    if (!coinEnabled || totalPool <= 0) return config.patterns;
    if (autoMode === 'priority') return applyRecommendedPreset(totalPool, config.patterns);
    if (autoMode === 'equal') return distributePoolEqually(totalPool, config.patterns);
    return config.patterns;
  }, [coinEnabled, totalPool, autoMode, config.patterns]);

  const poolSummary = useMemo(
    () => calculateRewardPool(ticketCounts, config.coinsPerTicket, !coinEnabled, effectivePatterns),
    [ticketCounts, config.coinsPerTicket, coinEnabled, effectivePatterns],
  );

  if (!room) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-4">
        <p className="text-sm text-[var(--vt-fg-muted)]">Loading room {roomCode}...</p>
        <Link to={`/rooms/${roomCode}`}><Button>Back to Lobby</Button></Link>
      </div>
    );
  }

  const sock = connectSocket();

  const handleAdjustPlayerTicket = (playerId: string, nextCount: number) => {
    const clamped = Math.max(1, Math.min(MAX_TICKETS_PER_PLAYER, nextCount));
    setConfig((prev) => ({
      ...prev,
      playerTicketOverrides: { ...(prev.playerTicketOverrides ?? {}), [playerId]: clamped },
    }));
    // Sync straight to lobby so every player sees the host's distribution live!
    sock.emit('room:set-ticket-request', { roomCode: room.roomCode, ticketCount: clamped, targetPlayerId: playerId }, () => {});
  };

  const updatePattern = (id: string, patch: Partial<JaldiPatternConfig>) => {
    setConfig((prev) => ({
      ...prev,
      patterns: prev.patterns.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleManualRewardChange = (id: string, val: number) => {
    const base = effectivePatterns.map((p) => (p.id === id ? { ...p, rewardCoins: Math.max(0, Math.floor(val) || 0) } : p));
    setAutoMode('manual');
    setConfig((prev) => ({ ...prev, rewardDistributionMode: 'manual', patterns: base }));
  };

  const handleAddCustomPattern = () => {
    const clean = customLabel.trim();
    if (clean.length < 2) return;
    const id = `custom_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 22)}_${Date.now().toString(36).slice(-3)}`;
    const newPattern: JaldiPatternConfig = {
      id,
      type: 'custom',
      label: clean,
      description:
        customKind === 'count'
          ? `First ${customCount} called numbers present on ticket.`
          : `All ticket numbers between ${customMin} and ${customMax}.`,
      enabled: true,
      rewardCoins: 0,
      order: config.patterns.length + 1,
      maxWinners: 1,
      customRule:
        customKind === 'count'
          ? { kind: 'count', targetCount: customCount }
          : { kind: 'range', rangeMin: customMin, rangeMax: customMax, minEligibleCells: 1 },
    };
    setConfig((prev) => ({ ...prev, patterns: [...prev.patterns, newPattern] }));
    setCustomLabel('');
  };

  const handleStart = async () => {
    setError(null);
    if (totalTickets < 1) {
      setError('Give at least 1 player a ticket before starting.');
      return;
    }
    if (!poolSummary.valid) {
      setError(poolSummary.errors[0] ?? 'Please fix reward distribution errors.');
      return;
    }
    setSubmitting(true);
    try {
      const finalCfg: JaldiFiveConfig = {
        ...config,
        coinFree: !coinEnabled,
        callingMode: config.hostMode === 'only_play' ? 'automatic' : config.callingMode,
        playerTicketOverrides: ticketCounts,
        patterns: effectivePatterns,
        distributionConfirmed: true,
      };
      const updatedRoom = await emitWithAck<RoomDto>((cb) =>
        sock.emit(
          'game:configure',
          { roomCode: room.roomCode, gameId: 'jaldi-five', config: finalCfg as unknown as Record<string, unknown> },
          cb,
        ),
      );
      setRoom(updatedRoom);

      const started = await emitWithAck<JaldiGameStateDto | GenericGameStateDto>((cb) =>
        sock.emit('game:start', { roomCode: room.roomCode, idempotencyKey: createIdempotencyKey('jf-start') }, cb),
      );
      if ('drawnNumbers' in started) setJaldiState(started);
      pushToast('Tickets distributed & fairness locked! Let’s play!', 'success');

      // Route host cleanly based on chosen participation mode
      if (finalCfg.hostMode === 'only_play') {
        navigate(`/rooms/${room.roomCode}/play`);
      } else {
        navigate(`/rooms/${room.roomCode}/host`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Jaldi Five.');
    } finally {
      setSubmitting(false);
    }
  };

  const HOST_MODES: ReadonlyArray<{
    id: HostParticipationMode;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'play_and_call', title: 'Play & Call', desc: 'Get tickets + call numbers', icon: Crown },
    { id: 'only_play', title: 'Only Play', desc: 'Get tickets + Auto-Call ON', icon: Gamepad2 },
    { id: 'only_call', title: 'Only Call', desc: 'Caller & TV screen (0 tickets)', icon: Mic },
  ];

  const sortedEnabled = effectivePatterns
    .filter((p) => p.enabled)
    .slice()
    .sort((a, b) => b.rewardCoins - a.rewardCoins);

  return (
    <div className="mx-auto max-w-3xl px-3 sm:px-4 py-4 sm:py-6 pb-32 sm:pb-12 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/rooms/${room.roomCode}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]">
          <ArrowLeft className="h-4 w-4" /> Lobby
        </Link>
        <Badge tone="primary" className="font-mono">{room.roomCode}</Badge>
      </div>

      <div>
        <h1 className="vt-heading text-2xl sm:text-3xl font-extrabold">Distribute Tickets &amp; Rewards</h1>
        <p className="text-xs sm:text-sm text-[var(--vt-fg-muted)]">
          Set ticket value, confirm each member&apos;s tickets (1–5), and review priority rewards.
        </p>
      </div>

      {/* 1. Host Mode Selector */}
      <Card className="p-4 space-y-2.5">
        <h2 className="vt-heading text-base font-bold">1. How do you want to participate?</h2>
        <div className="grid grid-cols-3 gap-2">
          {HOST_MODES.map((m) => {
            const Icon = m.icon;
            const active = config.hostMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    hostMode: m.id,
                    callingMode: m.id === 'only_play' ? 'automatic' : prev.callingMode,
                  }))
                }
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border-2 p-2.5 sm:p-3 text-center transition-all',
                  active
                    ? 'border-[var(--vt-primary)] bg-[color-mix(in_srgb,var(--vt-primary)_12%,transparent)] text-[var(--vt-fg)] shadow-sm'
                    : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg-muted)] hover:border-[var(--vt-border-strong)]',
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'text-[var(--vt-primary)]')} />
                <span className="text-xs sm:text-sm font-extrabold leading-tight">{m.title}</span>
                <span className="text-[10px] leading-tight opacity-85 hidden sm:block">{m.desc}</span>
              </button>
            );
          })}
        </div>
        {config.hostMode === 'only_play' && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[color-mix(in_srgb,var(--vt-accent)_12%,transparent)] px-3 py-2 text-xs font-semibold">
            <span>Auto-call enabled! Interval:</span>
            <select
              aria-label="Auto-call speed"
              value={config.autoIntervalSeconds}
              onChange={(e) => setConfig((prev) => ({ ...prev, autoIntervalSeconds: Number(e.target.value) }))}
              className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)] px-2 py-1 text-xs font-bold"
            >
              {AUTO_CALL_PRESET_SECONDS.map((s) => (
                <option key={s} value={s}>{s}s</option>
              ))}
            </select>
          </div>
        )}
      </Card>

      {/* 2. Per-Ticket Value */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="vt-heading text-base font-bold">2. Ticket Value (Per Ticket)</h2>
          <Switch
            checked={config.coinFree}
            onChange={(v) => setConfig((prev) => ({ ...prev, coinFree: v }))}
            label="Free"
          />
        </div>
        {!config.coinFree && (
          <>
            <div className="flex flex-wrap gap-2">
              {TICKET_COST_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, coinsPerTicket: amt }))}
                  className={cn(
                    'min-h-[40px] min-w-[54px] rounded-xl border-2 px-3 text-sm font-extrabold tabular-nums transition-all',
                    config.coinsPerTicket === amt
                      ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                      : 'border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-[var(--vt-border-strong)]',
                  )}
                >
                  {amt}
                </button>
              ))}
              <input
                type="number"
                aria-label="Custom ticket value"
                min={1}
                max={10000}
                value={config.coinsPerTicket}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, coinsPerTicket: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))
                }
                className="min-h-[40px] w-24 rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-3 text-center text-sm font-extrabold tabular-nums"
                placeholder="Custom"
              />
            </div>
            <p className="text-[11px] text-[var(--vt-fg-muted)]">
              Friendly group score tracking only — no real-money payments or wallets inside VinodamTime.
            </p>

            {/* Settlement Mode: Post-Paid vs Pre-Paid */}
            <div className="pt-2 border-t border-[var(--vt-border)] space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--vt-fg-muted)]">
                Settlement Mode
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={config.paymentMode !== 'prepaid'}
                  onClick={() => setConfig((prev) => ({ ...prev, paymentMode: 'postpaid' }))}
                  className={cn(
                    'rounded-2xl border-2 p-3 text-left transition-all',
                    config.paymentMode !== 'prepaid'
                      ? 'border-[var(--vt-primary)] bg-[color-mix(in_srgb,var(--vt-primary)_12%,transparent)] shadow-sm'
                      : 'border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-[var(--vt-border-strong)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">Post-Paid</span>
                    <Badge tone={config.paymentMode !== 'prepaid' ? 'primary' : 'neutral'}>Settle After</Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--vt-fg-muted)]">
                    Start at 0 — play first, then see exact <strong>who gives to whom</strong> at results.
                  </p>
                </button>
                <button
                  type="button"
                  aria-pressed={config.paymentMode === 'prepaid'}
                  onClick={() => setConfig((prev) => ({ ...prev, paymentMode: 'prepaid' }))}
                  className={cn(
                    'rounded-2xl border-2 p-3 text-left transition-all',
                    config.paymentMode === 'prepaid'
                      ? 'border-[var(--vt-primary)] bg-[color-mix(in_srgb,var(--vt-primary)_12%,transparent)] shadow-sm'
                      : 'border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-[var(--vt-border-strong)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">Pre-Paid</span>
                    <Badge tone={config.paymentMode === 'prepaid' ? 'success' : 'neutral'}>Exact Upfront</Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--vt-fg-muted)]">
                    Everyone starts with their <strong>exact ticket amount</strong> locked in the pool &amp; settled to winners.
                  </p>
                </button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* 3. Per-Member Ticket Distribution (Host sees everyone's raised count!) */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="vt-heading text-base font-bold">3. Tickets per Member (1–5)</h2>
          <Badge tone="accent">{totalTickets} total ticket{totalTickets === 1 ? '' : 's'}</Badge>
        </div>
        <ul className="space-y-2">
          {players.map((p) => {
            const cnt = ticketCounts[p.playerId] ?? 0;
            const hostExcluded = p.isHost && config.hostMode === 'only_call';
            return (
              <li
                key={p.playerId}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar avatarId={p.avatarId} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate flex items-center gap-1">
                      {p.nickname} {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                    </p>
                    <p className="text-xs text-[var(--vt-fg-muted)] tabular-nums">
                      {hostExcluded
                        ? 'Caller only (0 tickets)'
                        : coinEnabled
                          ? `${cnt} × ${config.coinsPerTicket} = ${cnt * config.coinsPerTicket}`
                          : `${cnt} ticket${cnt === 1 ? '' : 's'}`}
                    </p>
                  </div>
                </div>
                {!hostExcluded && (
                  <div className="inline-flex items-center rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] p-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease tickets for ${p.nickname}`}
                      disabled={cnt <= 1}
                      onClick={() => handleAdjustPlayerTicket(p.playerId, cnt - 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--vt-surface-muted)] disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-extrabold tabular-nums">{cnt}</span>
                    <button
                      type="button"
                      aria-label={`Increase tickets for ${p.nickname}`}
                      disabled={cnt >= MAX_TICKETS_PER_PLAYER}
                      onClick={() => handleAdjustPlayerTicket(p.playerId, cnt + 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--vt-surface-muted)] disabled:opacity-35"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {/* 4. Auto Priority Rewards */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="vt-heading text-base font-bold flex items-center gap-1.5">
            <Trophy className="h-4 w-4 text-amber-500" />
            4. Rewards ({coinEnabled ? `${poolSummary.allocatedPool}/${totalPool}` : 'Free'})
          </h2>
          {coinEnabled && (
            <div className="flex gap-1.5">
              <Button size="sm" variant={autoMode === 'priority' ? 'primary' : 'outline'} onClick={() => setAutoMode('priority')}>
                Smart Priority
              </Button>
              <Button size="sm" variant={autoMode === 'equal' ? 'primary' : 'outline'} onClick={() => setAutoMode('equal')}>
                Equal
              </Button>
            </div>
          )}
        </div>

        <p className="text-[11px] text-[var(--vt-fg-muted)]">
          Priority order: <strong>Full House (highest)</strong> → <strong>Early Five</strong> → <strong>Top / Middle / Bottom Lines (equal)</strong> → extra patterns.
        </p>

        {/* Clean Enabled Summary List */}
        <div className="space-y-2">
          {sortedEnabled.map((p) => (
            <div
              key={p.id}
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5',
                p.type === 'full_house'
                  ? 'border-[var(--vt-accent)] bg-[color-mix(in_srgb,var(--vt-accent)_10%,transparent)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate">
                  {p.type === 'full_house' ? '👑 ' : p.type === 'early_five' ? '⚡ ' : ''}
                  {p.label}
                </p>
                <p className="text-[11px] text-[var(--vt-fg-muted)] truncate">{p.description}</p>
              </div>
              {coinEnabled ? (
                <input
                  type="number"
                  aria-label={`Reward for ${p.label}`}
                  min={0}
                  max={100000}
                  value={p.rewardCoins}
                  onChange={(e) => handleManualRewardChange(p.id, Number(e.target.value))}
                  className="w-20 min-h-[38px] shrink-0 rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] px-2 text-right text-sm font-extrabold tabular-nums"
                />
              ) : (
                <Badge tone="neutral">Fun Win</Badge>
              )}
            </div>
          ))}
        </div>

        {!poolSummary.valid && (
          <p role="alert" className="text-xs font-bold text-[#DC2626]">
            {poolSummary.errors[0]}
          </p>
        )}
      </Card>

      {/* Expandable More Patterns & Rules (keeps mobile super clean!) */}
      <details
        open={showAdvanced}
        onToggle={(e) => setShowAdvanced((e.target as HTMLDetailsElement).open)}
        className="vt-card overflow-hidden"
      >
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-extrabold list-none">
          <span>More Patterns, Calling Speed &amp; Voice Options</span>
          <ChevronDown className={cn('h-4 w-4 transition-transform', showAdvanced && 'rotate-180')} />
        </summary>
        <div className="border-t border-[var(--vt-border)] p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Calling Mode"
              value={config.hostMode === 'only_play' ? 'automatic' : config.callingMode}
              disabled={config.hostMode === 'only_play'}
              onChange={(e) => setConfig((prev) => ({ ...prev, callingMode: e.target.value as CallingMode }))}
            >
              <option value="manual">Manual Next</option>
              <option value="automatic">Auto Timer</option>
            </Select>
            <Select
              label="Speed (sec)"
              value={config.autoIntervalSeconds}
              onChange={(e) => setConfig((prev) => ({ ...prev, autoIntervalSeconds: Number(e.target.value) }))}
            >
              {AUTO_CALL_PRESET_SECONDS.map((s) => (
                <option key={s} value={s}>{s}s</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Claim Mode"
              value={config.claimMode}
              onChange={(e) => setConfig((prev) => ({ ...prev, claimMode: e.target.value as ClaimMode }))}
            >
              <option value="manual">Manual Claim</option>
              <option value="auto_detect_manual_confirm">Auto Detect</option>
              <option value="automatic">Auto Award</option>
            </Select>
            <Select
              label="Voice Language"
              value={config.voiceLocale}
              onChange={(e) => setConfig((prev) => ({ ...prev, voiceLocale: e.target.value as Locale }))}
            >
              {SUPPORTED_LOCALES_META.map((l) => (
                <option key={l.code} value={l.code}>{l.nativeLabel}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Tie Policy" value={config.tiePolicy} onChange={(e) => setConfig((prev) => ({ ...prev, tiePolicy: e.target.value as TiePolicy }))}>
              <option value="same_draw_shared">Split on Same Draw</option>
              <option value="first_valid_claim">First Claim Wins</option>
            </Select>
            <Select label="Unclaimed Policy" value={config.unclaimedPolicy} onChange={(e) => setConfig((prev) => ({ ...prev, unclaimedPolicy: e.target.value as UnclaimedPolicy }))}>
              <option value="refund_proportional">Refund Proportionally</option>
              <option value="allocate_to_full_house">Add to Full House</option>
            </Select>
          </div>
          <Select
            label="End Game When"
            value={config.finishCondition ?? 'full_house_or_90'}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                finishCondition: e.target.value as JaldiFiveConfig['finishCondition'],
              }))
            }
          >
            <option value="full_house_or_90">Full House is Won (Show Results Immediately)</option>
            <option value="all_patterns_or_90">All Patterns are Won (or 90 Called)</option>
            <option value="all_90">All 90 Numbers are Called</option>
          </Select>
          <Switch label="Voice Announcements" checked={config.voiceEnabled} onChange={(v) => setConfig((prev) => ({ ...prev, voiceEnabled: v }))} />
          <Switch label="Auto-Mark Tickets" checked={config.autoMark} onChange={(v) => setConfig((prev) => ({ ...prev, autoMark: v }))} />
          <Switch label="A wrong claim puts the ticket out" checked={config.bogeyRule === 'ticket_out'} onChange={(v) => setConfig((prev) => ({ ...prev, bogeyRule: v ? 'ticket_out' : 'warn' }))} />
          <Switch label="Allow Multiple Wins / Ticket" checked={config.allowMultiPatternPerTicket} onChange={(v) => setConfig((prev) => ({ ...prev, allowMultiPatternPerTicket: v }))} />

          {/* Enable/disable extra patterns */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--vt-border)]">
            <p className="text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Toggle Patterns</p>
            <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto">
              {config.patterns.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={p.enabled}
                    onChange={(e) => updatePattern(p.id, { enabled: e.target.checked })}
                    className="accent-[var(--vt-primary)]"
                  />
                  <span className="truncate flex-1">{p.label}</span>
                  {p.type === 'custom' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setConfig((prev) => ({ ...prev, patterns: prev.patterns.filter((x) => x.id !== p.id) }));
                      }}
                      className="text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
              ))}
            </div>
          </div>

          {/* Safe declarative custom pattern */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--vt-border)]">
            <input
              placeholder="Custom pattern name"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              className="flex-1 min-w-[140px] h-9 rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-2.5 text-xs"
            />
            <select
              value={customKind}
              onChange={(e) => setCustomKind(e.target.value as 'count' | 'range')}
              className="h-9 rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-2 text-xs"
            >
              <option value="range">Range</option>
              <option value="count">Count</option>
            </select>
            {customKind === 'range' ? (
              <>
                <input type="number" min={1} max={90} value={customMin} onChange={(e) => setCustomMin(Number(e.target.value))} className="w-14 h-9 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 text-xs" />
                <input type="number" min={1} max={90} value={customMax} onChange={(e) => setCustomMax(Number(e.target.value))} className="w-14 h-9 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 text-xs" />
              </>
            ) : (
              <input type="number" min={1} max={15} value={customCount} onChange={(e) => setCustomCount(Number(e.target.value))} className="w-14 h-9 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 text-xs" />
            )}
            <Button size="sm" variant="secondary" type="button" onClick={handleAddCustomPattern}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
      </details>

      {/* Sticky Bottom Launch Bar */}
      <div className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 border-t border-[var(--vt-border)] bg-[var(--vt-surface)] px-4 pt-3 pb-4 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="mx-auto max-w-3xl flex flex-col gap-1.5">
          {error && <p role="alert" className="text-xs font-bold text-[#DC2626]">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase text-[var(--vt-fg-muted)]">
                {totalTickets} ticket{totalTickets === 1 ? '' : 's'}
                {coinEnabled ? ` · ${config.paymentMode === 'prepaid' ? 'Pre-Paid' : 'Post-Paid'}` : ''}
                {` · ${config.hostMode.replace(/_/g, ' ')}`}
              </p>
              <p className="vt-heading text-lg font-extrabold text-[var(--vt-primary)] tabular-nums truncate">
                {coinEnabled ? `Pool: ${totalPool}` : 'Free Fun Mode'}
              </p>
            </div>
            <Button
              size="lg"
              variant="primary"
              loading={submitting}
              disabled={!poolSummary.valid || totalTickets < 1}
              onClick={handleStart}
            >
              <Play className="h-5 w-5" /> Start Game
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
