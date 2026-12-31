import React, { useEffect, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { chooseMemoryCard, createMemoryGame, flipMemoryCard, noticeCard, turnBack, type MemoryState, type MemoryTheme } from '@vinodam/game-memory-match';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../../components/BoardThemePills';
import { GameScreen, type MatchResult } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { MEM_THEME_IDS, MEM_THEME_OPTIONS, MEM_THEMES, type MemThemeId } from '../classicBoardThemes';
import { DuelTable, gridKeyDown, PlayerPlate } from '../DuelTable';
import { useWide } from './useWide';
import { BotLevelOption, botLevelLabel, browserRng, versusResult, type BotDifficulty } from './shared';

const SETS: ReadonlyArray<{ id: MemoryTheme; label: string }> = [
  { id: 'festive', label: 'Festive' }, { id: 'fruits', label: 'Garden' }, { id: 'animals', label: 'Animals' }, { id: 'symbols', label: 'Symbols' },
];
const SIZES = [{ id: 6, label: '12 cards' }, { id: 8, label: '16' }, { id: 12, label: '24' }, { id: 18, label: '36' }] as const;
type Pairs = (typeof SIZES)[number]['id'];
/** Columns when the screen is tall, and when it is wide */
const COLS: Record<Pairs, [tall: number, wide: number]> = { 6: [3, 4], 8: [4, 4], 12: [4, 6], 18: [6, 6] };
const MODES = [{ id: 'solo', label: 'On your own' }, { id: 'bot', label: 'Against a bot' }, { id: 'local', label: 'Two players' }] as const;
type Mode = (typeof MODES)[number]['id'];
const PLAYERS: Record<Mode, string[]> = { solo: ['You'], bot: ['You', 'Bot'], local: ['Player 1', 'Player 2'] };
const TONES = ['#4F46E5', '#C2410C'];
const PEEK_MS = 3500;

export const SoloMemoryMatch: React.FC = () => {
  const stage = useStage();
  const [skinId, setSkinId] = useBoardTheme<MemThemeId>('vt_memory_theme_v1', MEM_THEME_IDS, 'classic');
  const pal = MEM_THEMES[skinId];
  const wide = useWide();
  const [mode, setMode] = useState<Mode>('solo');
  const [level, setLevel] = useState<BotDifficulty>('medium');
  const [theme, setTheme] = useState<MemoryTheme>('festive');
  const [size, setSize] = useState<Pairs>(8);
  const [peek, setPeek] = useState<'off' | 'on'>('off');
  const [peeking, setPeeking] = useState(false);
  const [state, setState] = useState<MemoryState>(() => createMemoryGame(8, 'festive', PLAYERS.solo, browserRng));
  // A card keeps its picture until it has finished turning over
  const [turning, setTurning] = useState<number[]>([]);
  useEffect(() => {
    if (state.open.length === 2) setTurning(state.open);
    else if (turning.length > 0) {
      const t = setTimeout(() => setTurning([]), 340);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [state.open, turning.length]);
  const knownRef = useRef<Set<number>>(new Set());
  const botTurn = mode === 'bot' && state.turn === 'Bot' && !state.over;

  const reset = ({ m = mode, th = theme, n = size, p = peek } = {}) => {
    setMode(m);
    setTheme(th);
    setSize(n);
    setPeek(p);
    setPeeking(p === 'on');
    knownRef.current = new Set();
    setState(createMemoryGame(n, th, PLAYERS[m], browserRng));
  };

  const flip = (from: MemoryState, id: number) => {
    const next = flipMemoryCard(from, id);
    if (next === from) return;
    knownRef.current = noticeCard(knownRef.current, id, level, browserRng);
    const paired = next.cards[id]!.matched;
    audioManager.playSfx(paired ? 'card-pair' : 'card-flip', paired ? 1 + Math.min(next.run - 1, 6) * 0.08 : 1);
    setState(next);
  };
  const flipRef = useRef(flip);
  flipRef.current = flip;

  useEffect(() => {
    if (!stage.active || !peeking) return undefined;
    const t = setTimeout(() => {
      audioManager.playSfx('card-deal');
      setPeeking(false);
    }, PEEK_MS);
    return () => clearTimeout(t);
  }, [stage.active, peeking]);

  useEffect(() => {
    if (!stage.active || peeking || state.over) return undefined;
    if (state.open.length === 2) {
      // A rival's miss stays up longer: you are reading it, not remembering what you just did
      const t = setTimeout(() => setState(turnBack), botTurn || mode === 'local' ? 1300 : 950);
      return () => clearTimeout(t);
    }
    if (!botTurn) return undefined;
    const t = setTimeout(() => flipRef.current(state, chooseMemoryCard(state, knownRef.current, browserRng)), state.open.length ? 700 : 850);
    return () => clearTimeout(t);
  }, [stage.active, peeking, state, botTurn, mode]);

  const tap = (id: number) => {
    if (!stage.active || peeking || botTurn) return;
    if (state.open.length < 2) return flip(state, id);
    // Quick players can go on without waiting for the odd pair to turn back
    const next = turnBack(state);
    if (mode === 'bot') setState(next);
    else if (mode === 'solo') flip(next, id);
  };

  const total = state.cards.length / 2;
  const found = Object.values(state.pairs).reduce((a, b) => a + b, 0);
  const cols = COLS[size][wide ? 1 : 0];
  const rows = state.cards.length / cols;
  const [a, b] = state.players;

  let result: MatchResult | null = null;
  if (state.over && b) {
    const lead = state.pairs[a!]! - state.pairs[b]!;
    result = versusResult(lead === 0 ? null : lead > 0 ? a! : b, mode === 'bot', {
      subtitle: `${state.pairs[a!]} pairs to ${state.pairs[b]}.`, stats: [{ label: 'Turns', value: state.moves }],
    });
  } else if (state.over) {
    const spare = state.moves - total;
    result = {
      kind: 'done',
      headline: 'All pairs found!',
      subtitle: spare === 0 ? 'Not one wrong turn.' : state.moves <= total * 1.6 ? 'That is a very sharp memory.' : 'Can you do it in fewer turns?',
      score: { value: state.moves, label: `${state.moves} turns`, better: 'low' },
      stats: [{ label: 'Turns', value: state.moves }, { label: 'Fewest possible', value: total }],
    };
  }

  const board = (
    <div
      className="mx-auto grid w-full gap-2 sm:gap-3"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: b && wide ? '100%' : `min(100%, calc((var(--vt-board) - ${b ? 120 : 0}px) * ${cols / rows}))` }}
      onKeyDown={gridKeyDown(cols)}
      role="group"
      aria-label="Cards"
    >
      {state.cards.map((c) => {
        const open = peeking || c.matched || state.open.includes(c.id);
        const odd = state.open.length === 2 && state.open.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            data-cell={c.id}
            onClick={() => tap(c.id)}
            aria-label={`Card ${c.id + 1}: ${open ? `${c.symbol}${c.matched ? ', found' : ''}` : 'face down'}`}
            className={cn('vt-flip aspect-square rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white', open && 'vt-flip-open', odd && 'vt-memory-odd')}
          >
            <span className="vt-flip-inner vt-cq">
              <span
                className="vt-flip-face vt-slab-card border-2"
                style={{ backgroundColor: pal.backBg, borderColor: pal.backFg, color: pal.backFg, backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.13) 0 6px, transparent 6px 14px)' }}
              >
                <span className="h-[38%] w-[38%] rotate-45 rounded-md border-[3px] border-current opacity-80" />
              </span>
              {/* Hidden symbols stay out of the page, so nothing can give them away early */}
              <span
                className="vt-flip-face vt-flip-front vt-slab-card border-2 text-[56cqw] leading-none"
                style={{ backgroundColor: c.matched ? pal.matchBg : pal.openBg, borderColor: c.matched ? pal.matchBorder : pal.openBorder, color: skinId === 'midnight' ? '#fff' : '#1E1B4B' }}
              >
                {open || turning.includes(c.id) ? <span className={cn(c.matched && 'vt-tile-pop')}>{c.symbol}</span> : ''}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
  const plate = (id: string, place: 'top' | 'me') => (
    <PlayerPlate
      place={place}
      name={id}
      tone={TONES[state.players.indexOf(id)]!}
      live={!state.over && state.turn === id}
      thinking={botTurn && id === 'Bot'}
      detail={state.turn === id && state.run > 0 && !state.over ? 'Found a pair, goes again' : state.pairs[id] === 1 ? '1 pair' : `${state.pairs[id]} pairs`}
      side={<span className="vt-heading text-3xl font-extrabold tabular-nums">{state.pairs[id]}</span>}
    />
  );
  const skins = <BoardThemePills options={MEM_THEME_OPTIONS} value={skinId} onChange={setSkinId} compact label="Memory Match card style" />;

  return (
    <GameScreen
      variant={mode === 'solo' ? `${size * 2} cards${peek === 'on' ? ', with a peek' : ''}` : `${size * 2} cards, ${mode === 'bot' ? botLevelLabel(level) : 'two players'}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !botTurn}
      status={
        state.over ? 'All matched!'
        : peeking ? 'Take a good look'
        : mode === 'local' ? state.turn
        : botTurn ? 'Bot is choosing'
        : state.run > 1 ? `${state.run} in a row!`
        : mode === 'bot' ? 'Your turn' : `${found} of ${total} pairs`
      }
      setup={
        <>
          <StageOption label="Play" options={MODES} value={mode} onChange={(m) => reset({ m })} />
          {mode === 'bot' && <BotLevelOption value={level} onChange={setLevel} />}
          <StageOption label="Table" options={SIZES} value={size} onChange={(n) => reset({ n })} />
          <StageMore>
            <StageOption label="Card set" options={SETS} value={theme} onChange={(th) => reset({ th })} />
            <StageOption label="Start with a look at every card" options={[{ id: 'off', label: 'No' }, { id: 'on', label: 'Yes' }]} value={peek} onChange={(p) => reset({ p })} />
          </StageMore>
        </>
      }
      revealDelayMs={900}
      result={result}
      onRestart={() => reset()}
    >
      {mode === 'solo' ? <>{skins}{board}</> : <DuelTable skins={skins} top={plate(b!, 'top')} me={plate(a!, 'me')} board={board} />}
    </GameScreen>
  );
};
