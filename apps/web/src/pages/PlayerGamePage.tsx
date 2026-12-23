import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Coins, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { EMOJI_REACTIONS, TICKET_THEMES } from '@vinodam/config';
import { evaluatePattern } from '@vinodam/game-jaldi-five';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type {
  GenericGameStateDto,
  JaldiGameStateDto,
  TicketTheme,
} from '@vinodam/shared-types';
import { Badge, Button, Card } from '@vinodam/ui';
import { TambolaBoard } from '../components/TambolaBoard';
import { NumberBall } from '../components/NumberBall';
import { TambolaTicketView } from '../components/TambolaTicketView';
import { OnlineTurnGameView } from '../games/OnlineTurnGameView';
import { useAppStore } from '../state/useAppStore';

export const PlayerGamePage: React.FC = () => {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').toUpperCase();
  const navigate = useNavigate();

  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const jaldiState = useAppStore((s) => s.jaldiState);
  const genericGameState = useAppStore((s) => s.genericGameState);
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const setRoom = useAppStore((s) => s.setRoom);
  const setJaldiState = useAppStore((s) => s.setJaldiState);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const [activeTicketIdx, setActiveTicketIdx] = useState(0);
  const [showBoard, setShowBoard] = useState(false);

  useEffect(() => {
    if (!session || !roomCode) return;
    const sock = connectSocket();
    emitWithAck<{ room: typeof room; game: JaldiGameStateDto | GenericGameStateDto | null }>((cb) =>
      sock.emit('room:reconnect', { roomCode }, cb),
    )
      .then((res) => {
        if (res.room) setRoom(res.room);
        if (res.game && 'drawnNumbers' in res.game) setJaldiState(res.game as JaldiGameStateDto);
        else if (res.game) setGenericGameState(res.game as GenericGameStateDto);
      })
      .catch(() => {});
  }, [session, roomCode, connectSocket, setRoom, setJaldiState, setGenericGameState]);

  useEffect(() => {
    if (jaldiState?.status === 'COMPLETED' || jaldiState?.status === 'CANCELLED') {
      navigate(`/results/${jaldiState.gameId}`);
    }
  }, [jaldiState?.status, jaldiState?.gameId, navigate]);

  // If this room is playing a turn-based game (Tic-Tac-Toe / Connect Four)
  if (genericGameState && room && room.selectedGameId !== 'jaldi-five') {
    return <OnlineTurnGameView room={room} state={genericGameState} />;
  }

  const calledSet = useMemo(() => new Set(jaldiState?.drawnNumbers ?? []), [jaldiState?.drawnNumbers]);

  if (!jaldiState || !room || !session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="text-[var(--vt-fg-muted)]">Loading your ticket for room {roomCode}...</p>
        <Link to={`/rooms/${roomCode}`}><Button variant="outline">Back to Lobby</Button></Link>
      </div>
    );
  }

  const sock = connectSocket();
  const me = room.players.find((p) => p.playerId === session.playerId);
  const myTickets = jaldiState.myTickets;
  const activeTicket = myTickets[Math.min(activeTicketIdx, Math.max(0, myTickets.length - 1))];
  const isPaused = jaldiState.status === 'PAUSED';
  const lastFive = jaldiState.drawnNumbers.slice(-6, -1).reverse();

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
      pushToast(err instanceof Error ? err.message : 'Number has not been called yet.', 'warning');
    }
  };

  const handleClaim = async (ticketId: string, patternId: string) => {
    audioManager.unlock();
    try {
      const res = await emitWithAck<{ status: string; reason?: string; patternLabel: string }>((cb) =>
        sock.emit(
          'jaldi:claim',
          {
            roomCode: room.roomCode,
            gameId: jaldiState.gameId,
            ticketId,
            patternId,
            idempotencyKey: createIdempotencyKey('claim'),
          },
          cb,
        ),
      );
      if (res.status === 'accepted') {
        audioManager.playSfx('winner');
        pushToast(`Claim accepted for ${res.patternLabel}!`, 'success');
      }
    } catch (err) {
      audioManager.playSfx('error');
      pushToast(err instanceof Error ? err.message : 'Claim rejected.', 'warning');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-3 py-3 sm:py-5 space-y-3">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link to={`/rooms/${room.roomCode}`}>
            <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <p className="font-display text-base font-extrabold leading-tight">{room.name}</p>
            <p className="text-xs text-[var(--vt-fg-muted)]">
              <span className="font-mono">{room.roomCode}</span> · {me?.nickname}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {room.coinConfig.enabled && (
            <Badge tone="accent"><Coins className="h-3 w-3" /> {me?.coinBalance ?? 0}</Badge>
          )}
          <Badge tone={isPaused ? 'warning' : 'success'}>{jaldiState.status}</Badge>
        </div>
      </div>

      {isPaused && (
        <div role="alert" className="rounded-xl border border-amber-500 bg-amber-500/15 px-3 py-2 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
          Game Paused — Wait for the host to resume.
        </div>
      )}

      {/* Current called number banner */}
      <Card className="flex items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <NumberBall value={jaldiState.currentNumber} size="md" pulse />
          <div>
            <span className="text-[11px] font-bold uppercase text-[var(--vt-fg-muted)]">
              Called {jaldiState.drawnNumbers.length}/90
            </span>
            <div className="mt-1 flex flex-wrap gap-1">
              {lastFive.map((n) => (
                <span key={n} className="inline-flex h-6 w-6 items-center justify-center rounded bg-[var(--vt-surface-muted)] text-xs font-bold tabular-nums">
                  {n}
                </span>
              ))}
            </div>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => setShowBoard((v) => !v)}>
          {showBoard ? 'Hide Board' : '1–90 Board'}
        </Button>
      </Card>

      {showBoard && (
        <TambolaBoard
          drawnNumbers={jaldiState.drawnNumbers}
          currentNumber={jaldiState.currentNumber}
          compact
        />
      )}

      {/* Ticket Switcher */}
      {myTickets.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {myTickets.map((t, idx) => (
            <Button
              key={t.ticketId}
              size="sm"
              variant={idx === activeTicketIdx ? 'primary' : 'outline'}
              onClick={() => setActiveTicketIdx(idx)}
            >
              Ticket {idx + 1}
            </Button>
          ))}
        </div>
      )}

      {/* Active ticket */}
      {activeTicket ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--vt-fg-muted)]">
              {jaldiState.config.autoMark ? 'Auto-mark is enabled' : 'Tap called numbers to mark'}
            </span>
            <select
              aria-label="Ticket Theme"
              value={prefs.ticketTheme}
              onChange={(e) => setPreferences({ ticketTheme: e.target.value as TicketTheme })}
              className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)] px-2 py-1 text-xs font-semibold"
            >
              {TICKET_THEMES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <TambolaTicketView
            ticket={activeTicket}
            theme={prefs.ticketTheme}
            calledNumbers={calledSet}
            autoMark={jaldiState.config.autoMark}
            largeText={prefs.largeText}
            onToggleMark={handleMarkToggle}
          />
        </div>
      ) : (
        <Card className="p-6 text-center text-sm text-[var(--vt-fg-muted)]">
          No ticket issued for your session in this game.
        </Card>
      )}

      {/* Patterns & Claim buttons */}
      {activeTicket && (
        <Card className="p-4 space-y-2.5">
          <h2 className="font-display text-base font-bold flex items-center gap-1.5">
            <Trophy className="h-4 w-4 text-amber-500" /> Winning Patterns
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {jaldiState.config.patterns
              .filter((p) => p.enabled)
              .map((p) => {
                const patEval = evaluatePattern(activeTicket.grid, p, calledSet);
                const claimed = jaldiState.claimedPatternIds.includes(p.id);
                const winner = jaldiState.winners.find((w) => w.patternId === p.id);
                const ready = patEval.eligible && patEval.satisfied && !claimed;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{p.label}</p>
                      <p className="text-[11px] text-[var(--vt-fg-muted)]">
                        {winner
                          ? `Won by ${winner.playerNickname}`
                          : `${patEval.matchedCount}/${patEval.targetCount} · ${jaldiState.config.coinFree ? 'Free' : `${p.rewardCoins}c`}`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={ready ? 'primary' : 'outline'}
                      disabled={claimed || (isPaused && !jaldiState.config.allowClaimsDuringPause)}
                      onClick={() => handleClaim(activeTicket.ticketId, p.id)}
                    >
                      {claimed ? 'Claimed' : 'Claim'}
                    </Button>
                  </div>
                );
              })}
          </div>
        </Card>
      )}

      {/* Family-safe quick emoji reactions */}
      <div className="flex items-center justify-center gap-1.5 pt-1">
        {EMOJI_REACTIONS.slice(0, 6).map((r) => (
          <button
            key={r.id}
            type="button"
            aria-label={`React ${r.label}`}
            onClick={() => sock.emit('room:reaction', { roomCode: room.roomCode, emojiId: r.id }, () => {})}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--vt-border)] bg-[var(--vt-surface)] text-lg hover:scale-110 transition-transform"
          >
            {r.emoji}
          </button>
        ))}
      </div>
    </div>
  );
};
