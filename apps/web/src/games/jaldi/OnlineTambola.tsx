import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pause, Play, RotateCcw, ShieldCheck, SkipForward, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { AUTO_CALL_PRESET_SECONDS, TICKET_THEMES } from '@vinodam/config';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type { ApiResponse, GenericGameStateDto, JaldiGameStateDto, JaldiPendingClaimDto, RoomDto, TicketTheme } from '@vinodam/shared-types';
import { Button, Select, Switch } from '@vinodam/ui';
import { useBoardTheme } from '../../components/BoardThemePills';
import { FullscreenGameButton } from '../../components/FullscreenGameButton';
import { ReactionBar } from '../../components/ReactionBar';
import { GameArena } from '../../stage/GameArena';
import { LeaveRoom } from '../../stage/LeaveRoom';
import { CHEER_MS, WinnerCheer } from '../../stage/WinnerCheer';
import { useAppStore } from '../../state/useAppStore';
import { OnlineTurnGameView } from '../OnlineTurnGameView';
import { TambolaCaller, TambolaTable, type TableCheck } from './TambolaTable';

const CHECK_MS = 3600;

/** The room's Tambola table. The caller's controls appear only for the host. */
export const OnlineTambola: React.FC = () => {
  const roomCode = (useParams().roomCode ?? '').toUpperCase();
  const navigate = useNavigate();
  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const game = useAppStore((s) => s.jaldiState);
  const genericGameState = useAppStore((s) => s.genericGameState);
  const lastResult = useAppStore((s) => s.lastResult);
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const setRoom = useAppStore((s) => s.setRoom);
  const setGame = useAppStore((s) => s.setJaldiState);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);
  const [help, setHelp] = useBoardTheme<'on' | 'off'>('vt_tambola_help', ['on', 'off'], 'on');
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [checks, setChecks] = useState<TableCheck[]>([]);

  useEffect(() => {
    if (!session || !roomCode) return;
    emitWithAck<{ room: RoomDto; game: JaldiGameStateDto | GenericGameStateDto | null }>((cb) => connectSocket().emit('room:reconnect', { roomCode }, cb))
      .then((res) => {
        if (res.room) setRoom(res.room);
        if (res.game && 'drawnNumbers' in res.game) setGame(res.game);
        else if (res.game) setGenericGameState(res.game);
      })
      .catch(() => {});
  }, [session, roomCode, connectSocket, setRoom, setGame, setGenericGameState]);

  // Everyone sees every winning ticket being checked, one after another
  const seenRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!game) return;
    if (!seenRef.current) {
      seenRef.current = new Set(game.winners.map((w) => w.claimId));
      return;
    }
    const fresh = game.winners.filter((w) => !seenRef.current!.has(w.claimId));
    if (fresh.length === 0) return;
    fresh.forEach((w) => seenRef.current!.add(w.claimId));
    setChecks((q) => [
      ...q,
      ...fresh.map((w) => ({
        key: w.claimId,
        name: w.playerId === session?.playerId ? 'You' : w.playerNickname,
        prize: game.config.patterns.find((p) => p.id === w.patternId)!,
        grid: w.grid ?? null,
        valid: true,
        text: game.config.coinFree ? 'Every number checks out.' : `Good for ${w.rewardCoins} coins.`,
      })),
    ]);
  }, [game, session?.playerId]);
  const check = checks[0] ?? null;
  useEffect(() => {
    if (!check) return undefined;
    const t = setTimeout(() => setChecks((q) => q.slice(1)), CHECK_MS);
    return () => clearTimeout(t);
  }, [check]);

  // Nothing is being played, so there is nothing to wait for here
  const idle = Boolean(room && !game && !genericGameState && room.status !== 'IN_PROGRESS' && room.status !== 'PAUSED');
  useEffect(() => {
    if (!idle) return undefined;
    const t = setTimeout(() => navigate(`/rooms/${roomCode}`, { replace: true }), 800);
    return () => clearTimeout(t);
  }, [idle, navigate, roomCode]);

  const over = Boolean(game && (game.status === 'COMPLETED' || game.status === 'CANCELLED' || lastResult?.gameId === game.gameId));
  const gameId = game?.gameId;
  const [cheering, setCheering] = useState(false);
  // Let the last ticket be checked in front of everyone before the results open
  useEffect(() => {
    if (!over || check) return undefined;
    // Cheered in the hall first. The confetti carries on over the results.
    const cheer = setTimeout(() => {
      setCheering(true);
      audioManager.playSfx('fanfare');
      useAppStore.getState().triggerCelebration();
    }, 400);
    const t = setTimeout(() => navigate(`/results/${gameId}`, { replace: true }), 400 + CHEER_MS);
    return () => {
      clearTimeout(cheer);
      clearTimeout(t);
    };
  }, [over, check, gameId, navigate]);

  const count = game?.drawnNumbers.length ?? 0;
  const auto = game?.callingMode === 'automatic' && game.status === 'IN_PROGRESS' && !over;
  const interval = (game?.autoIntervalSeconds ?? 8) * 1000;
  const [progress, setProgress] = useState(0);
  const winCount = game?.winners.length ?? 0;
  useEffect(() => {
    if (!auto) return undefined;
    const from = performance.now();
    const t = setInterval(() => setProgress(Math.min(1, (performance.now() - from) / interval)), 200);
    setProgress(0);
    return () => clearInterval(t);
  }, [auto, interval, count, winCount]);

  const outTickets = useMemo(
    () => new Set(game?.config.bogeyRule === 'ticket_out' ? game.recentClaims.filter((c) => c.bogey).map((c) => c.ticketId) : []),
    [game],
  );

  if (genericGameState && room && room.selectedGameId !== 'jaldi-five') return <OnlineTurnGameView room={room} state={genericGameState} />;
  if (!game || !room || !session) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <p className="text-[var(--vt-fg-muted)]">{room && room.selectedGameId !== 'jaldi-five' ? 'Opening the game' : 'Finding your tickets'} for room {roomCode}...</p>
        <Link to={`/rooms/${roomCode}`}><Button variant="outline">Back to lobby</Button></Link>
      </div>
    );
  }

  const sock = connectSocket();
  const isHost = room.hostPlayerId === session.playerId;
  const paused = game.status === 'PAUSED';
  const ids = { roomCode: room.roomCode, gameId: game.gameId };
  const fullHouse = game.winners.find((w) => w.patternId.includes('full_house'));
  const callsByHand = isHost && game.config.hostMode !== 'only_play';

  const run = async <T,>(send: (cb: (res: ApiResponse<T>) => void) => void, failed: string): Promise<T | null> => {
    audioManager.unlock();
    try {
      return await emitWithAck<T>(send);
    } catch (err) {
      audioManager.playSfx('error');
      pushToast(err instanceof Error ? err.message : failed, 'warning');
      return null;
    }
  };
  const draw = async () => {
    if (busy) return;
    setBusy(true);
    await run((cb) => sock.emit('jaldi:draw', { ...ids, idempotencyKey: createIdempotencyKey('draw') }, cb as never), 'Could not call the next number.');
    setBusy(false);
  };
  const togglePause = async () => {
    const next = await run<JaldiGameStateDto | GenericGameStateDto>((cb) => sock.emit(paused ? 'game:resume' : 'game:pause', ids, cb), 'That did not work. Try again.');
    if (next && 'drawnNumbers' in next) setGame(next);
  };
  const setCalling = async (patch: { callingMode?: 'manual' | 'automatic'; autoIntervalSeconds?: number; voiceEnabled?: boolean }) => {
    const next = await run<JaldiGameStateDto>(
      (cb) => sock.emit('jaldi:calling-mode', {
        ...ids, callingMode: game.callingMode, autoIntervalSeconds: game.autoIntervalSeconds, voiceEnabled: game.voiceEnabled, voiceLocale: game.voiceLocale, ...patch,
      }, cb),
      'Could not change how numbers are called.',
    );
    if (next) setGame(next);
  };
  const mark = async (ticketId: string, number: number, marked: boolean) => {
    if (marked && !game.drawnNumbers.includes(number)) {
      audioManager.playSfx('error');
      return;
    }
    // Mark at once: waiting for the server makes the pen feel slow
    audioManager.playSfx(marked ? 'daub' : 'undaub');
    const put = (marks: number[]) => {
      const cur = useAppStore.getState().jaldiState;
      if (cur) setGame({ ...cur, myTickets: cur.myTickets.map((t) => (t.ticketId === ticketId ? { ...t, marks } : t)) });
    };
    const before = game.myTickets.find((t) => t.ticketId === ticketId)!.marks;
    put(marked ? [...before, number] : before.filter((n) => n !== number));
    const res = await run<{ marks: number[] }>((cb) => sock.emit('jaldi:mark-number', { ...ids, ticketId, number, marked }, cb), 'That mark did not reach the server.');
    put(res?.marks ?? before);
  };
  const claim = async (ticketId: string, patternId: string) => {
    audioManager.playSfx('claim');
    const res = await run<JaldiPendingClaimDto>((cb) => sock.emit('jaldi:claim', { ...ids, ticketId, patternId, idempotencyKey: createIdempotencyKey('claim') }, cb), 'Your claim did not reach the caller.');
    if (res?.status !== 'rejected') return;
    audioManager.playSfx('quiz-wrong');
    setChecks((q) => [...q, {
      key: res.claimId, name: 'You', prize: game.config.patterns.find((p) => p.id === patternId)!, valid: false,
      grid: res.bogey ? game.myTickets.find((t) => t.ticketId === ticketId)!.grid : null,
      text: `${res.reason ?? 'Not this time.'}${res.bogey && game.config.bogeyRule === 'ticket_out' ? ' This ticket is out.' : ''}`,
    }]);
  };
  const end = async (event: 'game:finish' | 'game:cancel', reason: string) => {
    if (await run((cb) => sock.emit(event, { ...ids, reason }, cb as never), 'Could not end the game.')) navigate(`/results/${game.gameId}`, { replace: true });
  };

  return (
    <GameArena gameId="jaldi-five" className="min-h-[100dvh]">
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col gap-3 px-3 pb-24 pt-3 sm:px-5">
        <header className="flex items-center justify-between gap-2">
          <Link to={`/rooms/${room.roomCode}`} replace state={{ stay: true }}><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Lobby</Button></Link>
          <p className="min-w-0 truncate text-center text-sm font-extrabold text-white">
            {room.name}
            <span className="block truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
              {paused ? 'Paused by the host' : `${count} of 90 called`}, {game.totalTickets} tickets in play
            </span>
          </p>
          <div className="flex items-center gap-1.5">
            {isHost && (
              <Button size="sm" variant={paused ? 'primary' : 'outline'} onClick={togglePause} aria-label={paused ? 'Resume' : 'Pause'}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </Button>
            )}
            <FullscreenGameButton compact />
            <LeaveRoom gameId="jaldi-five" roomCode={room.roomCode} live={!over} note="The caller goes on without you. From the lobby you can come back to your tickets." />
          </div>
        </header>

        <TambolaTable
          tickets={game.myTickets}
          outTickets={outTickets}
          drawn={game.drawnNumbers}
          prizes={game.config.patterns.filter((p) => p.enabled)}
          prizeValue={(p) => (game.config.coinFree ? 'For the glory' : `${p.rewardCoins} coins`)}
          wins={game.winners.map((w) => ({ patternId: w.patternId, ticketId: w.ticketId, drawIndex: w.drawIndex, mine: w.playerId === session.playerId, name: w.playerId === session.playerId ? 'You' : w.playerNickname }))}
          sharing={game.config.tiePolicy === 'same_draw_shared'}
          check={check}
          autoMark={game.config.autoMark}
          help={help === 'on'}
          frozen={over || (paused && !game.config.allowClaimsDuringPause)}
          onMark={(...a) => void mark(...a)}
          onClaim={(...a) => void claim(...a)}
          caller={
            <TambolaCaller drawn={game.drawnNumbers} progress={auto ? progress : null} waiting={callsByHand && !auto ? 'Call the first number' : 'Eyes down...'} big={game.myTickets.length === 0}>
              {callsByHand && !auto && (
                <Button size="lg" loading={busy} disabled={paused || over || game.remainingCount === 0} onClick={() => void draw()}>
                  <SkipForward className="h-5 w-5" /> Call
                </Button>
              )}
            </TambolaCaller>
          }
          side={
            <>
              {fullHouse && !over && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--vt-primary)] px-4 py-3 font-extrabold text-[var(--vt-primary-fg)]">
                  <span className="flex items-center gap-2"><Trophy className="h-5 w-5" /> {fullHouse.playerNickname} has a Full House!</span>
                  {isHost && <Button size="sm" variant="secondary" onClick={() => void end('game:finish', 'Game over after Full House.')}>Finish and show results</Button>}
                </div>
              )}
              {isHost && (
                <details className="rounded-2xl bg-black/25 px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-white">Caller's desk</summary>
                  <div className="mt-3 space-y-3">
                    <Switch label="Call numbers automatically" checked={game.callingMode === 'automatic'} onChange={(on) => void setCalling({ callingMode: on ? 'automatic' : 'manual' })} />
                    <Select label="Time between numbers" value={game.autoIntervalSeconds} onChange={(e) => void setCalling({ autoIntervalSeconds: Number(e.target.value) })}>
                      {AUTO_CALL_PRESET_SECONDS.map((s) => <option key={s} value={s}>{s} seconds</option>)}
                    </Select>
                    <Switch
                      label="Speak the numbers"
                      checked={game.voiceEnabled}
                      onChange={(on) => {
                        audioManager.configure({ voiceEnabled: on });
                        void setCalling({ voiceEnabled: on });
                      }}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" disabled={!game.currentNumber} onClick={() => audioManager.announceNumber(game.currentNumber!, game.voiceLocale, true)}>
                        <RotateCcw className="h-4 w-4" /> Say it again
                      </Button>
                      <Link to={`/fairness/${game.gameId}`} target="_blank"><Button size="sm" variant="outline"><ShieldCheck className="h-4 w-4" /> Fairness proof</Button></Link>
                      {confirmEnd ? (
                        <>
                          <Button size="sm" variant="danger" onClick={() => void end('game:cancel', 'Ended by host.')}>End it and refund everyone</Button>
                          <Button size="sm" variant="outline" onClick={() => setConfirmEnd(false)}>Keep playing</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(true)}>End game</Button>
                      )}
                    </div>
                  </div>
                </details>
              )}
              {game.myTickets.length > 0 && (
                <details className="rounded-2xl bg-black/25 px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-white">My tickets</summary>
                  <div className="mt-3 space-y-3">
                    {!game.config.autoMark && <Switch label="Remind me of numbers I missed" checked={help === 'on'} onChange={(on) => setHelp(on ? 'on' : 'off')} />}
                    <Select label="Ticket look" value={prefs.ticketTheme} onChange={(e) => setPreferences({ ticketTheme: e.target.value as TicketTheme })}>
                      {TICKET_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </Select>
                  </div>
                </details>
              )}
            </>
          }
        />
        <ReactionBar roomCode={room.roomCode} />
      </div>
      {cheering && <div className="fixed inset-0 z-[60]"><WinnerCheer kind={fullHouse?.playerId === session?.playerId ? 'win' : 'done'} headline={fullHouse ? (fullHouse.playerId === session?.playerId ? 'Full House! You win!' : `Full House! ${fullHouse.playerNickname} wins!`) : 'Game over!'} /></div>}
    </GameArena>
  );
};
