import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Check, Crown } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { getLudoGeometry, getLudoPath, type LudoAction, type LudoState } from '@vinodam/game-ludo';
import { Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { Dice3D } from '../components/Dice3D';
import { StageOptions } from '../stage/GameStage';
import { armsOf, boardTurn, relativeSeat, squareSize, stackOffset, tokenPoint, variantOf, type BoardPoint } from './ludo/geometry';
import { LudoBoardArt } from './ludo/LudoBoardArt';
import { DEFAULT_COLOR_HEX, LUDO_THEME_IDS, LUDO_THEME_OPTIONS, LUDO_THEMES, type LudoBoardThemeId, type LudoTokenStyle } from './ludo/themes';

const STEP_MS = 150;
const RUN_HOME_MS = 34;
const ROLL_MS = 640;

/** A turned wooden pawn seen slightly from above */
const Pawn: React.FC<{ look: LudoTokenStyle; lit: boolean }> = ({ look, lit }) => (
  <svg viewBox="0 0 40 52" className="h-full w-full overflow-visible" aria-hidden="true">
    <ellipse cx="20" cy="45" rx="13.5" ry="4.6" fill="rgba(0,0,0,0.36)" />
    <path d="M7.5 41.5 C7.5 36 12 34.5 13.6 28.5 L26.4 28.5 C28 34.5 32.5 36 32.5 41.5 C32.5 46 26.9 48 20 48 C13.1 48 7.5 46 7.5 41.5 Z" fill={look.bg} stroke={look.dark} strokeWidth="1.8" />
    <ellipse cx="20" cy="28.6" rx="8" ry="2.7" fill={look.dark} opacity="0.55" />
    <circle cx="20" cy="17" r="12.2" fill={look.bg} stroke={lit ? '#FFFFFF' : look.dark} strokeWidth={lit ? 2.6 : 1.8} />
    <path d="M11 41.2 C11.6 37.6 14.6 35.4 15.8 31.6" stroke="rgba(255,255,255,0.6)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <ellipse cx="15.6" cy="12.2" rx="4.4" ry="3" fill="#FFFFFF" opacity="0.72" transform="rotate(-28 15.6 12.2)" />
  </svg>
);

export interface LudoGameViewProps {
  state: LudoState;
  playerName: (id: string) => string;
  /** Whose seat is at the bottom of this screen. Leave empty when everyone shares one device. */
  myPlayerId?: string;
  canAct: boolean;
  onAction: (action: LudoAction) => void;
  onAnimatingChange?: (animating: boolean) => void;
}

interface Hop {
  key: string;
  tick: number;
  ms: number;
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export const LudoGameView: React.FC<LudoGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAction, onAnimatingChange }) => {
  const [themeId, setThemeId] = useBoardTheme<LudoBoardThemeId>('vt_ludo_theme_v1', LUDO_THEME_IDS, 'classic');
  const [autoMoveId, setAutoMoveId] = useBoardTheme<'true' | 'false'>('vt_ludo_automove_v1', ['true', 'false'], 'true');
  const autoMove = autoMoveId === 'true';

  // `shown` trails the real state: every roll, hop and capture is played out before the next one starts
  const [trailing, setShown] = useState(state);
  const [trailingTokens, setTokens] = useState(state.tokens);
  const [hop, setHop] = useState<Hop | null>(null);
  const [dice, setDice] = useState<Record<string, { value: number; tick: number }>>({});
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<number | null>(null);
  const [landing, setLanding] = useState<{ x: number; y: number; tick: number } | null>(null);
  const queue = useRef<LudoState[]>([]);
  const lastQueued = useRef(state);
  const running = useRef(false);
  const epoch = useRef(0);
  const onAnimatingRef = useRef(onAnimatingChange);
  onAnimatingRef.current = onAnimatingChange;

  // Different players at the table: the trailing copy belongs to the previous match
  const sameTable = trailing.playerOrder.join() === state.playerOrder.join();
  const shown = sameTable ? trailing : state;
  const tokens = sameTable ? trailingTokens : state.tokens;

  const viewerId = myPlayerId && state.playerOrder.includes(myPlayerId) ? myPlayerId : state.playerOrder[0]!;
  const arms = armsOf(state);
  const turnDeg = boardTurn(state, viewerId);
  const { finishedPos } = getLudoGeometry(variantOf(state));

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onAnimatingRef.current?.(true);
    const mine = epoch.current;
    const live = () => epoch.current === mine;
    while (queue.current.length > 0 && live()) {
      const next = queue.current.shift()!;
      const event = next.event;
      // Far behind (slow phone, reconnect)? Catch up without replaying everything
      if (!event || queue.current.length > 3) {
        setTokens(next.tokens);
        setShown(next);
        continue;
      }
      if (event.kind === 'roll') {
        audioManager.playSfx('dice');
        setDice((d) => ({ ...d, [event.playerId]: { value: event.dice, tick: (d[event.playerId]?.tick ?? 0) + 1 } }));
        await wait(ROLL_MS);
        if (!live()) break;
        if (event.dice === 6 && event.outcome !== 'three-sixes') audioManager.playSfx('correct');
        if (event.outcome !== 'move') {
          if (event.outcome === 'three-sixes') audioManager.playSfx('wrong');
          // Leave the die in view long enough to read before the turn passes
          setShown((prev) => ({ ...prev, event, lastEvent: next.lastEvent, movesCount: next.movesCount, phase: 'roll', movableTokenIndices: [] }));
          await wait(event.outcome === 'three-sixes' ? 1000 : 520);
          if (!live()) break;
        }
      } else {
        const key = `${event.ownerId}-${event.tokenIndex}`;
        const place = (playerId: string, index: number, pos: number) =>
          setTokens((all) => ({ ...all, [playerId]: all[playerId]!.map((p, i) => (i === index ? pos : p)) }));
        setShown((prev) => ({ ...prev, movableTokenIndices: [] }));
        for (const [i, pos] of event.path.entries()) {
          setHop({ key, tick: next.movesCount * 10 + i, ms: STEP_MS });
          place(event.ownerId, event.tokenIndex, pos);
          audioManager.playSfx('hop', 1 + i * 0.06);
          await wait(STEP_MS);
          if (!live()) break;
        }
        if (!live()) break;
        if (event.captured.length > 0) {
          audioManager.playSfx('capture');
          const last = event.path.at(-1)!;
          setLanding({ ...tokenPoint(next, event.ownerId, last, event.tokenIndex, turnDeg), tick: next.movesCount });
          await wait(140);
          // The captured token runs the whole way back to its yard
          for (const hit of event.captured) {
            const stride = Math.max(1, Math.ceil(hit.from / 26));
            for (let pos = hit.from - stride; pos >= 0 && live(); pos -= stride) {
              setHop({ key: `${hit.playerId}-${hit.tokenIndex}`, tick: 0, ms: RUN_HOME_MS });
              place(hit.playerId, hit.tokenIndex, pos);
              await wait(RUN_HOME_MS);
            }
            place(hit.playerId, hit.tokenIndex, -1);
            await wait(180);
          }
        } else if (event.home) {
          audioManager.playSfx('fanfare');
          setLanding({ ...tokenPoint(next, event.ownerId, finishedPos, event.tokenIndex, turnDeg), tick: next.movesCount });
          await wait(480);
        }
        if (!live()) break;
      }
      setHop(null);
      setTokens(next.tokens);
      setShown(next);
      // Between two queued moves, let the eye catch up
      if (queue.current.length > 0) await wait(160);
    }
    if (!live()) return;
    running.current = false;
    setBusy(false);
    onAnimatingRef.current?.(false);
  }, [finishedPos, turnDeg]);

  useEffect(() => {
    const prev = lastQueued.current;
    if (state === prev) return;
    lastQueued.current = state;
    if (state.movesCount === prev.movesCount + 1) {
      queue.current.push(state);
      setAsked(null);
      void run();
      return;
    }
    if (state.movesCount === prev.movesCount && state.movesCount > 0) return;
    // New match, or we missed some moves: show the position as it is
    epoch.current++;
    queue.current = [];
    running.current = false;
    setAsked(null);
    setHop(null);
    setTokens(state.tokens);
    setShown(state);
    if (state.movesCount === 0) setDice({});
    setBusy(false);
    onAnimatingRef.current?.(false);
  }, [state, run]);

  useEffect(
    () => () => {
      epoch.current++;
      running.current = false;
    },
    [],
  );

  const theme = LUDO_THEMES[themeId];
  const palette = theme.palette ?? DEFAULT_COLOR_HEX;
  const over = Boolean(shown.winnerPlayerId);
  const turnId = shown.currentTurnPlayerId;
  const ownerId = shown.actingForPlayerId ?? turnId;
  // A tap already on its way to the server must not be sent twice
  const ready = canAct && !busy && !over && shown.movesCount === state.movesCount && asked !== state.movesCount;
  const canRoll = ready && shown.phase === 'roll';
  const canMove = ready && shown.phase === 'move';

  const act = useCallback(
    (action: LudoAction) => {
      setAsked(state.movesCount);
      onAction(action);
    },
    [onAction, state.movesCount],
  );
  // The server said no (or never answered): let the player try again
  useEffect(() => {
    if (asked === null) return undefined;
    const t = setTimeout(() => setAsked(null), 2500);
    return () => clearTimeout(t);
  }, [asked]);

  const choices = useMemo(() => {
    if (!canMove) return [];
    return shown.movableTokenIndices.map((index) => {
      const from = shown.tokens[ownerId]![index]!;
      const to = getLudoPath(shown, ownerId, from, shown.lastDice ?? 1).at(-1)!;
      return { index, from, at: tokenPoint(shown, ownerId, from, index, turnDeg), dest: tokenPoint(shown, ownerId, to, index, turnDeg) };
    });
  }, [canMove, shown, ownerId, turnDeg]);

  // Nothing to decide: one token can move, or every choice is the same square
  const onlyChoice = choices.length > 0 && choices.every((c) => c.from === choices[0]!.from) ? choices[0]! : null;
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    if (!onlyChoice || !autoMove) return undefined;
    const t = setTimeout(() => actRef.current({ type: 'move', tokenIndex: onlyChoice.index }), 420);
    return () => clearTimeout(t);
  }, [onlyChoice, autoMove]);

  // Keyboard: Space or Enter rolls, 1 to 4 picks a token
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && canRoll && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        actRef.current({ type: 'roll' });
      }
      const pick = choices.find((c) => String(c.index + 1) === e.key);
      if (pick) actRef.current({ type: 'move', tokenIndex: pick.index });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const square = squareSize(arms);

  /** A finger is wider than a square, so a tap picks the closest token that can move (or its destination) */
  const handleBoardTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (choices.length === 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    const y = ((e.clientY - box.top) / box.height) * 100;
    const gap = (p: BoardPoint) => Math.hypot(p.x - x, p.y - y);
    const nearest = choices
      .map((c) => ({ index: c.index, d: Math.min(gap({ x: c.at.x, y: c.at.y - square * 0.25 }), gap(c.dest) + square * 0.2) }))
      .sort((a, b) => a.d - b.d)[0]!;
    if (nearest.d <= square * 1.7) act({ type: 'move', tokenIndex: nearest.index });
  };

  const placed = useMemo(() => {
    const bySquare = new Map<string, number>();
    const all = shown.playerOrder.flatMap((pid) =>
      tokens[pid]!.map((pos, index) => {
        const at = tokenPoint(state, pid, pos, index, turnDeg);
        const spot = `${at.x.toFixed(1)},${at.y.toFixed(1)}`;
        const slot = bySquare.get(spot) ?? 0;
        bySquare.set(spot, slot + 1);
        return { pid, pos, index, at, spot, slot };
      }),
    );
    return all.map((t) => ({ ...t, stack: stackOffset(t.slot, bySquare.get(t.spot)!) }));
  }, [tokens, shown.playerOrder, state, turnDeg]);

  const nameOf = (id: string) => (id === myPlayerId && playerName(id) !== 'You' ? `${playerName(id)} (you)` : playerName(id));

  const message = (() => {
    if (over) return `${playerName(shown.winnerPlayerId!)} got everyone home!`;
    const e = shown.event;
    if (canRoll) return e?.kind === 'move' && e.bonus && e.playerId === turnId ? 'Bonus roll. Tap the dice!' : 'Tap the dice to roll';
    if (canMove) return ownerId !== turnId ? `Help ${playerName(ownerId)}: tap a token` : 'Tap a glowing token';
    if (!e) return shown.lastEvent;
    if (e.kind === 'roll') {
      if (e.outcome === 'three-sixes') return `Three 6s in a row. ${playerName(e.playerId)} lost the turn.`;
      return e.outcome === 'no-move' ? `${playerName(e.playerId)} rolled ${e.dice}. No move.` : `${playerName(e.playerId)} rolled ${e.dice}`;
    }
    if (e.captured.length > 0) {
      const victim = playerName(e.captured[0]!.playerId);
      return `${playerName(e.ownerId)} captured ${victim === 'You' ? 'your token' : victim}!`;
    }
    if (e.home) return `${playerName(e.ownerId)} got a token home!`;
    return playerName(turnId) === 'You' ? 'Your turn' : `${playerName(turnId)} to roll`;
  })();

  const dock = (pid: string, place: string, compact = false) => {
    const look = palette[state.colors[pid]!];
    const active = turnId === pid && !over;
    const home = tokens[pid]!.filter((p) => p === finishedPos).length;
    const rank = shown.rankings.indexOf(pid);
    const die = dice[pid];
    const myDie = pid === viewerId;
    const size = compact ? 30 : myDie ? 54 : 42;
    const rollable = active && canRoll;
    const captures = shown.captures?.[pid] ?? 0;
    const needsCapture = (state.mode === 'quick' || state.mode === 'master') && !over;
    return (
      <div
        key={pid}
        className={cn('vt-seat', compact && 'vt-seat-compact', active && 'vt-seat-live')}
        data-place={place}
        style={{ '--seat': look.bg, '--seat-ink': look.dark } as React.CSSProperties}
      >
        <button
          type="button"
          className={cn('vt-dice', rollable && 'vt-dice-ready', asked !== null && active && shown.phase === 'roll' && 'vt-dice-shake')}
          style={{ width: size + (compact ? 10 : 16), height: size + (compact ? 10 : 16) }}
          disabled={!rollable}
          onClick={() => act({ type: 'roll' })}
          aria-label={rollable ? 'Roll the dice' : `${playerName(pid)}'s dice${die ? `, last roll ${die.value}` : ''}`}
        >
          <span key={die?.tick ?? 0} className={cn('block', die && 'vt-dice-toss')}>
            <Dice3D value={die?.value ?? null} rollTick={die?.tick ?? 0} size={size} accentColor="#1E293B" />
          </span>
        </button>
        <div className="vt-seat-info">
          <p className="flex items-center gap-1 truncate text-sm font-extrabold text-white">
            {rank >= 0 && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label={`Place ${rank + 1}`} />}
            {pid.startsWith('Bot') && rank < 0 && !compact && <Bot className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
            <span className="truncate">{nameOf(pid)}</span>
          </p>
          <p className="vt-seat-pips" aria-label={`${home} of ${state.tokensPerPlayer} home`}>
            {Array.from({ length: state.tokensPerPlayer }, (_, i) => (
              <span key={i} className={cn('vt-seat-pip', i < home && 'vt-seat-pip-on')} />
            ))}
            {needsCapture && !compact && (
              <span className="ml-1 inline-flex items-center gap-0.5 text-xs font-bold text-white/85">
                {captures > 0 ? <Check className="h-3 w-3 text-emerald-300" /> : null}
                {captures > 0 ? 'capture' : 'needs a capture'}
              </span>
            )}
          </p>
        </div>
      </div>
    );
  };

  // Seats run clockwise from the local player, exactly as people would sit around the board
  const seats = state.playerOrder
    .map((pid) => ({ pid, seat: relativeSeat(state, viewerId, pid) }))
    .sort((a, b) => a.seat - b.seat);
  const CORNERS = ['bl', 'tl', 'tr', 'br'];

  return (
    <div className={cn('vt-table', arms !== 4 && 'vt-table-ring')}>
      <BoardThemePills options={LUDO_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Ludo board theme" className="vt-table-tools" />
      <StageOptions
        inline={
          <div className="vt-table-tools flex justify-center">
            <Button size="sm" variant="outline" aria-pressed={autoMove} onClick={() => setAutoMoveId(autoMove ? 'false' : 'true')}>
              Auto-move: {autoMove ? 'on' : 'off'}
            </Button>
          </div>
        }
      >
        <Switch label="Move by itself when there is only one choice" checked={autoMove} onChange={(on) => setAutoMoveId(on ? 'true' : 'false')} />
      </StageOptions>

      {arms === 4 ? (
        seats.map(({ pid, seat }) => dock(pid, CORNERS[seat]!))
      ) : (
        <>
          <div className="vt-table-rivals">{seats.slice(1).map(({ pid }) => dock(pid, 'rival', true))}</div>
          {dock(seats[0]!.pid, 'me')}
        </>
      )}

      <div className="vt-table-board" style={{ background: theme.frame }} data-round={arms !== 4 || undefined}>
        <div className="vt-cq relative h-full w-full" onClick={handleBoardTap}>
          <LudoBoardArt state={state} arms={arms} theme={theme} palette={palette} turnDeg={turnDeg} activeId={over ? null : turnId} />

          {choices.map((c) => (
            <span
              key={`dest-${c.index}`}
              className="vt-ludo-dest"
              style={{ left: `${c.dest.x}%`, top: `${c.dest.y}%`, width: `${square * 0.9}%`, borderColor: palette[state.colors[ownerId]!].dark }}
            />
          ))}
          {landing && <span key={landing.tick} className="vt-ludo-burst" style={{ left: `${landing.x}%`, top: `${landing.y}%` }} />}

          {placed.map(({ pid, pos, index, at, stack }) => {
            const key = `${pid}-${index}`;
            const lit = canMove && pid === ownerId && shown.movableTokenIndices.includes(index);
            const hopping = hop?.key === key ? hop : null;
            const size = square * (pos === -1 && arms === 4 ? 1.32 : 1.16) * (lit ? Math.max(stack.scale, 0.8) : stack.scale);
            return (
              <button
                key={key}
                type="button"
                disabled={!lit}
                // Pointer taps are resolved by the board; this handler is for keyboards and screen readers
                onClick={(e) => {
                  if (e.detail !== 0) return;
                  e.stopPropagation();
                  act({ type: 'move', tokenIndex: index });
                }}
                aria-label={`${state.colors[pid]} token ${index + 1}${pos === -1 ? ', in the yard' : pos === finishedPos ? ', home' : ''}${lit ? ', can move' : ''}`}
                className={cn('vt-pawn', lit && 'vt-pawn-lit')}
                style={{
                  width: `${size}cqw`,
                  height: `${size * 1.3}cqw`,
                  transform: `translate(${at.x + stack.dx * square - size / 2}cqw, ${at.y + stack.dy * square - size * 0.98}cqw)`,
                  transitionDuration: `${hopping?.ms ?? 160}ms`,
                  zIndex: hopping ? 60 : lit ? 50 : 10 + Math.round(at.y / 4),
                }}
              >
                <span key={hopping && hopping.tick > 0 ? hopping.tick : 'rest'} className={cn('block h-full w-full', hopping && hopping.tick > 0 && 'vt-pawn-arc', lit && 'vt-pawn-bob')}>
                  <Pawn look={palette[state.colors[pid]!]} lit={lit} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="vt-table-note" role="status">
        {message}
      </p>
    </div>
  );
};
