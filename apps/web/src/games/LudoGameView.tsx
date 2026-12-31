import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Bot, Check, Crown } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { getLudoGeometry, getLudoPath, type LudoAction, type LudoState } from '@vinodam/game-ludo';
import { Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { BoardDice, Dice3D, THROW_MS, type Throw } from '../components/Dice3D';
import { StageOptions } from '../stage/GameStage';
import { Pawn } from './Pawn';
import { eachStep, travel, type Stop, type Travel } from './travel';
import { armsOf, boardTurn, relativeSeat, squareSize, stackOffset, tokenPoint, variantOf, type BoardPoint } from './ludo/geometry';
import { LudoBoardArt } from './ludo/LudoBoardArt';
import { DEFAULT_COLOR_HEX, LUDO_THEME_IDS, LUDO_THEME_OPTIONS, LUDO_THEMES, type LudoBoardThemeId } from './ludo/themes';

const STEP_MS = 185;
const OUT_MS = 340;
/** A captured token runs home this fast per square, but never longer than the last number in all */
const RUN_HOME_MS = 26;
const RUN_HOME_MAX = 1050;

export interface LudoGameViewProps {
  state: LudoState;
  playerName: (id: string) => string;
  /** Whose seat is at the bottom of this screen. Leave empty when everyone shares one device. */
  myPlayerId?: string;
  canAct: boolean;
  onAction: (action: LudoAction) => void;
  onAnimatingChange?: (animating: boolean) => void;
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export const LudoGameView: React.FC<LudoGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAction, onAnimatingChange }) => {
  const [themeId, setThemeId] = useBoardTheme<LudoBoardThemeId>('vt_ludo_theme_v1', LUDO_THEME_IDS, 'classic');
  const [autoMoveId, setAutoMoveId] = useBoardTheme<'true' | 'false'>('vt_ludo_automove_v1', ['true', 'false'], 'true');
  const autoMove = autoMoveId === 'true';

  // `shown` trails the real state: every roll, hop and capture is played out before the next one starts
  const [trailing, setShown] = useState(state);
  const [trailingTokens, setTokens] = useState(state.tokens);
  /** The token on its way */
  const [moving, setMoving] = useState<string | null>(null);
  const pawns = useRef(new Map<string, HTMLButtonElement>());
  const trip = useRef<Travel | null>(null);
  /** The die that is in the air, and whose it is */
  const [thrown, setThrown] = useState<(Throw & { by: string; down: boolean }) | null>(null);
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
  /** Where a player's hand is when the die leaves it */
  const handOf = (pid: string) => {
    const seat = relativeSeat(state, viewerId, pid);
    if (state.playerOrder.length > 4) return seat === 0 ? { x: 88, y: 108 } : { x: 12 + ((seat * 19) % 78), y: -8 };
    return { x: seat < 2 ? 40 : 90, y: seat === 0 || seat === 3 ? 108 : -8 };
  };
  const handRef = useRef(handOf);
  handRef.current = handOf;
  const { finishedPos } = getLudoGeometry(variantOf(state));
  const square = squareSize(arms);
  /** The size every token is laid out at; stacked ones are only drawn smaller */
  const full = square * 1.32;

  /** Where every token stands. Tokens that share a square move apart, so none of them is ever hidden. */
  const layOut = (all: LudoState['tokens'], lit: (pid: string, index: number) => boolean = () => false) => {
    const spots = new Map<string, number>();
    return state.playerOrder.flatMap((pid) =>
      all[pid]!.map((pos, index) => {
        const at = tokenPoint(state, pid, pos, index, turnDeg);
        const spot = `${at.x.toFixed(1)},${at.y.toFixed(1)}`;
        const slot = spots.get(spot) ?? 0;
        spots.set(spot, slot + 1);
        return { pid, pos, index, at, spot, slot };
      }),
    ).map((t) => {
      const stack = stackOffset(t.slot, spots.get(t.spot)!);
      const glow = lit(t.pid, t.index);
      const scale = ((t.pos === -1 && arms === 4 ? 1.32 : 1.16) / 1.32) * (glow ? Math.max(stack.scale, 0.8) : stack.scale);
      return { ...t, glow, key: `${t.pid}-${t.index}`, stop: stopAt(t.at.x + stack.dx * square, t.at.y + stack.dy * square, scale) };
    });
  };
  const stopAt = (x: number, y: number, scale = 1.16 / 1.32): Stop => ({ x: x - (full * scale) / 2, y: y - full * scale * 0.98, scale });
  const boardRef = useRef({ layOut, stopAt, tokens });
  boardRef.current = { layOut, stopAt, tokens };

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onAnimatingRef.current?.(true);
    const mine = epoch.current;
    const live = () => epoch.current === mine;
    // Let the page finish drawing before the first piece sets off
    await Promise.resolve();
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
        setThrown((was) => ({ by: event.playerId, value: event.dice, tick: (was?.tick ?? next.movesCount) + 1, ms: THROW_MS, down: false, from: handRef.current(event.playerId) }));
        await wait(THROW_MS);
        setThrown((was) => was && { ...was, down: true });
        if (!live()) break;
        if (event.dice === 6 && event.outcome !== 'three-sixes') audioManager.playSfx('ludo-six');
        if (event.outcome !== 'move') {
          if (event.outcome === 'three-sixes') audioManager.playSfx('error');
          // Leave the die in view long enough to read before the turn passes
          setShown((prev) => ({ ...prev, event, lastEvent: next.lastEvent, movesCount: next.movesCount, phase: 'roll', movableTokenIndices: [] }));
          await wait(event.outcome === 'three-sixes' ? 1000 : 520);
          if (!live()) break;
        }
      } else {
        const board = boardRef.current;
        const resting = board.layOut(next.tokens);
        const standing = board.layOut(board.tokens);
        /** Sends one token along these squares and leaves it standing where the move ends */
        const send = async (pid: string, index: number, squares: number[], ms: number, hop: boolean, step?: (leg: number) => void) => {
          const key = `${pid}-${index}`;
          const el = pawns.current.get(key);
          const from = standing.find((t) => t.key === key)!.stop;
          const to = resting.find((t) => t.key === key)!.stop;
          const between = squares.slice(0, -1).map((pos) => {
            const at = tokenPoint(next, pid, pos, index, turnDeg);
            return board.stopAt(at.x, at.y);
          });
          flushSync(() => setMoving(key));
          const stopSteps = step ? eachStep(squares.length, ms, step) : () => {};
          if (el) {
            const t = travel(el, [from, ...between, to], { ms, hop });
            trip.current = t;
            await t.done;
          }
          if (live()) flushSync(() => setTokens((all) => ({ ...all, [pid]: all[pid]!.map((p, i) => (i === index ? squares.at(-1)! : p)) })));
          else stopSteps();
          trip.current?.release();
          trip.current = null;
        };
        setShown((prev) => ({ ...prev, movableTokenIndices: [] }));
        const out = event.path.length === 1 && event.path[0] === 0;
        if (out) audioManager.playSfx('ludo-out');
        await send(event.ownerId, event.tokenIndex, event.path, out ? OUT_MS : STEP_MS, true, out ? undefined : (i) => audioManager.playSfx('ludo-hop', 1 + i * 0.05));
        if (!live()) break;
        if (event.captured.length > 0) {
          audioManager.playSfx('ludo-hit');
          const last = event.path.at(-1)!;
          setLanding({ ...tokenPoint(next, event.ownerId, last, event.tokenIndex, turnDeg), tick: next.movesCount });
          await wait(140);
          // The captured token runs the whole way back to its yard
          for (const hit of event.captured) {
            const back = Array.from({ length: hit.from }, (_, i) => hit.from - 1 - i);
            await send(hit.playerId, hit.tokenIndex, [...back, -1], Math.min(RUN_HOME_MS, RUN_HOME_MAX / (back.length + 1)), false);
            if (!live()) break;
            await wait(120);
          }
        } else if (event.home) {
          audioManager.playSfx('ludo-home');
          setLanding({ ...tokenPoint(next, event.ownerId, finishedPos, event.tokenIndex, turnDeg), tick: next.movesCount });
          await wait(480);
        }
        if (!live()) break;
      }
      setMoving(null);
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
    trip.current?.release();
    setAsked(null);
    setMoving(null);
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

  const placed = layOut(tokens, (pid, index) => canMove && pid === ownerId && shown.movableTokenIndices.includes(index));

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
    const size = compact ? 28 : myDie ? 50 : 40;
    const rollable = active && canRoll;
    const captures = shown.captures?.[pid] ?? 0;
    const needsCapture = (state.mode === 'quick' || state.mode === 'master') && !over;
    return (
      <div
        key={pid}
        className={cn('vt-seat vt-seat-right', compact && 'vt-seat-compact', active && 'vt-seat-live')}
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
          <span key={die?.tick ?? 0} className={cn('block transition-opacity duration-200', thrown?.by === pid && !thrown.down && 'vt-dice-away')}>
            <Dice3D value={die?.value ?? null} size={size} />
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

          <BoardDice roll={thrown} />
          {placed.map(({ pid, pos, index, at, key, glow: lit, stop }) => {
            return (
              <button
                key={key}
                ref={(el) => { if (el) pawns.current.set(key, el); else pawns.current.delete(key); }}
                type="button"
                disabled={!lit}
                // Pointer taps are resolved by the board; this handler is for keyboards and screen readers
                onClick={(e) => {
                  if (e.detail !== 0) return;
                  e.stopPropagation();
                  act({ type: 'move', tokenIndex: index });
                }}
                aria-label={`${state.colors[pid]} token ${index + 1}${pos === -1 ? ', in the yard' : pos === finishedPos ? ', home' : ''}${lit ? ', can move' : ''}`}
                className={cn('vt-pawn', lit && 'vt-pawn-lit vt-pawn-bob')}
                data-moving={moving === key || undefined}
                style={{
                  width: `${full}cqw`,
                  height: `${full * 1.3}cqw`,
                  transform: `translate(${stop.x}cqw, ${stop.y}cqw) scale(${stop.scale})`,
                  zIndex: moving === key ? 60 : lit ? 50 : 10 + Math.round(at.y / 4),
                }}
              >
                <Pawn look={palette[state.colors[pid]!]} lit={lit} />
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
