import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Play, Plus, Trash2 } from 'lucide-react';
import {
  applyRecommendedPreset,
  calculateRewardPool,
  distributePoolByPercentages,
  distributePoolEqually,
} from '@vinodam/coin-engine';
import { AUTO_CALL_PRESET_SECONDS, MAX_TICKETS_PER_PLAYER, SUPPORTED_LOCALES_META } from '@vinodam/config';
import { createDefaultJaldiFiveConfig } from '@vinodam/game-jaldi-five';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type {
  CallingMode,
  ClaimMode,
  GenericGameStateDto,
  JaldiFiveConfig,
  JaldiGameStateDto,
  JaldiPatternConfig,
  Locale,
  RoomDto,
  TiePolicy,
  UnclaimedPolicy,
} from '@vinodam/shared-types';
import { Badge, Button, Card, Input, Select, Switch } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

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

  const normalizeConfig = (raw: JaldiFiveConfig | null | undefined): JaldiFiveConfig => {
    const defaults = createDefaultJaldiFiveConfig();
    if (!raw) return defaults;
    return {
      ...defaults,
      ...raw,
      playerTicketOverrides:
        raw.playerTicketOverrides && typeof raw.playerTicketOverrides === 'object'
          ? raw.playerTicketOverrides
          : {},
      patterns:
        Array.isArray(raw.patterns) && raw.patterns.length > 0
          ? raw.patterns
          : defaults.patterns,
    };
  };

  const [config, setConfig] = useState<JaldiFiveConfig>(() =>
    normalizeConfig(room?.pendingConfig as unknown as JaldiFiveConfig | null),
  );

  // Auto-reconnect room on direct navigation or page refresh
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

  const [customLabel, setCustomLabel] = useState('');
  const [customKind, setCustomKind] = useState<'count' | 'range'>('range');
  const [customMin, setCustomMin] = useState(1);
  const [customMax, setCustomMax] = useState(45);
  const [customCount, setCustomCount] = useState(6);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const players = room?.players ?? [];
  const coinEnabled = (room?.coinConfig?.enabled ?? true) && !config.coinFree;

  const ticketCounts = useMemo(() => {
    const overrides = config.playerTicketOverrides ?? {};
    const map: Record<string, number> = {};
    for (const p of players) {
      map[p.playerId] = overrides[p.playerId] ?? config.ticketsPerPlayer;
    }
    return map;
  }, [players, config.playerTicketOverrides, config.ticketsPerPlayer]);

  const poolSummary = useMemo(
    () => calculateRewardPool(ticketCounts, config.coinsPerTicket, !coinEnabled, config.patterns),
    [ticketCounts, config.coinsPerTicket, coinEnabled, config.patterns],
  );

  if (!room) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center space-y-4">
        <p>Open the room lobby first to configure Jaldi Five.</p>
        <Link to={`/rooms/${roomCode}`}><Button>Back to Lobby</Button></Link>
      </div>
    );
  }

  const updatePattern = (id: string, patch: Partial<JaldiPatternConfig>) => {
    setConfig((prev) => ({
      ...prev,
      distributionConfirmed: false,
      patterns: prev.patterns.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleApplyPreset = (mode: 'recommended' | 'equal' | 'classic_pct') => {
    let nextPatterns = config.patterns;
    if (mode === 'recommended') {
      nextPatterns = applyRecommendedPreset(poolSummary.totalPool, config.patterns);
    } else if (mode === 'equal') {
      nextPatterns = distributePoolEqually(poolSummary.totalPool, config.patterns);
    } else {
      const pcts: Record<string, number> = {};
      for (const p of config.patterns) {
        if (!p.enabled) continue;
        pcts[p.id] = p.type === 'full_house' ? 40 : p.type === 'early_five' ? 20 : 15;
      }
      nextPatterns = distributePoolByPercentages(poolSummary.totalPool, config.patterns, pcts);
    }
    setConfig((prev) => ({
      ...prev,
      rewardDistributionMode: mode === 'equal' ? 'equal' : mode === 'classic_pct' ? 'percentage' : 'preset',
      distributionConfirmed: false,
      patterns: nextPatterns,
    }));
  };

  const handleAutoAllocateRemaining = () => {
    if (poolSummary.remainingPool <= 0) return;
    const enabled = config.patterns.filter((p) => p.enabled);
    const target = enabled.find((p) => p.type === 'full_house') ?? enabled[enabled.length - 1];
    if (!target) return;
    updatePattern(target.id, { rewardCoins: target.rewardCoins + poolSummary.remainingPool });
  };

  const handleAddCustomPattern = () => {
    const clean = customLabel.trim();
    if (clean.length < 2) return;
    const id = `custom_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}_${Date.now().toString(36).slice(-3)}`;
    const newPattern: JaldiPatternConfig = {
      id,
      type: 'custom',
      label: clean,
      description:
        customKind === 'count'
          ? `First ${customCount} called numbers present on your ticket.`
          : `All ticket numbers between ${customMin} and ${customMax} (min 1 required).`,
      enabled: true,
      rewardCoins: 0,
      order: config.patterns.length + 1,
      maxWinners: 1,
      customRule:
        customKind === 'count'
          ? { kind: 'count', targetCount: customCount }
          : { kind: 'range', rangeMin: customMin, rangeMax: customMax, minEligibleCells: 1 },
    };
    setConfig((prev) => ({
      ...prev,
      distributionConfirmed: false,
      patterns: [...prev.patterns, newPattern],
    }));
    setCustomLabel('');
  };

  const handleSaveAndStart = async () => {
    setError(null);
    if (!poolSummary.valid) {
      setError(poolSummary.errors[0] ?? 'Fix reward pool errors before starting.');
      return;
    }
    if (coinEnabled && !config.distributionConfirmed) {
      setError('Please check "Confirm Reward Distribution" before starting.');
      return;
    }
    setSubmitting(true);
    try {
      const sock = connectSocket();
      const updatedRoom = await emitWithAck<typeof room>((cb) =>
        sock.emit(
          'game:configure',
          {
            roomCode: room.roomCode,
            gameId: 'jaldi-five',
            config: { ...config, coinFree: !coinEnabled } as unknown as Record<string, unknown>,
          },
          cb,
        ),
      );
      setRoom(updatedRoom);

      const started = await emitWithAck<JaldiGameStateDto | GenericGameStateDto>((cb) =>
        sock.emit('game:start', { roomCode: room.roomCode, idempotencyKey: createIdempotencyKey('jf-start') }, cb),
      );
      if ('drawnNumbers' in started) setJaldiState(started);
      pushToast('Tickets generated & fairness commitment locked!', 'success');
      navigate(`/rooms/${room.roomCode}/host`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Jaldi Five.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/rooms/${room.roomCode}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]">
            <ArrowLeft className="h-4 w-4" /> Back to Lobby
          </Link>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold">Configure Jaldi Five</h1>
          <p className="text-sm text-[var(--vt-fg-muted)]">
            Rules, ticket counts, and reward distribution lock once the first number is drawn.
          </p>
        </div>
        <Badge tone="primary">{players.length} player(s) · {poolSummary.totalTickets} ticket(s)</Badge>
      </div>

      {/* Live Pool Banner */}
      <Card className="border-2 border-[var(--vt-gold)]/50 bg-[var(--vt-bg)] p-4 sm:p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div>
            <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">Total Tickets</span>
            <p className="font-display text-2xl font-extrabold tabular-nums">{poolSummary.totalTickets}</p>
          </div>
          <div>
            <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">Total Pool</span>
            <p className="font-display text-2xl font-extrabold tabular-nums text-[var(--vt-primary)]">
              {coinEnabled ? `${poolSummary.totalPool}` : 'Free'}
            </p>
          </div>
          <div>
            <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">Allocated</span>
            <p className="font-display text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {coinEnabled ? `${poolSummary.allocatedPool}` : '—'}
            </p>
          </div>
          <div>
            <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">Remaining</span>
            <p className="font-display text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
              {coinEnabled ? `${poolSummary.remainingPool}` : '—'}
            </p>
          </div>
        </div>
        {!poolSummary.valid && (
          <ul className="mt-3 space-y-1 text-xs font-semibold text-[#DC2626]" role="alert">
            {poolSummary.errors.map((e, i) => <li key={i}>• {e}</li>)}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Core settings */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="font-display text-lg font-bold">Tickets & Coins</h2>
            <Switch
              label="Free Game Mode (No Coins Required)"
              description="Play purely for fun patterns with zero coin entry."
              checked={config.coinFree || !room.coinConfig.enabled}
              disabled={!room.coinConfig.enabled}
              onChange={(v) => setConfig((prev) => ({ ...prev, coinFree: v, distributionConfirmed: false }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Tickets / Player"
                type="number"
                min={1}
                max={MAX_TICKETS_PER_PLAYER}
                value={config.ticketsPerPlayer}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    ticketsPerPlayer: Math.max(1, Math.min(MAX_TICKETS_PER_PLAYER, Number(e.target.value) || 1)),
                    distributionConfirmed: false,
                  }))
                }
              />
              {coinEnabled && (
                <Input
                  label="Coins / Ticket"
                  type="number"
                  min={0}
                  max={10000}
                  value={config.coinsPerTicket}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      coinsPerTicket: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                      distributionConfirmed: false,
                    }))
                  }
                />
              )}
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-display text-lg font-bold">Calling & Gameplay Rules</h2>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Calling Mode"
                value={config.callingMode}
                onChange={(e) => setConfig((prev) => ({ ...prev, callingMode: e.target.value as CallingMode }))}
              >
                <option value="manual">Manual Next Draw</option>
                <option value="automatic">Automatic Timer</option>
              </Select>
              <Select
                label="Auto Speed (sec)"
                value={config.autoIntervalSeconds}
                onChange={(e) => setConfig((prev) => ({ ...prev, autoIntervalSeconds: Number(e.target.value) }))}
              >
                {AUTO_CALL_PRESET_SECONDS.map((s) => (
                  <option key={s} value={s}>{s} seconds</option>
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
                <option value="auto_detect_manual_confirm">Auto Detect + Confirm</option>
                <option value="automatic">Automatic Claim</option>
              </Select>
              <Select
                label="Voice Language"
                value={config.voiceLocale}
                onChange={(e) => setConfig((prev) => ({ ...prev, voiceLocale: e.target.value as Locale }))}
              >
                {SUPPORTED_LOCALES_META.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label})
                  </option>
                ))}
              </Select>
            </div>

            <Select
              label="Tie Policy"
              value={config.tiePolicy}
              onChange={(e) => setConfig((prev) => ({ ...prev, tiePolicy: e.target.value as TiePolicy }))}
            >
              <option value="same_draw_shared">Same-draw shared reward (Recommended)</option>
              <option value="first_valid_claim">First valid claim wins</option>
              <option value="multiple_winners">Multiple fixed winners</option>
            </Select>

            <Select
              label="Unclaimed Rewards Policy"
              value={config.unclaimedPolicy}
              onChange={(e) => setConfig((prev) => ({ ...prev, unclaimedPolicy: e.target.value as UnclaimedPolicy }))}
            >
              <option value="refund_proportional">Refund proportionally to contributors</option>
              <option value="allocate_to_full_house">Allocate to Full House winner(s)</option>
            </Select>

            <Switch
              label="Voice Announcements"
              checked={config.voiceEnabled}
              onChange={(v) => setConfig((prev) => ({ ...prev, voiceEnabled: v }))}
            />
            <Switch
              label="Automatic Ticket Marking"
              description="Server auto-marks matching called numbers on every player ticket."
              checked={config.autoMark}
              onChange={(v) => setConfig((prev) => ({ ...prev, autoMark: v }))}
            />
            <Switch
              label="Allow Multiple Wins per Ticket"
              checked={config.allowMultiPatternPerTicket}
              onChange={(v) => setConfig((prev) => ({ ...prev, allowMultiPatternPerTicket: v }))}
            />
          </Card>
        </div>

        {/* Right: Patterns & reward allocation */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Winning Patterns & Rewards</h2>
              {coinEnabled && (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => handleApplyPreset('recommended')}>Recommended</Button>
                  <Button size="sm" variant="outline" onClick={() => handleApplyPreset('equal')}>Equal Split</Button>
                  {poolSummary.remainingPool > 0 && (
                    <Button size="sm" variant="secondary" onClick={handleAutoAllocateRemaining}>
                      + Put {poolSummary.remainingPool} on Full House
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="max-h-[430px] overflow-y-auto pr-1 space-y-2">
              {config.patterns.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={p.enabled}
                      onChange={(e) =>
                        updatePattern(p.id, {
                          enabled: e.target.checked,
                          rewardCoins: e.target.checked ? p.rewardCoins : 0,
                        })
                      }
                      className="mt-1 h-4 w-4 accent-[var(--vt-primary)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{p.label}</span>
                      <span className="block text-xs text-[var(--vt-fg-muted)]">{p.description}</span>
                    </span>
                  </label>
                  {coinEnabled && p.enabled && (
                    <input
                      type="number"
                      aria-label={`Reward coins for ${p.label}`}
                      min={0}
                      max={100000}
                      value={p.rewardCoins}
                      onChange={(e) =>
                        updatePattern(p.id, { rewardCoins: Math.max(0, Math.floor(Number(e.target.value) || 0)) })
                      }
                      className="w-20 min-h-[38px] rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] px-2 text-right font-bold tabular-nums"
                    />
                  )}
                  {p.type === 'custom' && (
                    <button
                      type="button"
                      aria-label={`Remove ${p.label}`}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          distributionConfirmed: false,
                          patterns: prev.patterns.filter((x) => x.id !== p.id),
                        }))
                      }
                      className="p-1 text-[#DC2626] hover:bg-red-500/10 rounded"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Safe declarative custom pattern builder */}
            <div className="rounded-xl border border-dashed border-[var(--vt-border-strong)] p-3 space-y-2">
              <p className="text-xs font-bold text-[var(--vt-fg)]">Add Safe Custom Pattern (No Code)</p>
              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  placeholder="Pattern name"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  className="sm:col-span-2 min-h-[38px] rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-2.5 text-sm"
                />
                <select
                  value={customKind}
                  onChange={(e) => setCustomKind(e.target.value as 'count' | 'range')}
                  className="min-h-[38px] rounded-lg border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-2 text-sm"
                >
                  <option value="range">Number Range</option>
                  <option value="count">Called Count</option>
                </select>
                <Button size="sm" variant="secondary" type="button" onClick={handleAddCustomPattern}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
              {customKind === 'range' ? (
                <div className="flex items-center gap-2 text-xs">
                  <span>Min</span>
                  <input type="number" min={1} max={90} value={customMin} onChange={(e) => setCustomMin(Number(e.target.value))} className="w-16 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 py-1" />
                  <span>Max</span>
                  <input type="number" min={1} max={90} value={customMax} onChange={(e) => setCustomMax(Number(e.target.value))} className="w-16 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 py-1" />
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <span>First N ticket numbers called:</span>
                  <input type="number" min={1} max={15} value={customCount} onChange={(e) => setCustomCount(Number(e.target.value))} className="w-16 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 py-1" />
                </div>
              )}
            </div>
          </Card>

          {/* Confirm & Launch */}
          <Card className="p-5 space-y-4">
            {coinEnabled && (
              <label className="flex items-start gap-2.5 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={config.distributionConfirmed}
                  onChange={(e) => setConfig((prev) => ({ ...prev, distributionConfirmed: e.target.checked }))}
                  className="mt-1 h-4 w-4 accent-[var(--vt-primary)]"
                />
                <span>
                  I confirm the ticket counts, winning patterns, and reward distribution ({poolSummary.allocatedPool}/{poolSummary.totalPool} coins allocated). Rules lock once started.
                </span>
              </label>
            )}
            {error && <p role="alert" className="text-sm font-semibold text-[#DC2626]">{error}</p>}
            <Button
              size="lg"
              variant="primary"
              className="w-full"
              loading={submitting}
              disabled={!poolSummary.valid || (coinEnabled && !config.distributionConfirmed)}
              onClick={handleSaveAndStart}
            >
              {poolSummary.valid ? <CheckCircle2 className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              Lock Tickets, Commit Fairness & Start Game
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};
