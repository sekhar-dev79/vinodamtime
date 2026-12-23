import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  StopCircle,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { AUTO_CALL_PRESET_SECONDS } from '@vinodam/config';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type { GenericGameStateDto, JaldiGameStateDto, RoomDto } from '@vinodam/shared-types';
import { Badge, Button, Card, ProgressBar } from '@vinodam/ui';
import { TambolaBoard } from '../components/TambolaBoard';
import { NumberBall } from '../components/NumberBall';
import { useAppStore } from '../state/useAppStore';

export const HostGamePage: React.FC = () => {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').toUpperCase();
  const navigate = useNavigate();

  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const jaldiState = useAppStore((s) => s.jaldiState);
  const setRoom = useAppStore((s) => s.setRoom);
  const setJaldiState = useAppStore((s) => s.setJaldiState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tvMode, setTvMode] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [volume, setVolume] = useState(0.85);

  useEffect(() => {
    if (!session || !roomCode) return;
    const sock = connectSocket();
    emitWithAck<{ room: RoomDto; game: JaldiGameStateDto | GenericGameStateDto | null }>((cb) =>
      sock.emit('room:reconnect', { roomCode }, cb),
    )
      .then((res) => {
        if (res.room) setRoom(res.room);
        if (res.game && 'drawnNumbers' in res.game) setJaldiState(res.game);
      })
      .catch(() => {});
  }, [session, roomCode, connectSocket, setRoom, setJaldiState]);

  useEffect(() => {
    if (jaldiState?.status === 'COMPLETED' || jaldiState?.status === 'CANCELLED') {
      navigate(`/results/${jaldiState.gameId}`);
    }
  }, [jaldiState?.status, jaldiState?.gameId, navigate]);

  if (!jaldiState || !room) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="text-[var(--vt-fg-muted)]">Loading host dashboard for room {roomCode}...</p>
        <Link to={`/rooms/${roomCode}`}><Button variant="outline">Back to Lobby</Button></Link>
      </div>
    );
  }

  const sock = connectSocket();
  const isPaused = jaldiState.status === 'PAUSED';
  const lastFive = jaldiState.drawnNumbers.slice(-6, -1).reverse();

  const handleDraw = async () => {
    if (drawing || isPaused) return;
    audioManager.unlock();
    setDrawing(true);
    try {
      await emitWithAck((cb) =>
        sock.emit(
          'jaldi:draw',
          { roomCode: room.roomCode, gameId: jaldiState.gameId, idempotencyKey: createIdempotencyKey('draw') },
          cb,
        ),
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to draw next number.', 'warning');
    } finally {
      setDrawing(false);
    }
  };

  const handlePauseToggle = async () => {
    try {
      const next = await emitWithAck<JaldiGameStateDto | GenericGameStateDto>((cb) =>
        isPaused
          ? sock.emit('game:resume', { roomCode: room.roomCode, gameId: jaldiState.gameId }, cb)
          : sock.emit('game:pause', { roomCode: room.roomCode, gameId: jaldiState.gameId }, cb),
      );
      if ('drawnNumbers' in next) setJaldiState(next);
      audioManager.playSfx('pause');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to toggle pause.', 'error');
    }
  };

  const handleModeToggle = async (mode: 'manual' | 'automatic', interval?: number, voiceEnabled?: boolean) => {
    try {
      const next = await emitWithAck<JaldiGameStateDto>((cb) =>
        sock.emit(
          'jaldi:calling-mode',
          {
            roomCode: room.roomCode,
            gameId: jaldiState.gameId,
            callingMode: mode,
            autoIntervalSeconds: interval ?? jaldiState.autoIntervalSeconds,
            voiceEnabled: voiceEnabled ?? jaldiState.voiceEnabled,
            voiceLocale: jaldiState.voiceLocale,
          },
          cb,
        ),
      );
      setJaldiState(next);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update calling mode.', 'error');
    }
  };

  const handleEndGame = async () => {
    try {
      await emitWithAck((cb) =>
        sock.emit('game:cancel', { roomCode: room.roomCode, gameId: jaldiState.gameId, reason: 'Ended by host.' }, cb),
      );
      navigate(`/results/${jaldiState.gameId}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to end game.', 'error');
    }
  };

  return (
    <div className={tvMode ? 'min-h-screen bg-[var(--vt-bg)] p-4 sm:p-6 space-y-5' : 'mx-auto max-w-7xl px-3 sm:px-5 py-4 space-y-4'}>
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {!tvMode && (
            <Link to={`/rooms/${room.roomCode}`}>
              <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /></Button>
            </Link>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-extrabold">{room.name}</span>
              <Badge tone="primary" className="font-mono">{room.roomCode}</Badge>
              <Badge tone={isPaused ? 'warning' : 'success'}>{jaldiState.status}</Badge>
            </div>
            <p className="text-xs text-[var(--vt-fg-muted)]">
              {room.players.length} {room.players.length === 1 ? 'player' : 'players'} · {jaldiState.totalTickets} {jaldiState.totalTickets === 1 ? 'ticket' : 'tickets'} · Pool: {jaldiState.totalPool} coins
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setTvMode((v) => !v)}>
            {tvMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {tvMode ? 'Exit TV' : 'TV Mode'}
          </Button>
          {!tvMode && (
            <Link to={`/fairness/${jaldiState.gameId}`} target="_blank">
              <Button variant="ghost" size="sm">
                <ShieldCheck className="h-4 w-4 text-[var(--vt-accent)]" /> Fairness
              </Button>
            </Link>
          )}
        </div>
      </div>

      {isPaused && (
        <div role="alert" className="rounded-xl border border-amber-500 bg-amber-500/15 px-4 py-3 text-sm font-bold text-amber-900 dark:text-amber-200">
          Game Paused — No new numbers will be drawn until you press Resume. Tickets, sequence, and rewards are safely preserved.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Main calling column */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <NumberBall value={jaldiState.currentNumber} size="xl" pulse />
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--vt-fg-muted)]">
                    Current Number
                  </span>
                  <p className="text-sm font-semibold mt-0.5 tabular-nums">
                    Called: {jaldiState.drawnNumbers.length}/90 · Left: {jaldiState.remainingCount}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {lastFive.length === 0 ? (
                      <span className="text-xs text-[var(--vt-fg-muted)]">Tap Next Number to begin calling.</span>
                    ) : (
                      lastFive.map((n) => (
                        <span
                          key={n}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] text-sm font-bold tabular-nums"
                        >
                          {n}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="lg"
                  variant="primary"
                  loading={drawing}
                  disabled={isPaused || jaldiState.remainingCount === 0}
                  onClick={handleDraw}
                  className="flex-1 sm:flex-none"
                >
                  <SkipForward className="h-5 w-5" /> Next Number
                </Button>
                <Button size="lg" variant={isPaused ? 'accent' : 'secondary'} onClick={handlePauseToggle}>
                  {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                  {isPaused ? 'Resume' : 'Pause'}
                </Button>
              </div>
            </div>

            <div className="mt-4">
              <ProgressBar value={jaldiState.drawnNumbers.length} max={90} label="Draw Progress" />
            </div>

            {/* Calling Mode Controls */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--vt-border)] pt-3">
              <Button
                size="sm"
                variant={jaldiState.callingMode === 'manual' ? 'primary' : 'outline'}
                onClick={() => handleModeToggle('manual')}
              >
                Manual
              </Button>
              <Button
                size="sm"
                variant={jaldiState.callingMode === 'automatic' ? 'accent' : 'outline'}
                onClick={() => handleModeToggle('automatic')}
              >
                Auto ({jaldiState.autoIntervalSeconds}s)
              </Button>
              <select
                aria-label="Auto call speed"
                value={jaldiState.autoIntervalSeconds}
                onChange={(e) => handleModeToggle(jaldiState.callingMode, Number(e.target.value))}
                className="h-9 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 py-0 leading-normal text-xs font-semibold"
              >
                {AUTO_CALL_PRESET_SECONDS.map((s) => (
                  <option key={s} value={s}>{s}s interval</option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = !jaldiState.voiceEnabled;
                  audioManager.configure({ voiceEnabled: next });
                  void handleModeToggle(jaldiState.callingMode, jaldiState.autoIntervalSeconds, next);
                }}
              >
                {jaldiState.voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {jaldiState.voiceEnabled ? 'Voice On' : 'Silent'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!jaldiState.currentNumber}
                onClick={() => {
                  if (jaldiState.currentNumber) {
                    audioManager.unlock();
                    audioManager.announceNumber(jaldiState.currentNumber, jaldiState.voiceLocale, true);
                  }
                }}
              >
                <RotateCcw className="h-4 w-4" /> Repeat
              </Button>
              <input
                type="range"
                aria-label="Audio volume"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  audioManager.configure({ volume: v });
                }}
                className="w-20 accent-[var(--vt-primary)]"
              />
            </div>
          </Card>

          <TambolaBoard
            drawnNumbers={jaldiState.drawnNumbers}
            currentNumber={jaldiState.currentNumber}
            tvMode={tvMode}
          />
        </div>

        {/* Sidebar: Patterns, Winners, Recent Claims */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" /> Patterns & Rewards
            </h2>
            <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {jaldiState.config.patterns
                .filter((p) => p.enabled)
                .map((p) => {
                  const patWinners = jaldiState.winners.filter((w) => w.patternId === p.id);
                  const claimed = patWinners.length > 0;
                  return (
                    <li
                      key={p.id}
                      className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-2.5 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{p.label}</span>
                        <Badge tone={claimed ? 'success' : 'accent'}>
                          {claimed ? 'Claimed' : jaldiState.config.coinFree ? 'Free' : `${p.rewardCoins}c`}
                        </Badge>
                      </div>
                      {patWinners.length > 0 && (
                        <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Winner: {patWinners.map((w) => `${w.playerNickname} (${w.rewardCoins}c)`).join(', ')}
                        </p>
                      )}
                    </li>
                  );
                })}
            </ul>
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-display text-base font-bold">Recent Claims</h3>
            {jaldiState.recentClaims.length === 0 ? (
              <p className="text-xs text-[var(--vt-fg-muted)]">No claims submitted yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs max-h-48 overflow-y-auto">
                {jaldiState.recentClaims.slice(0, 8).map((c) => (
                  <li key={c.claimId} className="flex items-center justify-between gap-2 border-b border-[var(--vt-border)] pb-1">
                    <span className="truncate">
                      <strong>{c.playerNickname}</strong> · {c.patternLabel}
                    </span>
                    <Badge tone={c.status === 'accepted' ? 'success' : 'danger'}>
                      {c.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-4 space-y-2">
            <p className="text-xs font-semibold text-[var(--vt-fg-muted)]">SHA-256 Commitment</p>
            <p className="font-mono text-[11px] break-all text-[var(--vt-fg)]">
              {jaldiState.fairness.masterCommitment}
            </p>
            {!confirmEnd ? (
              <Button size="sm" variant="ghost" className="w-full text-[#DC2626]" onClick={() => setConfirmEnd(true)}>
                <StopCircle className="h-4 w-4" /> End / Cancel Game
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button size="sm" variant="danger" className="flex-1" onClick={handleEndGame}>
                  Confirm Refund & End
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmEnd(false)}>Keep Playing</Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
