import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Crown,
  Lock,
  LogOut,
  Minus,
  Play,
  Plus,
  QrCode,
  Share2,
  Sliders,
  Ticket,
  Tv,
  Unlock,
  UserMinus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { EMOJI_REACTIONS, GAME_CATALOG, MAX_TICKETS_PER_PLAYER } from '@vinodam/config';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type { GameId, GenericGameStateDto, JaldiFiveConfig, JaldiGameStateDto } from '@vinodam/shared-types';
import { Avatar, Badge, Button, Card, Dialog, Select } from '@vinodam/ui';
import { GuestOnboardingCard } from '../components/GuestOnboardingCard';
import { MATCH_OPTIONS } from '../games/matchOptions';
import { useAppStore } from '../state/useAppStore';

export const RoomLobbyPage: React.FC = () => {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').toUpperCase();
  const navigate = useNavigate();

  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const setRoom = useAppStore((s) => s.setRoom);
  const setJaldiState = useAppStore((s) => s.setJaldiState);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const reactions = useAppStore((s) => s.reactions);
  const pushToast = useAppStore((s) => s.pushToast);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inviteUrl = `${window.location.origin}/join/${roomCode}`;
  const spectatorUrl = room ? `${window.location.origin}/spectate/${room.spectatorCode}` : '';

  useEffect(() => {
    if (!session || !roomCode) return;
    const sock = connectSocket();
    emitWithAck<{ room: typeof room; game: JaldiGameStateDto | GenericGameStateDto | null }>((cb) =>
      sock.emit('room:reconnect', { roomCode }, cb),
    )
      .then((res) => {
        if (res.room) setRoom(res.room);
        if (res.game && 'drawnNumbers' in res.game) {
          setJaldiState(res.game as JaldiGameStateDto);
        } else if (res.game) {
          setGenericGameState(res.game as GenericGameStateDto);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to connect to room.'));
  }, [session, roomCode, connectSocket, setRoom, setJaldiState, setGenericGameState]);

  useEffect(() => {
    void QRCode.toDataURL(inviteUrl, { width: 240, margin: 1 }).then(setQrDataUrl).catch(() => {});
  }, [inviteUrl]);

  // Auto-navigate when game starts (respecting Host Mode: only_play goes to player screen!)
  const location = useLocation();
  const stayed = useRef<string | null>(null);
  const running = Boolean(room && (room.status === 'IN_PROGRESS' || room.status === 'PAUSED') && room.activeGameId);
  useEffect(() => {
    if (!room || !session) return;
    if (stayed.current === null && location.state && (location.state as { stay?: boolean }).stay) stayed.current = room.activeGameId ?? '';
    // Somebody who has just stepped out of this game is not sent straight back in
    if (running && room.activeGameId !== stayed.current) {
      if (room.selectedGameId === 'jaldi-five') {
        const isHost = room.hostPlayerId === session.playerId;
        const cfg = room.pendingConfig as unknown as JaldiFiveConfig | null;
        if (isHost && cfg?.hostMode === 'only_play') {
          navigate(`/rooms/${room.roomCode}/play`);
        } else {
          navigate(isHost ? `/rooms/${room.roomCode}/host` : `/rooms/${room.roomCode}/play`);
        }
      } else {
        navigate(`/rooms/${room.roomCode}/play`);
      }
    }
  }, [room?.status, room?.activeGameId, room?.selectedGameId, room?.hostPlayerId, room?.roomCode, room?.pendingConfig, session, navigate]);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <GuestOnboardingCard title={`Enter Lobby ${roomCode}`} submitLabel="Join Lobby" onComplete={() => {}} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center space-y-4">
        <p className="text-base font-semibold text-[#DC2626]">{error}</p>
        <div className="flex justify-center gap-3">
          <Link to={`/join/${roomCode}`}><Button>Go to Join Page</Button></Link>
          <Link to="/"><Button variant="outline">Home</Button></Link>
        </div>
      </div>
    );
  }

  if (!room) {
    return <div className="mx-auto max-w-4xl px-4 py-12 text-center text-[var(--vt-fg-muted)]">Connecting to room {roomCode}...</div>;
  }

  const isHost = room.hostPlayerId === session.playerId;
  const me = room.players.find((p) => p.playerId === session.playerId);
  const onlineGames = GAME_CATALOG.filter(
    (g) => g.status === 'available' && g.supportedModes.includes('online_private'),
  );
  const selectedGame = GAME_CATALOG.find((g) => g.id === room.selectedGameId);
  const isJaldi = room.selectedGameId === 'jaldi-five';
  const pendingCfg = room.pendingConfig as unknown as JaldiFiveConfig | null;
  const ticketCost = pendingCfg?.coinFree ? 0 : (pendingCfg?.coinsPerTicket ?? 10);
  const totalTickets = room.players.reduce((sum, p) => {
    if (p.isHost && pendingCfg?.hostMode === 'only_call') return sum;
    return sum + (p.requestedTickets ?? 1);
  }, 0);
  const totalPool = totalTickets * ticketCost;

  const sock = connectSocket();

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    pushToast('Invite link copied!', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    const text = `Join my VinodamTime ${selectedGame?.name ?? 'game'} room! Code: ${room.roomCode}`;
    if (navigator.share) {
      await navigator.share({ title: room.name, text, url: inviteUrl }).catch(() => {});
    } else {
      await handleCopy();
    }
  };

  const emitAction = async (fn: () => Promise<unknown>) => {
    setLoading(true);
    try {
      await fn();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateTicketCount = (targetPlayerId: string, nextCount: number, isTargetHost: boolean) => {
    const min = isTargetHost ? 0 : 1;
    const clamped = Math.max(min, Math.min(MAX_TICKETS_PER_PLAYER, nextCount));
    void emitAction(() =>
      emitWithAck((cb) =>
        sock.emit(
          'room:set-ticket-request',
          { roomCode: room.roomCode, ticketCount: clamped, targetPlayerId },
          cb,
        ),
      ),
    );
  };

  const matchOptions = MATCH_OPTIONS[room.selectedGameId] ?? [];
  const chosen = (key: string, fallback: unknown) => room.pendingConfig?.[key] ?? fallback;
  // Every rule goes along each time, so the match always follows exactly what the lobby shows
  const configure = (change: Record<string, unknown> = {}) =>
    emitWithAck((cb) =>
      sock.emit('game:configure', {
        roomCode: room.roomCode,
        gameId: room.selectedGameId,
        config: { ...Object.fromEntries(matchOptions.map((o) => [o.key, o.choices[0]!.value])), ...room.pendingConfig, ...change },
      }, cb),
    );

  return (
    <div className="mx-auto max-w-4xl px-3 sm:px-4 py-4 sm:py-6 pb-36 sm:pb-12 space-y-4">
      {/* Compact Mobile-First Room Code Card */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="primary">{selectedGame?.name ?? room.selectedGameId}</Badge>
              {room.locked && <Badge tone="warning"><Lock className="h-3 w-3" /> Locked</Badge>}
            </div>
            <h1 className="mt-1 vt-heading text-xl sm:text-2xl font-extrabold truncate">{room.name}</h1>
            <p className="text-xs text-[var(--vt-fg-muted)]">
              {room.players.length}/{room.maxPlayers} joined
              {isJaldi && ` · ${totalTickets} ticket${totalTickets === 1 ? '' : 's'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 rounded-2xl border-2 border-[var(--vt-accent)] bg-[var(--vt-bg)] px-3.5 py-2 text-center hover:brightness-95 active:scale-95 transition-all"
            aria-label="Copy room code"
          >
            <span className="block text-[9px] font-bold uppercase tracking-widest text-[var(--vt-fg-muted)]">
              {copied ? 'Copied!' : 'Room Code'}
            </span>
            <span className="font-mono text-xl sm:text-2xl font-extrabold tracking-[0.16em] text-[var(--vt-primary)]">
              {room.roomCode}
            </span>
          </button>
        </div>

        {/* Share actions row */}
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
          <Button size="sm" variant="accent" onClick={handleShare} className="w-full sm:w-auto">
            <Share2 className="h-4 w-4" /> Share
          </Button>
          <Button size="sm" variant="outline" onClick={() => setQrOpen(true)} className="w-full sm:w-auto">
            <QrCode className="h-4 w-4" /> QR Code
          </Button>
          <Button size="sm" variant="outline" onClick={handleCopy} className="w-full sm:w-auto">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </Button>
          {isHost && (
            <a href={spectatorUrl} target="_blank" rel="noreferrer" className="hidden sm:inline-block ml-auto">
              <Button size="sm" variant="ghost"><Tv className="h-4 w-4" /> TV View</Button>
            </a>
          )}
        </div>

        {/* Family-safe quick reactions */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[var(--vt-border)]">
          {EMOJI_REACTIONS.slice(0, 7).map((r) => (
            <button
              key={r.id}
              type="button"
              aria-label={`Send ${r.label}`}
              onClick={() => sock.emit('room:reaction', { roomCode: room.roomCode, emojiId: r.id }, () => {})}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--vt-border)] bg-[var(--vt-bg)] text-lg active:scale-90 transition-transform"
            >
              {r.emoji}
            </button>
          ))}
          {reactions.length > 0 && (
            <span className="ml-auto text-xs font-bold whitespace-nowrap rounded-full bg-[var(--vt-surface-muted)] px-2.5 py-1">
              {reactions[reactions.length - 1]!.emoji} {reactions[reactions.length - 1]!.nickname}
            </span>
          )}
        </div>
      </Card>

      {/* Jaldi Five Live Group Pool Banner */}
      {isJaldi && (
        <Card className="p-3.5 sm:p-4 border-2 border-[color-mix(in_srgb,var(--vt-accent)_40%,transparent)] bg-[color-mix(in_srgb,var(--vt-surface-muted)_60%,transparent)]">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Members</span>
              <span className="vt-heading text-xl sm:text-2xl font-extrabold tabular-nums">{room.players.length}</span>
            </div>
            <div>
              <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Total Tickets</span>
              <span className="vt-heading text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--vt-primary)]">{totalTickets}</span>
            </div>
            <div>
              <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">
                Pool ({ticketCost > 0 ? `${ticketCost}/tkt` : 'Free'})
              </span>
              <span className="vt-heading text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--vt-accent)]">
                {ticketCost > 0 ? totalPool : 'Free'}
              </span>
            </div>
          </div>
          {ticketCost > 0 && (
            <div className="mt-2 flex justify-center">
              <Badge tone={(pendingCfg?.paymentMode ?? 'postpaid') === 'postpaid' ? 'primary' : 'success'}>
                {(pendingCfg?.paymentMode ?? 'postpaid') === 'postpaid'
                  ? 'POST-PAID · Settle after game'
                  : 'PRE-PAID · Exact ticket amount upfront'}
              </Badge>
            </div>
          )}
          <p className="mt-2 text-center text-[11px] sm:text-xs text-[var(--vt-fg-muted)]">
            Discuss ticket value together! Every member taps <strong>− / +</strong> to pick <strong>1–5 tickets</strong>; the host can adjust anyone&apos;s count.
          </p>
        </Card>
      )}

      {matchOptions.length > 0 && (
        <Card className="p-3.5 sm:p-5">
          <h2 className="vt-heading text-lg sm:text-xl font-bold">{isHost ? 'Match rules' : 'Match rules, set by the host'}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matchOptions.map((o) => (
              <Select
                key={o.key}
                label={o.label}
                disabled={!isHost || loading}
                value={String(chosen(o.key, o.choices[0]!.value))}
                onChange={(e) => void emitAction(() => configure({ [o.key]: o.choices.find((c) => String(c.value) === e.target.value)!.value }))}
              >
                {o.choices.map((c) => <option key={String(c.value)} value={String(c.value)}>{c.label}</option>)}
              </Select>
            ))}
          </div>
        </Card>
      )}

      {/* Players & Live Ticket Requests */}
      <Card className="p-3.5 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="vt-heading text-lg sm:text-xl font-bold flex items-center gap-2">
            <Ticket className="h-5 w-5 text-[var(--vt-primary)]" />
            Members ({room.players.length})
          </h2>
          {isHost && (
            <div className="w-36 sm:w-44">
              <Select
                aria-label="Select game"
                value={room.selectedGameId}
                onChange={(e) =>
                  emitAction(() =>
                    emitWithAck((cb) =>
                      sock.emit('game:select', { roomCode: room.roomCode, gameId: e.target.value as GameId }, cb),
                    ),
                  )
                }
                className="h-9 text-xs font-bold"
              >
                {onlineGames.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <ul className="space-y-2.5">
          {room.players.map((p) => {
            const isMe = p.playerId === session.playerId;
            const canEditTickets = isJaldi && (isMe || isHost);
            const tCount = p.requestedTickets ?? 1;
            const tMin = p.isHost ? 0 : 1;
            const costForPlayer = tCount * ticketCost;

            return (
              <li
                key={p.playerId}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Avatar avatarId={p.avatarId} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-extrabold text-sm sm:text-base">{p.nickname}</span>
                      {p.isHost && <Crown className="h-4 w-4 text-amber-500 shrink-0" aria-label="Host" />}
                      {isMe && <Badge tone="neutral">You</Badge>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--vt-fg-muted)]">
                      {p.isConnected ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Wifi className="h-3 w-3" /> Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600">
                          <WifiOff className="h-3 w-3" /> Away
                        </span>
                      )}
                      {isJaldi && (
                        <span className="font-bold text-[var(--vt-fg)] tabular-nums">
                          · {tCount} tkt{tCount === 1 ? '' : 's'}
                          {ticketCost > 0 && tCount > 0 ? ` = ${costForPlayer}` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Ticket Request Stepper (1-5, Host 0-5) */}
                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  {canEditTickets ? (
                    <div className="inline-flex items-center rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] p-0.5">
                      <button
                        type="button"
                        aria-label={`Decrease tickets for ${p.nickname}`}
                        disabled={tCount <= tMin}
                        onClick={() => updateTicketCount(p.playerId, tCount - 1, p.isHost)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--vt-surface-muted)] disabled:opacity-35"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-7 text-center text-sm font-extrabold tabular-nums">{tCount}</span>
                      <button
                        type="button"
                        aria-label={`Increase tickets for ${p.nickname}`}
                        disabled={tCount >= MAX_TICKETS_PER_PLAYER}
                        onClick={() => updateTicketCount(p.playerId, tCount + 1, p.isHost)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--vt-surface-muted)] disabled:opacity-35"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <Badge tone={p.isReady ? 'success' : 'neutral'}>
                      {isJaldi ? `${tCount} tkt` : p.isReady ? 'Ready' : 'Waiting'}
                    </Badge>
                  )}

                  {isHost && !p.isHost && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        title="Make Host"
                        aria-label={`Transfer host to ${p.nickname}`}
                        onClick={() =>
                          emitAction(() =>
                            emitWithAck((cb) =>
                              sock.emit('room:transfer-host', { roomCode: room.roomCode, targetPlayerId: p.playerId }, cb),
                            ),
                          )
                        }
                        className="rounded-lg p-1.5 text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)] hover:text-amber-600"
                      >
                        <Crown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Remove"
                        aria-label={`Remove ${p.nickname}`}
                        onClick={() =>
                          emitAction(() =>
                            emitWithAck((cb) =>
                              sock.emit('room:kick', { roomCode: room.roomCode, targetPlayerId: p.playerId }, cb),
                            ),
                          )
                        }
                        className="rounded-lg p-1.5 text-[var(--vt-fg-muted)] hover:bg-red-500/10 hover:text-[#DC2626]"
                      >
                        <UserMinus className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vt-border)] pt-3">
          {isHost ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                emitAction(() =>
                  emitWithAck((cb) =>
                    sock.emit('room:lock', { roomCode: room.roomCode, locked: !room.locked }, cb),
                  ),
                )
              }
            >
              {room.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {room.locked ? 'Unlock Room' : 'Lock Room'}
            </Button>
          ) : (
            <span className="text-xs text-[var(--vt-fg-muted)]">Waiting for host to start...</span>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="text-[#DC2626] hover:bg-red-500/10"
            onClick={async () => {
              await emitWithAck((cb) => sock.emit('room:leave', { roomCode: room.roomCode }, cb)).catch(() => {});
              setRoom(null);
              navigate('/');
            }}
          >
            <LogOut className="h-4 w-4" /> Leave
          </Button>
        </div>
      </Card>

      {/* Sticky Thumb-Friendly Bottom Action Bar */}
      <div className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 border-t border-[var(--vt-border)] bg-[var(--vt-surface)] px-4 pt-3 pb-4 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-[var(--vt-fg-muted)]">
              {isJaldi ? `${totalTickets} ticket${totalTickets === 1 ? '' : 's'}` : `${room.players.length} player${room.players.length === 1 ? '' : 's'}`}
            </p>
            <p className="vt-heading text-lg font-extrabold text-[var(--vt-primary)] leading-tight tabular-nums truncate">
              {isJaldi ? (ticketCost > 0 ? `Pool: ${totalPool}` : 'Free Fun Game') : selectedGame?.name}
            </p>
          </div>
          {running ? (
            <Link to={`/rooms/${room.roomCode}/${isJaldi && isHost ? 'host' : 'play'}`}><Button size="lg"><Play className="h-5 w-5" /> Back to the game</Button></Link>
          ) : isHost ? (
            isJaldi ? (
              <Link to={`/rooms/${room.roomCode}/configure`}>
                <Button size="lg" variant="primary">
                  <Sliders className="h-5 w-5" /> Set Rewards &amp; Start
                </Button>
              </Link>
            ) : (
              <Button
                size="lg"
                variant="primary"
                loading={loading}
                onClick={() =>
                  emitAction(async () => {
                    if (matchOptions.length > 0) await configure();
                    await emitWithAck((cb) =>
                      sock.emit(
                        'game:start',
                        { roomCode: room.roomCode, idempotencyKey: createIdempotencyKey('start') },
                        cb,
                      ),
                    );
                  })
                }
              >
                <Play className="h-5 w-5" /> Start Game
              </Button>
            )
          ) : (
            <Button
              size="lg"
              variant={me?.isReady ? 'secondary' : 'primary'}
              onClick={() =>
                emitAction(() =>
                  emitWithAck((cb) =>
                    sock.emit('room:ready', { roomCode: room.roomCode, isReady: !(me?.isReady ?? false) }, cb),
                  ),
                )
              }
            >
              {me?.isReady ? '✓ Ready!' : "I'm Ready"}
            </Button>
          )}
        </div>
      </div>

      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title="Scan to Join Room">
        <div className="flex flex-col items-center gap-4 text-center">
          {qrDataUrl && <img src={qrDataUrl} alt={`QR code to join room ${room.roomCode}`} className="h-56 w-56 rounded-xl border border-[var(--vt-border)]" />}
          <p className="font-mono text-2xl font-extrabold tracking-[0.2em] text-[var(--vt-primary)]">
            {room.roomCode}
          </p>
          <p className="text-xs break-all text-[var(--vt-fg-muted)]">{inviteUrl}</p>
          <Button onClick={handleShare} className="w-full">
            <Share2 className="h-4 w-4" /> Share Invite Link
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
