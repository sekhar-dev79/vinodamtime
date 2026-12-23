import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Lock,
  LogOut,
  Play,
  Sliders,
  Tv,
  Unlock,
  UserMinus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { EMOJI_REACTIONS, GAME_CATALOG } from '@vinodam/config';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type { GameId, GenericGameStateDto, JaldiGameStateDto } from '@vinodam/shared-types';
import { Avatar, Badge, Button, Card, Dialog, Select } from '@vinodam/ui';
import { GuestOnboardingCard } from '../components/GuestOnboardingCard';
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

  // Auto-navigate when game starts
  useEffect(() => {
    if (!room || !session) return;
    if ((room.status === 'IN_PROGRESS' || room.status === 'PAUSED') && room.activeGameId) {
      if (room.selectedGameId === 'jaldi-five') {
        const isHost = room.hostPlayerId === session.playerId;
        navigate(isHost ? `/rooms/${room.roomCode}/host` : `/rooms/${room.roomCode}/play`);
      } else {
        navigate(`/rooms/${room.roomCode}/play`);
      }
    }
  }, [room?.status, room?.activeGameId, room?.selectedGameId, room?.hostPlayerId, room?.roomCode, session, navigate]);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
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

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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

  const sock = connectSocket();

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      {/* Header card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{room.status}</Badge>
              {room.locked && <Badge tone="warning"><Lock className="h-3 w-3" /> Locked</Badge>}
              <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">
                {room.players.length}/{room.maxPlayers} players
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold">{room.name}</h1>
            <p className="mt-0.5 text-sm text-[var(--vt-fg-muted)]">
              Game: <strong className="text-[var(--vt-fg)]">{selectedGame?.name ?? room.selectedGameId}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border-2 border-[var(--vt-gold)]/50 bg-[var(--vt-bg)] px-4 py-2 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--vt-fg-muted)]">
                Room Code
              </span>
              <span className="font-mono text-2xl font-extrabold tracking-[0.2em] text-[var(--vt-primary)]">
                {room.roomCode}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <Button size="sm" variant="outline" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy Invite'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setQrOpen(true)}>
                Show QR Code
              </Button>
            </div>
          </div>
        </div>

        {/* Reaction strip */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--vt-border)] pt-3">
          <span className="mr-1 text-xs font-semibold text-[var(--vt-fg-muted)]">Quick React:</span>
          {EMOJI_REACTIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-label={`Send ${r.label}`}
              onClick={() => sock.emit('room:reaction', { roomCode: room.roomCode, emojiId: r.id }, () => {})}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--vt-border)] bg-[var(--vt-bg)] text-lg hover:scale-110 transition-transform"
            >
              {r.emoji}
            </button>
          ))}
          {reactions.length > 0 && (
            <div className="ml-auto flex items-center gap-2 text-xs font-semibold">
              {reactions.slice(-3).map((rx, idx) => (
                <span key={idx} className="rounded-full bg-[var(--vt-surface-muted)] px-2 py-1">
                  {rx.emoji} {rx.nickname}
                </span>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Players list */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Players ({room.players.length})</h2>
              {room.coinConfig.enabled && (
                <Badge tone="accent">
                  <Coins className="h-3.5 w-3.5" /> Free Room Coins
                </Badge>
              )}
            </div>

            <ul className="space-y-2.5">
              {room.players.map((p) => (
                <li
                  key={p.playerId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar avatarId={p.avatarId} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold">{p.nickname}</span>
                        {p.isHost && <Crown className="h-4 w-4 text-amber-500 shrink-0" aria-label="Host" />}
                        {p.playerId === session.playerId && <Badge tone="neutral">You</Badge>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[var(--vt-fg-muted)]">
                        {p.isConnected ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Wifi className="h-3 w-3" /> Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <WifiOff className="h-3 w-3" /> Reconnecting
                          </span>
                        )}
                        {room.coinConfig.enabled && (
                          <span className="tabular-nums font-semibold">· {p.coinBalance} coins</span>
                        )}
                        {p.partyWins > 0 && <span>· {p.partyWins} wins</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge tone={p.isReady ? 'success' : 'neutral'}>
                      {p.isReady ? 'Ready' : 'Waiting'}
                    </Badge>
                    {isHost && !p.isHost && (
                      <>
                        <button
                          type="button"
                          title="Transfer Host"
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
                          title="Remove Player"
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
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Actions panel */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-5 space-y-4">
            <h2 className="font-display text-xl font-bold">{isHost ? 'Host Controls' : 'Player Controls'}</h2>

            {isHost ? (
              <>
                <Select
                  label="Select Game"
                  value={room.selectedGameId}
                  onChange={(e) =>
                    emitAction(() =>
                      emitWithAck((cb) =>
                        sock.emit('game:select', { roomCode: room.roomCode, gameId: e.target.value as GameId }, cb),
                      ),
                    )
                  }
                >
                  {onlineGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>

                {room.selectedGameId === 'jaldi-five' && (
                  <Link to={`/rooms/${room.roomCode}/configure`} className="block">
                    <Button variant="accent" className="w-full" size="lg">
                      <Sliders className="h-5 w-5" /> Configure Tickets & Rewards
                    </Button>
                  </Link>
                )}

                {room.selectedGameId !== 'jaldi-five' && (
                  <Button
                    size="lg"
                    variant="primary"
                    className="w-full"
                    loading={loading}
                    onClick={() =>
                      emitAction(() =>
                        emitWithAck((cb) =>
                          sock.emit(
                            'game:start',
                            { roomCode: room.roomCode, idempotencyKey: createIdempotencyKey('start') },
                            cb,
                          ),
                        ),
                      )
                    }
                  >
                    <Play className="h-5 w-5" /> Start {selectedGame?.name}
                  </Button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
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
                  <a href={spectatorUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline" size="sm" className="w-full">
                      <Tv className="h-4 w-4" /> TV Display
                    </Button>
                  </a>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[var(--vt-fg-muted)]">
                  Tap Ready so the host knows you are all set. You will enter the game automatically when it starts.
                </p>
                <Button
                  size="lg"
                  variant={me?.isReady ? 'secondary' : 'primary'}
                  className="w-full"
                  onClick={() =>
                    emitAction(() =>
                      emitWithAck((cb) =>
                        sock.emit('room:ready', { roomCode: room.roomCode, isReady: !(me?.isReady ?? false) }, cb),
                      ),
                    )
                  }
                >
                  {me?.isReady ? 'Mark Not Ready' : "I'm Ready!"}
                </Button>
              </div>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="w-full text-[#DC2626] hover:bg-red-500/10"
              onClick={async () => {
                await emitWithAck((cb) => sock.emit('room:leave', { roomCode: room.roomCode }, cb)).catch(() => {});
                setRoom(null);
                navigate('/');
              }}
            >
              <LogOut className="h-4 w-4" /> Leave Room
            </Button>
          </Card>

          {room.lastGameId && (
            <Card className="p-4 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Previous Game Report</span>
              <Link to={`/results/${room.lastGameId}`}>
                <Button size="sm" variant="outline">View Results</Button>
              </Link>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title="Invite Players via QR Code">
        <div className="flex flex-col items-center gap-4 text-center">
          {qrDataUrl && <img src={qrDataUrl} alt={`QR code to join room ${room.roomCode}`} className="h-56 w-56 rounded-xl border border-[var(--vt-border)]" />}
          <p className="font-mono text-2xl font-extrabold tracking-[0.2em] text-[var(--vt-primary)]">
            {room.roomCode}
          </p>
          <p className="text-xs break-all text-[var(--vt-fg-muted)]">{inviteUrl}</p>
          <Button onClick={handleCopy} className="w-full">
            <Copy className="h-4 w-4" /> {copied ? 'Copied Invite Link!' : 'Copy Invite Link'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
