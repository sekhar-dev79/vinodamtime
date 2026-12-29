import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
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
import { AUTO_CALL_PRESET_SECONDS, TICKET_THEMES } from '@vinodam/config';
import { evaluatePattern } from '@vinodam/game-jaldi-five';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type {
  GenericGameStateDto,
  JaldiGameStateDto,
  RoomDto,
  TicketTheme,
} from '@vinodam/shared-types';
import { Badge, Button, Card, cn, ProgressBar } from '@vinodam/ui';
import { FullscreenGameButton, toggleAppFullscreen } from '../components/FullscreenGameButton';
import { NumberBall } from '../components/NumberBall';
import { TambolaBoard } from '../components/TambolaBoard';
import { TambolaTicketView } from '../components/TambolaTicketView';
import { useAppStore } from '../state/useAppStore';

export const HostGamePage: React.FC = () => {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').toUpperCase();
  const navigate = useNavigate();

  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const jaldiState = useAppStore((s) => s.jaldiState);
  const lastResult = useAppStore((s) => s.lastResult);
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const setRoom = useAppStore((s) => s.setRoom);
  const setJaldiState = useAppStore((s) => s.setJaldiState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tvMode, setTvMode] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [mobileTab, setMobileTab] = useState<'tickets' | 'board'>('tickets');
  const [activeTicketIdx, setActiveTicketIdx] = useState(0);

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
    if (!jaldiState) return;
    if (
      jaldiState.status === 'COMPLETED' ||
      jaldiState.status === 'CANCELLED' ||
      lastResult?.gameId === jaldiState.gameId
    ) {
      navigate(`/results/${jaldiState.gameId}`, { replace: true });
    }
  }, [jaldiState?.status, jaldiState?.gameId, lastResult?.gameId, navigate]);

  const calledSet = useMemo(() => new Set(jaldiState?.drawnNumbers ?? []), [jaldiState?.drawnNumbers]);

  if (!jaldiState || !room) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="text-[var(--vt-fg-muted)]">Loading host screen for room {roomCode}...</p>
        <Link to={`/rooms/${roomCode}`}><Button variant="outline">Back to Lobby</Button></Link>
      </div>
    );
  }

  const sock = connectSocket();
  const isPaused = jaldiState.status === 'PAUSED';
  const myTickets = jaldiState.myTickets;
  const hostPlays = myTickets.length > 0;
  const activeTicket = myTickets[Math.min(activeTicketIdx, Math.max(0, myTickets.length - 1))];
  const lastFour = jaldiState.drawnNumbers.slice(-5, -1).reverse();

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

  const handleMarkToggle = async (ticketId: string, num: number, nextMarked: boolean) => {
    audioManager.unlock();
    try {
      const res = await emitWithAck<{ marks: number[] }>((cb) =>
        sock.emit('jaldi:mark-number', { roomCode: room.roomCode, gameId: jaldiState.gameId, ticketId, number: num, marked: nextMarked }, cb),
      );
      audioManager.playSfx('mark');
      setJaldiState({
        ...jaldiState,
        myTickets: jaldiState.myTickets.map((t) =>
          t.ticketId === ticketId ? { ...t, marks: res.marks } : t,
        ),
      });
    } catch (err) {
      audioManager.playSfx('error');
      pushToast(err instanceof Error ? err.message : 'Number not called yet.', 'warning');
    }
  };

  const handleClaim = async (ticketId: string, patternId: string) => {
    audioManager.unlock();
    try {
      const res = await emitWithAck<{ status: string; patternLabel: string }>((cb) =>
        sock.emit(
          'jaldi:claim',
          { roomCode: room.roomCode, gameId: jaldiState.gameId, ticketId, patternId, idempotencyKey: createIdempotencyKey('claim') },
          cb,
        ),
      );
      if (res.status === 'accepted') {
        audioManager.playSfx('winner');
        pushToast(`You won ${res.patternLabel}!`, 'success');
      }
    } catch (err) {
      audioManager.playSfx('error');
      pushToast(err instanceof Error ? err.message : 'Claim rejected.', 'warning');
    }
  };

  const handleFinishNow = async () => {
    try {
      await emitWithAck((cb) =>
        sock.emit(
          'game:finish',
          { roomCode: room.roomCode, gameId: jaldiState.gameId, reason: 'Game over — completed after Full House.' },
          cb,
        ),
      );
      navigate(`/results/${jaldiState.gameId}`, { replace: true });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to finish game.', 'error');
    }
  };

  const handleEndGame = async () => {
    try {
      await emitWithAck((cb) =>
        sock.emit('game:cancel', { roomCode: room.roomCode, gameId: jaldiState.gameId, reason: 'Ended by host.' }, cb),
      );
      navigate(`/results/${jaldiState.gameId}`, { replace: true });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to end game.', 'error');
    }
  };

  const fullHouseWinner = jaldiState.winners.find(
    (w) => w.patternId === 'full_house' || w.patternId.includes('full_house'),
  );
  const readyClaims = jaldiState.eligiblePatternsForMe ?? [];

  return (
    <div
      className={
        gameFullscreen
          ? 'min-h-[100dvh] bg-[var(--vt-bg)] p-2 sm:p-5 pt-12 space-y-3'
          : tvMode
            ? 'min-h-screen bg-[var(--vt-bg)] p-2 sm:p-5 space-y-3'
            : 'mx-auto max-w-7xl px-3 sm:px-5 py-3 space-y-3 pb-8'
      }
    >
      {gameFullscreen && <FullscreenGameButton />}
      {/* Compact Header */}
      {!gameFullscreen && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {!tvMode && (
              <Link to={`/rooms/${room.roomCode}`}>
                <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /></Button>
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="vt-heading text-base sm:text-lg font-extrabold truncate">{room.name}</span>
                <Badge tone="primary" className="font-mono">{room.roomCode}</Badge>
              </div>
              <p className="text-[11px] text-[var(--vt-fg-muted)]">
                {room.players.length} {room.players.length === 1 ? 'player' : 'players'} · {jaldiState.totalTickets} {jaldiState.totalTickets === 1 ? 'ticket' : 'tickets'} · Pool: {jaldiState.totalPool}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <FullscreenGameButton compact />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const next = !tvMode;
                setTvMode(next);
                void toggleAppFullscreen(next);
              }}
            >
              {tvMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span className="hidden sm:inline">{tvMode ? 'Exit TV' : 'TV'}</span>
            </Button>
            {!tvMode && (
              <Link to={`/fairness/${jaldiState.gameId}`} target="_blank">
                <Button variant="ghost" size="sm" aria-label="Fairness verification">
                  <ShieldCheck className="h-4 w-4 text-[var(--vt-accent)]" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Always-accessible Sticky Caller Bar (one thumb on mobile!) */}
      <Card
        className={cn(
          'sticky z-30 p-3 sm:p-4 space-y-3 bg-[var(--vt-surface)]',
          gameFullscreen ? 'top-12' : 'top-2',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NumberBall value={jaldiState.currentNumber} size={tvMode ? 'xl' : 'md'} pulse />
            <div className="min-w-0">
              <span className="text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">
                Called {jaldiState.drawnNumbers.length}/90 · Left {jaldiState.remainingCount}
              </span>
              <div className="mt-1 flex gap-1">
                {lastFour.length === 0 ? (
                  <span className="text-xs text-[var(--vt-fg-muted)]">Tap Next to draw</span>
                ) : (
                  lastFour.map((n) => (
                    <span key={n} className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--vt-border)] bg-[var(--vt-bg)] text-xs font-bold tabular-nums">
                      {n}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
            <Button size="md" variant="primary" loading={drawing} disabled={isPaused || jaldiState.remainingCount === 0} onClick={handleDraw}>
              <SkipForward className="h-4 w-4" /> Next
            </Button>
            <Button size="md" variant={isPaused ? 'accent' : 'secondary'} onClick={handlePauseToggle}>
              {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {isPaused ? 'Resume' : 'Pause'}
            </Button>
          </div>
        </div>

        <ProgressBar value={jaldiState.drawnNumbers.length} max={90} />

        {/* Compact inline controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={jaldiState.callingMode === 'manual' ? 'primary' : 'outline'} onClick={() => handleModeToggle('manual')}>
            Manual
          </Button>
          <Button size="sm" variant={jaldiState.callingMode === 'automatic' ? 'accent' : 'outline'} onClick={() => handleModeToggle('automatic')}>
            Auto ({jaldiState.autoIntervalSeconds}s)
          </Button>
          <div className="relative inline-flex items-center">
            <select
              aria-label="Auto call interval"
              value={jaldiState.autoIntervalSeconds}
              onChange={(e) => handleModeToggle(jaldiState.callingMode, Number(e.target.value))}
              className="appearance-none h-9 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] pl-2.5 pr-6 py-0 text-xs font-bold leading-9 text-[var(--vt-fg)] cursor-pointer"
            >
              {AUTO_CALL_PRESET_SECONDS.map((s) => (
                <option key={s} value={s}>{s}s</option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[var(--vt-fg-muted)]"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            aria-label="Toggle voice"
            onClick={() => {
              const next = !jaldiState.voiceEnabled;
              audioManager.configure({ voiceEnabled: next });
              void handleModeToggle(jaldiState.callingMode, jaldiState.autoIntervalSeconds, next);
            }}
          >
            {jaldiState.voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Repeat number"
            disabled={!jaldiState.currentNumber}
            onClick={() => {
              if (jaldiState.currentNumber) {
                audioManager.unlock();
                audioManager.announceNumber(jaldiState.currentNumber, jaldiState.voiceLocale, true);
              }
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {isPaused && (
        <div role="alert" className="rounded-xl border border-amber-500 bg-amber-500/15 px-3 py-2 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
          Game Paused — No new numbers will be drawn until you press Resume.
        </div>
      )}

      {/* Celebratory Full House Game Over banner */}
      {fullHouseWinner && (
        <div className="rounded-2xl border-2 border-amber-500 bg-amber-500/15 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
          <div>
            <p className="text-sm sm:text-base font-extrabold text-amber-900 dark:text-amber-200">
              🏆 Game Over! {fullHouseWinner.playerNickname} won {fullHouseWinner.patternLabel}!
            </p>
            <p className="text-xs text-[var(--vt-fg-muted)]">
              Finish now to settle rewards &amp; show complete results to everyone.
            </p>
          </div>
          <Button size="md" variant="primary" onClick={handleFinishNow}>
            <Trophy className="h-4 w-4" /> Finish &amp; Check Results
          </Button>
        </div>
      )}

      {/* Prominent Instant Claim Banner when Host also plays! */}
      {readyClaims.length > 0 && (
        <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-500/15 p-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
            🎉 You completed: {readyClaims.map((r) => r.patternLabel).join(', ')}!
          </span>
          <div className="flex flex-wrap gap-2">
            {readyClaims.map((r) => (
              <Button key={`${r.ticketId}-${r.patternId}`} size="sm" variant="primary" onClick={() => handleClaim(r.ticketId, r.patternId)}>
                Claim {r.patternLabel}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Tab Switcher when Host chooses Play & Call */}
      {hostPlays && !tvMode && (
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--vt-surface-muted)] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('tickets')}
            className={cn(
              'min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold transition-all',
              mobileTab === 'tickets' ? 'bg-[var(--vt-surface)] text-[var(--vt-primary)] shadow-sm' : 'text-[var(--vt-fg-muted)]',
            )}
          >
            My Tickets ({myTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('board')}
            className={cn(
              'min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold transition-all',
              mobileTab === 'board' ? 'bg-[var(--vt-surface)] text-[var(--vt-primary)] shadow-sm' : 'text-[var(--vt-fg-muted)]',
            )}
          >
            1–90 Call Board
          </button>
        </div>
      )}

      {/* Main Split View: Both side-by-side on Desktop, tabbed on Mobile! */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Host Tickets panel (Play & Call mode) */}
        {hostPlays && !tvMode && (
          <div className={cn('lg:col-span-6 space-y-3', mobileTab === 'board' && 'hidden lg:block')}>
            {myTickets.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {myTickets.map((t, idx) => (
                  <Button key={t.ticketId} size="sm" variant={idx === activeTicketIdx ? 'primary' : 'outline'} onClick={() => setActiveTicketIdx(idx)}>
                    Ticket {idx + 1}
                  </Button>
                ))}
              </div>
            )}
            {activeTicket && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--vt-fg-muted)]">
                    {jaldiState.config.autoMark ? 'Auto-mark ON' : 'Tap called numbers'}
                  </span>
                  {!gameFullscreen && (
                    <select
                      aria-label="Ticket Theme"
                      value={prefs.ticketTheme}
                      onChange={(e) => setPreferences({ ticketTheme: e.target.value as TicketTheme })}
                      className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)] px-2 py-1 text-xs font-bold"
                    >
                      {TICKET_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  )}
                </div>
                <TambolaTicketView
                  ticket={activeTicket}
                  theme={prefs.ticketTheme}
                  calledNumbers={calledSet}
                  autoMark={jaldiState.config.autoMark}
                  largeText={prefs.largeText}
                  onToggleMark={handleMarkToggle}
                />
                <Card className="p-3 grid grid-cols-2 gap-2">
                  {jaldiState.config.patterns.filter((p) => p.enabled).map((p) => {
                    const patEval = evaluatePattern(activeTicket.grid, p, calledSet);
                    const claimed = jaldiState.claimedPatternIds.includes(p.id);
                    const ready = patEval.eligible && patEval.satisfied && !claimed;
                    return (
                      <div key={p.id} className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-2 flex items-center justify-between gap-1.5">
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{p.label}</p>
                          <p className="text-[10px] text-[var(--vt-fg-muted)]">{patEval.matchedCount}/{patEval.targetCount} · {p.rewardCoins}</p>
                        </div>
                        <Button size="sm" variant={ready ? 'primary' : 'outline'} disabled={claimed} onClick={() => handleClaim(activeTicket.ticketId, p.id)}>
                          {claimed ? 'Won' : 'Claim'}
                        </Button>
                      </div>
                    );
                  })}
                </Card>
              </>
            )}
          </div>
        )}

        {/* 1-90 Board & Winners panel */}
        <div className={cn(hostPlays && !tvMode ? 'lg:col-span-6' : 'lg:col-span-8', hostPlays && !tvMode && mobileTab === 'tickets' && 'hidden lg:block', 'space-y-4')}>
          <TambolaBoard
            drawnNumbers={jaldiState.drawnNumbers}
            currentNumber={jaldiState.currentNumber}
            compact={hostPlays && !tvMode}
            tvMode={tvMode}
          />
        </div>

        {/* Winners & End Control */}
        <div className={cn(hostPlays && !tvMode ? 'lg:col-span-12' : 'lg:col-span-4', 'space-y-3')}>
          <Card className="p-4 space-y-2.5">
            <h2 className="vt-heading text-base font-bold flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-amber-500" /> Rewards &amp; Winners
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {jaldiState.config.patterns.filter((p) => p.enabled).map((p) => {
                const ws = jaldiState.winners.filter((w) => w.patternId === p.id);
                return (
                  <div key={p.id} className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-2.5 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{p.label}</span>
                      <Badge tone={ws.length > 0 ? 'success' : 'accent'}>
                        {ws.length > 0 ? 'Won' : jaldiState.config.coinFree ? 'Free' : p.rewardCoins}
                      </Badge>
                    </div>
                    {ws.length > 0 && (
                      <p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        {ws.map((w) => `${w.playerNickname} (${w.rewardCoins})`).join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {!confirmEnd ? (
              <Button size="sm" variant="ghost" className="text-[#DC2626]" onClick={() => setConfirmEnd(true)}>
                <StopCircle className="h-4 w-4" /> End / Cancel Game
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button size="sm" variant="danger" onClick={handleEndGame}>Confirm End &amp; Refund</Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmEnd(false)}>Keep Playing</Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
