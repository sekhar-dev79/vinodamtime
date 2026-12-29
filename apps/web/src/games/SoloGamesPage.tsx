import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bot, Lock, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { GAME_CATALOG, GAME_CATEGORIES_META, TICKET_THEMES } from '@vinodam/config';
import { fisherYatesShuffle, generateNumberSequence, type RandomSource } from '@vinodam/fairness';
import { battle2048Module, type Battle2048Action, type Battle2048State } from '@vinodam/game-battle-2048';
import {
  carromModule,
  type CarromAction,
  type CarromGameStyle,
  type CarromState,
} from '@vinodam/game-carrom';
import { checkersModule, type CheckersAction, type CheckersState } from '@vinodam/game-checkers';
import { chessModule, type ChessAction, type ChessState } from '@vinodam/game-chess';
import { createColorRushPrompt, COLOR_OPTIONS } from '@vinodam/game-color-rush';
import { connectFourModule, type ConnectFourState } from '@vinodam/game-connect-four';
import {
  createDefaultJaldiFiveConfig,
  evaluatePattern,
  generateTambolaTicket,
} from '@vinodam/game-jaldi-five';
import {
  getLudoGeometry,
  ludoModule,
  type LudoAction,
  type LudoMode,
  type LudoState,
} from '@vinodam/game-ludo';
import { mazeRaceModule, type MazeRaceAction, type MazeRaceState } from '@vinodam/game-maze-race';
import { createMemoryDeck, type MemoryCard, type MemoryTheme } from '@vinodam/game-memory-match';
import { createNumberRushBoard, getNextExpectedNumber } from '@vinodam/game-number-rush';
import { quizBattleModule, type QuizBattleAction, type QuizBattleState, type QuizCategory } from '@vinodam/game-quiz-battle';
import { computeAverageReactionMs, sampleReactionDelayMs, type ReactionRoundResult } from '@vinodam/game-reaction-battle';
import { snakeLadderModule, type SnakeLadderAction, type SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import { ticTacToeModule, type TicTacToeState } from '@vinodam/game-tic-tac-toe';
import { wordHuntModule, type WordHuntAction, type WordHuntLanguage, type WordHuntState } from '@vinodam/game-word-hunt';
import type { JaldiTicketDto } from '@vinodam/shared-types';
import { appendLocalGameHistory } from '@vinodam/storage';
import { Badge, Button, Card, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { FullscreenGameButton } from '../components/FullscreenGameButton';
import { GameArtwork } from '../components/GameArtwork';
import { GameResultsCard } from '../components/GameResultsCard';
import { TambolaBoard } from '../components/TambolaBoard';
import { NumberBall } from '../components/NumberBall';
import { TambolaTicketView } from '../components/TambolaTicketView';
import { useAppStore } from '../state/useAppStore';
import {
  C4_THEME_IDS,
  C4_THEME_OPTIONS,
  C4_THEMES,
  TTT_THEME_IDS,
  TTT_THEME_OPTIONS,
  TTT_THEMES,
  type C4ThemeId,
  type TttThemeId,
} from './classicBoardThemes';
import { Battle2048GameView } from './Battle2048GameView';
import { BrainvitaGameView } from './BrainvitaGameView';
import { CarromGameView } from './CarromGameView';
import { CheckersGameView } from './CheckersGameView';
import { ChessGameView } from './ChessGameView';
import { LudoGameView } from './LudoGameView';
import { MazeRaceGameView } from './MazeRaceGameView';
import { MinesweeperGameView } from './MinesweeperGameView';
import { QuizBattleGameView } from './QuizBattleGameView';
import { SlidingPuzzleGameView } from './SlidingPuzzleGameView';
import { SnakeLadderGameView } from './SnakeLadderGameView';
import { SudokuGameView } from './SudokuGameView';
import { WordHuntGameView } from './WordHuntGameView';

// Local browser CSPRNG implementing RandomSource via crypto.getRandomValues (rejection-sampled, unbiased)
const browserRng: RandomSource = {
  int(min: number, maxExclusive: number): number {
    const span = maxExclusive - min;
    const limit = Math.floor(0x100000000 / span) * span;
    const buf = new Uint32Array(1);
    while (true) {
      globalThis.crypto.getRandomValues(buf);
      const val = buf[0]!;
      if (val < limit) return min + (val % span);
    }
  },
};

export const SoloGamesPage: React.FC = () => {
  const { gameId } = useParams();
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [catFilter, setCatFilter] = useState<'all' | 'puzzle' | 'strategy' | 'traditional' | 'brain' | 'quick'>('all');
  const playable = GAME_CATALOG.filter((g) => g.status === 'available' && g.offlineCapable);

  if (!gameId) {
    const sections = GAME_CATEGORIES_META.filter((c) => c.id !== 'all' && (catFilter === 'all' || catFilter === c.id))
      .map((cat) => ({
        ...cat,
        items: playable.filter((g) =>
          cat.id === 'traditional' ? g.category === 'traditional' || g.category === 'party' : g.category === cat.id,
        ),
      }))
      .filter((s) => s.items.length > 0);

    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="vt-heading text-3xl font-extrabold">Solo, Puzzle &amp; Offline Games</h1>
          <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
            All {playable.length} games run right on your device — play vs smart AI, pass &amp; play, or solve puzzles offline!
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GAME_CATEGORIES_META.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={catFilter === cat.id ? 'primary' : 'outline'}
              onClick={() => setCatFilter(cat.id)}
            >
              {cat.label}
            </Button>
          ))}
        </div>

        {sections.map((sec) => (
          <section key={sec.id} className="space-y-3">
            <div>
              <h2 className="vt-heading text-xl font-extrabold">{sec.label}</h2>
              <p className="text-xs text-[var(--vt-fg-muted)]">{sec.subtitle}</p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {sec.items.map((g) => (
                <Card key={g.id} className="overflow-hidden flex flex-col">
                  <div className="p-2.5 pb-0"><GameArtwork gameId={g.id} className="h-24" /></div>
                  <div className="p-3.5 flex flex-col flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-extrabold leading-tight">{g.name}</h3>
                      <Badge tone="neutral" className="text-[10px]">{g.approxDurationMinutes.replace(' min', 'm')}</Badge>
                    </div>
                    {g.teluguName && <p className="text-[11px] text-[var(--vt-fg-muted)]">{g.teluguName}</p>}
                    <p className="mt-1.5 flex-1 text-xs text-[var(--vt-fg-muted)] line-clamp-2">{g.shortDescription}</p>
                    <Link to={`/solo/${g.id}`} className="mt-3">
                      <Button className="w-full" size="sm">Play Now</Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'mx-auto w-full',
        gameFullscreen
          ? 'min-h-[100dvh] max-w-2xl px-1.5 sm:px-3 pt-12 pb-3 flex flex-col justify-center'
          : 'max-w-4xl px-3 sm:px-4 py-4 sm:py-6 space-y-4',
      )}
    >
      {gameFullscreen ? (
        <FullscreenGameButton />
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Link to="/solo" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]">
            <ArrowLeft className="h-4 w-4" /> All Solo Games
          </Link>
          <FullscreenGameButton />
        </div>
      )}
      {gameId === 'jaldi-five' && <SoloJaldiFive />}
      {gameId === 'tic-tac-toe' && <SoloTicTacToe />}
      {gameId === 'connect-four' && <SoloConnectFour />}
      {gameId === 'memory-match' && <SoloMemoryMatch />}
      {gameId === 'number-rush' && <SoloNumberRush />}
      {gameId === 'color-rush' && <SoloColorRush />}
      {gameId === 'reaction-battle' && <SoloReactionBattle />}
      {gameId === 'ludo' && <SoloLudo />}
      {gameId === 'snake-and-ladder' && <SoloSnakeLadder />}
      {gameId === 'carrom' && <SoloCarrom />}
      {gameId === 'word-hunt' && <SoloWordHunt />}
      {gameId === 'quiz-battle' && <SoloQuizBattle />}
      {gameId === 'maze-race' && <SoloMazeRace />}
      {gameId === 'battle-2048' && <SoloBattle2048 />}
      {gameId === 'chess' && <SoloChess />}
      {gameId === 'checkers' && <SoloCheckers />}
      {gameId === 'sudoku' && (
        <Card className={gameFullscreen ? 'p-1.5 sm:p-3 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 space-y-3'}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold text-center">Sudoku</h1>}
          <SudokuGameView rng={browserRng} />
        </Card>
      )}
      {gameId === 'brainvita' && (
        <Card className={gameFullscreen ? 'p-1.5 sm:p-3 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 space-y-3'}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold text-center">Brainvita (Peg Solitaire)</h1>}
          <BrainvitaGameView />
        </Card>
      )}
      {gameId === 'minesweeper' && (
        <Card className={gameFullscreen ? 'p-1.5 sm:p-3 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 space-y-3'}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold text-center">Minesweeper</h1>}
          <MinesweeperGameView rng={browserRng} />
        </Card>
      )}
      {gameId === 'sliding-puzzle' && (
        <Card className={gameFullscreen ? 'p-1.5 sm:p-3 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 space-y-3'}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold text-center">15-Puzzle</h1>}
          <SlidingPuzzleGameView rng={browserRng} />
        </Card>
      )}
    </div>
  );
};

/* --- 1. Jaldi Five Solo Practice (Offline) --- */
const SoloJaldiFive: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const prefs = useAppStore((s) => s.preferences);
  const makeRound = () => {
    const grid = generateTambolaTicket(browserRng);
    const ticket: JaldiTicketDto = {
      ticketId: `solo-${Date.now().toString(36)}`,
      gameId: 'solo-practice',
      playerId: 'solo',
      ticketIndex: 0,
      grid,
      marks: [],
      issuedAt: new Date().toISOString(),
    };
    return { ticket, seq: generateNumberSequence(90, browserRng) };
  };

  const [round, setRound] = useState(makeRound);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [auto, setAuto] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const cfg = useMemo(() => createDefaultJaldiFiveConfig(), []);
  const calledSet = useMemo(() => new Set(drawn), [drawn]);

  useEffect(() => {
    if (!auto || drawn.length >= 90) return;
    const t = setInterval(() => {
      setDrawn((prev) => {
        if (prev.length >= 90) return prev;
        const nextNum = round.seq[prev.length]!;
        audioManager.announceNumber(nextNum, prefs.locale);
        return [...prev, nextNum];
      });
    }, 3500);
    return () => clearInterval(t);
  }, [auto, drawn.length, round.seq, prefs.locale]);

  const drawNext = () => {
    if (drawn.length >= 90) return;
    audioManager.unlock();
    const n = round.seq[drawn.length]!;
    audioManager.announceNumber(n, prefs.locale);
    setDrawn((d) => [...d, n]);
  };

  const toggleMark = (_tid: string, num: number, marked: boolean) => {
    if (marked && !calledSet.has(num)) {
      audioManager.playSfx('error');
      return;
    }
    audioManager.playSfx('mark');
    setRound((r) => {
      const set = new Set(r.ticket.marks);
      if (marked) set.add(num);
      else set.delete(num);
      return { ...r, ticket: { ...r.ticket, marks: Array.from(set).sort((a, b) => a - b) } };
    });
  };

  const fullHouseDone = round.ticket.grid.flat().filter((n): n is number => n !== null).every((n) => calledSet.has(n));
  if (fullHouseDone) {
    return (
      <GameResultsCard
        gameName="Jaldi Five"
        headline="Full House!"
        subtitle="Every number on your ticket has been called!"
        stats={[
          { label: 'Numbers Drawn', value: `${drawn.length}/90` },
          { label: 'Ticket Numbers', value: '15/15' },
        ]}
        onPlayAgain={() => { setAuto(false); setDrawn([]); setRound(makeRound()); }}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-2 sm:p-4 space-y-3 border-0 shadow-none bg-transparent' : 'p-5 space-y-4'}>
      {!gameFullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge tone="neutral">Offline Practice Mode</Badge>
            <h1 className="font-display text-2xl font-extrabold mt-1">Jaldi Five Practice</h1>
          </div>
          <div className="flex gap-2">
              <select
                aria-label="Ticket Theme"
                value={prefs.ticketTheme}
                onChange={(e) => useAppStore.getState().setPreferences({ ticketTheme: e.target.value as typeof prefs.ticketTheme })}
                className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)] px-2 py-1 text-xs font-bold"
              >
                {TICKET_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            <Button size="sm" variant="outline" onClick={() => setShowBoard((v) => !v)}>{showBoard ? 'Hide' : 'Show'} 1–90</Button>
            <Button size="sm" variant="secondary" onClick={() => { setAuto(false); setDrawn([]); setRound(makeRound()); }}>
              <RotateCcw className="h-4 w-4" /> New Ticket
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <NumberBall value={drawn.length > 0 ? drawn[drawn.length - 1]! : null} size="lg" pulse />
          <div className="flex flex-wrap gap-2">
            <Button onClick={drawNext} disabled={drawn.length >= 90}><SkipForward className="h-4 w-4" /> Draw Next</Button>
            <Button variant={auto ? 'danger' : 'accent'} onClick={() => setAuto((v) => !v)}>
              {auto ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {auto ? 'Pause' : 'Auto'}
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--vt-fg-muted)]">{drawn.length}/90</span>
          {gameFullscreen && (
            <Button size="sm" variant="outline" onClick={() => setShowBoard((v) => !v)}>{showBoard ? 'Hide' : '1–90'}</Button>
          )}
        </div>
      </div>

      <TambolaTicketView
        ticket={round.ticket}
        theme={prefs.ticketTheme}
        calledNumbers={calledSet}
        largeText={prefs.largeText}
        onToggleMark={toggleMark}
      />

      <div className="flex flex-wrap gap-2">
        {cfg.patterns.filter((p) => p.enabled).map((p) => {
          const ev = evaluatePattern(round.ticket.grid, p, calledSet);
          return (
            <Badge key={p.id} tone={ev.satisfied ? 'success' : 'neutral'}>
              {p.label}: {ev.matchedCount}/{ev.targetCount} {ev.satisfied ? '✓' : ''}
            </Badge>
          );
        })}
      </div>

      {showBoard && <TambolaBoard drawnNumbers={drawn} currentNumber={drawn[drawn.length - 1] ?? null} compact />}
    </Card>
  );
};

type BotDifficulty = 'easy' | 'medium' | 'hard' | 'difficult';

const BOT_LEVELS: ReadonlyArray<{ id: BotDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'difficult', label: 'Difficult' },
];

const BotDifficultyPicker: React.FC<{
  value: BotDifficulty;
  onChange: (level: BotDifficulty) => void;
  locked?: boolean;
}> = ({ value, onChange, locked = false }) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  if (gameFullscreen) return null;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-1',
        locked && 'opacity-70',
      )}
      role="group"
      aria-label="Bot difficulty"
      title={locked ? 'Difficulty locked during active game — press Restart to change' : undefined}
    >
      <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-bold text-[var(--vt-fg-muted)]">
        {locked ? <Lock className="h-3 w-3" /> : <Bot className="h-3.5 w-3.5" />} Level:
      </span>
      {BOT_LEVELS.map((lv) => (
        <button
          key={lv.id}
          type="button"
          disabled={locked}
          aria-pressed={value === lv.id}
          onClick={() => onChange(lv.id)}
          className={cn(
            'rounded-lg px-2 py-1 text-[11px] font-bold transition-all disabled:cursor-not-allowed',
            value === lv.id
              ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] shadow-sm'
              : 'text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)] hover:text-[var(--vt-fg)]',
          )}
        >
          {lv.label}
        </button>
      ))}
    </div>
  );
};

const MatchLockHint: React.FC<{ locked: boolean }> = ({ locked }) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  if (gameFullscreen || !locked) return null;
  return (
    <p className="text-[10px] font-semibold text-[var(--vt-fg-muted)] inline-flex items-center gap-1">
      <Lock className="h-3 w-3" /> Options locked mid-match — press Restart to change.
    </p>
  );
};

const MEM_THEMES = {
  classic: { label: 'Classic', swatch: '#4F46E5', isDark: false, backBg: '#4F46E5', backFg: '#FFFFFF', openBg: '#FFFFFF', openBorder: '#4F46E5', matchBg: '#DCFCE7', matchBorder: '#16A34A' },
  midnight: { label: 'Midnight', swatch: '#0F172A', isDark: true, backBg: '#1E293B', backFg: '#38BDF8', openBg: '#0F172A', openBorder: '#38BDF8', matchBg: '#065F46', matchBorder: '#34D399' },
  wood: { label: 'Wood', swatch: '#854D27', isDark: false, backBg: '#7C4422', backFg: '#FDE68A', openBg: '#FFFBEB', openBorder: '#B45309', matchBg: '#FEF3C7', matchBorder: '#D97706' },
  sakura: { label: 'Sakura', swatch: '#EC4899', isDark: false, backBg: '#DB2777', backFg: '#FFF1F2', openBg: '#FFF1F2', openBorder: '#EC4899', matchBg: '#DCFCE7', matchBorder: '#10B981' },
  ocean: { label: 'Ocean', swatch: '#0284C7', isDark: false, backBg: '#0369A1', backFg: '#E0F2FE', openBg: '#F0F9FF', openBorder: '#0284C7', matchBg: '#CCFBF1', matchBorder: '#0D9488' },
} as const;
type MemThemeId = keyof typeof MEM_THEMES;
const MEM_THEME_IDS = Object.keys(MEM_THEMES) as MemThemeId[];
const MEM_THEME_OPTIONS = MEM_THEME_IDS.map((id) => ({ id, label: MEM_THEMES[id].label, swatch: MEM_THEMES[id].swatch, isDark: MEM_THEMES[id].isDark }));

const NR_THEMES = {
  classic: { label: 'Paper', swatch: '#FFFFFF', isDark: false, cellBg: '#FFFFFF', cellBorder: '#CBD5E1', cellFg: '#0F172A', doneBg: '#DCFCE7', doneBorder: '#16A34A', doneFg: '#166534' },
  midnight: { label: 'Neon', swatch: '#0F172A', isDark: true, cellBg: '#0F172A', cellBorder: '#38BDF8', cellFg: '#E0F2FE', doneBg: '#064E3B', doneBorder: '#34D399', doneFg: '#6EE7B7' },
  emerald: { label: 'Emerald', swatch: '#166534', isDark: false, cellBg: '#F0FDF4', cellBorder: '#16A34A', cellFg: '#052E16', doneBg: '#FEF08A', doneBorder: '#CA8A04', doneFg: '#422006' },
  amber: { label: 'Warm', swatch: '#D97706', isDark: false, cellBg: '#FFFBEB', cellBorder: '#D97706', cellFg: '#451A03', doneBg: '#BBF7D0', doneBorder: '#15803D', doneFg: '#052E16' },
  sky: { label: 'Sky', swatch: '#0284C7', isDark: false, cellBg: '#F0F9FF', cellBorder: '#0284C7', cellFg: '#082F49', doneBg: '#C4B5FD', doneBorder: '#7C3AED', doneFg: '#2E1065' },
} as const;
type NrThemeId = keyof typeof NR_THEMES;
const NR_THEME_IDS = Object.keys(NR_THEMES) as NrThemeId[];
const NR_THEME_OPTIONS = NR_THEME_IDS.map((id) => ({ id, label: NR_THEMES[id].label, swatch: NR_THEMES[id].swatch, isDark: NR_THEMES[id].isDark }));

/* --- 2. Tic-Tac-Toe (Solo vs Bot or Same-Device) --- */
const SoloTicTacToe: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [tttThemeId, setTttThemeId] = useBoardTheme<TttThemeId>('vt_ttt_theme_v1', TTT_THEME_IDS, 'classic');
  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [boardSize, setBoardSize] = useState<3 | 4 | 5>(3);
  const [state, setState] = useState<TicTacToeState>(
    () => ticTacToeModule.createInitialState({ boardSize: 3, winLength: 3, rounds: 1, turnTimerSeconds: 0 }, { playerIds: ['You', 'Bot'], rng: browserRng, nowIso: new Date().toISOString() }).state,
  );
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && !state.isDraw && state.currentTurnPlayerId === 'Bot';
  const isLocked = state.moves > 0 && !state.winnerPlayerId && !state.isDraw;
  const pal = TTT_THEMES[tttThemeId];

  const reset = (sz: 3 | 4 | 5 = boardSize, m: 'bot' | 'local' = mode) => {
    const cfg = { boardSize: sz, winLength: sz === 3 ? 3 : sz === 4 ? 3 : 4, rounds: 1, turnTimerSeconds: 0 };
    const init = ticTacToeModule.createInitialState(cfg, { playerIds: [m === 'bot' ? 'You' : 'Player 1', m === 'bot' ? 'Bot' : 'Player 2'], rng: browserRng, nowIso: new Date().toISOString() }).state;
    setState(init);
  };

  // Async Bot turn so user sees their move clearly before Bot replies!
  useEffect(() => {
    if (!isBotTurn) return undefined;
    const t = setTimeout(() => {
      const cfg = { boardSize, winLength: state.winLength, rounds: 1, turnTimerSeconds: 0 };
      const botAct = ticTacToeModule.getBotAction?.(state, 'Bot', difficulty, cfg, browserRng);
      if (!botAct) return;
      const next = ticTacToeModule.applyAction(state, 'Bot', botAct, cfg);
      audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'wrong') : 'mark');
      if (next.completed) {
        void appendLocalGameHistory({
          id: `ttt_${Date.now()}`, gameId: 'tic-tac-toe', gameName: 'Tic-Tac-Toe', mode: 'solo',
          outcome: next.isDraw ? 'Draw' : `${next.winnerPlayerIds[0]} won`, durationMs: 0, playedAt: new Date().toISOString(),
        });
      }
      setState(next.state);
    }, 440);
    return () => clearTimeout(t);
  }, [isBotTurn, state, boardSize, difficulty]);

  const handleMove = (idx: number) => {
    if (isBotTurn) return;
    const cfg = { boardSize, winLength: state.winLength, rounds: 1, turnTimerSeconds: 0 };
    const check = ticTacToeModule.validateAction(state, state.currentTurnPlayerId, { cellIndex: idx }, cfg);
    if (!check.valid) return;
    const next = ticTacToeModule.applyAction(state, state.currentTurnPlayerId, { cellIndex: idx }, cfg);
    audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'winner') : 'mark');
    if (next.completed) {
      void appendLocalGameHistory({
        id: `ttt_${Date.now()}`, gameId: 'tic-tac-toe', gameName: 'Tic-Tac-Toe', mode: mode === 'bot' ? 'solo' : 'same_device',
        outcome: next.isDraw ? 'Draw' : `${next.winnerPlayerIds[0]} won`, durationMs: 0, playedAt: new Date().toISOString(),
      });
    }
    setState(next.state);
  };

  if (state.winnerPlayerId || state.isDraw) {
    return (
      <GameResultsCard
        gameName="Tic-Tac-Toe"
        headline={state.isDraw ? "It's a Draw!" : `${state.winnerPlayerId} Wins!`}
        subtitle={state.isDraw ? 'Well matched!' : `${state.boardSize}×${state.boardSize} board victory`}
        isDraw={state.isDraw}
        stats={[
          { label: 'Board', value: `${state.boardSize}×${state.boardSize}` },
          { label: 'Moves', value: state.moves },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-3 border-0 shadow-none bg-transparent' : 'p-5 flex flex-col items-center gap-3.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Tic-Tac-Toe</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => { setMode('bot'); reset(boardSize, 'bot'); }}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => { setMode('local'); reset(boardSize, 'local'); }}>Pass &amp; Play</Button>
            <select disabled={isLocked} value={boardSize} onChange={(e) => { const sz = Number(e.target.value) as 3 | 4 | 5; setBoardSize(sz); reset(sz, mode); }} className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 text-xs font-semibold disabled:opacity-50">
              <option value={3}>3×3</option><option value={4}>4×4 (3 in row)</option><option value={5}>5×5 (4 in row)</option>
            </select>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => { setDifficulty(lv); reset(boardSize, 'bot'); }} />}
          <MatchLockHint locked={isLocked} />
          <BoardThemePills options={TTT_THEME_OPTIONS} value={tttThemeId} onChange={setTttThemeId} compact label="Tic-Tac-Toe board style" />
        </>
      )}
      <Badge tone={state.winnerPlayerId ? 'success' : state.isDraw ? 'warning' : 'primary'}>
        {state.winnerPlayerId
          ? `${state.winnerPlayerId} Won!`
          : state.isDraw
            ? 'Draw!'
            : isBotTurn
              ? 'Bot is thinking...'
              : `Turn: ${state.currentTurnPlayerId} (${state.symbols[state.currentTurnPlayerId]})`}
      </Badge>
      <div className="grid gap-2 w-full max-w-[340px]" style={{ gridTemplateColumns: `repeat(${state.boardSize}, minmax(0, 1fr))` }}>
        {state.board.map((cell, i) => {
          const isWin = state.winningLine?.includes(i);
          const sym = cell ? state.symbols[cell] : '';
          return (
            <button
              key={i}
              type="button"
              disabled={Boolean(cell || state.winnerPlayerId || state.isDraw || isBotTurn)}
              onClick={() => handleMove(i)}
              style={{
                backgroundColor: isWin ? pal.winBg : pal.cellBg,
                borderColor: isWin ? pal.winBorder : pal.cellBorder,
                color: isWin ? pal.winText : sym === 'X' ? pal.xColor : pal.oColor,
              }}
              className={cn(
                'aspect-square flex items-center justify-center rounded-2xl border-2 text-3xl sm:text-4xl font-extrabold transition-all',
                cell && 'vt-tile-pop',
              )}
            >
              {sym}
            </button>
          );
        })}
      </div>
      <Button variant="outline" size="sm" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> New Game</Button>
    </Card>
  );
};

/* --- 3. Connect Four --- */
const SoloConnectFour: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [c4ThemeId, setC4ThemeId] = useBoardTheme<C4ThemeId>('vt_c4_theme_v1', C4_THEME_IDS, 'classic');
  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('hard');
  const [state, setState] = useState<ConnectFourState>(() =>
    connectFourModule.createInitialState({ rows: 6, cols: 7, connectLength: 4 }, { playerIds: ['You', 'Bot'], rng: browserRng, nowIso: new Date().toISOString() }).state,
  );
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && !state.isDraw && state.currentTurnPlayerId === 'Bot';
  const isLocked = state.grid.some((row) => row.some((c) => c !== null)) && !state.winnerPlayerId && !state.isDraw;
  const pal = C4_THEMES[c4ThemeId];

  const reset = (m: 'bot' | 'local' = mode) => {
    setState(connectFourModule.createInitialState({ rows: 6, cols: 7, connectLength: 4 }, { playerIds: [m === 'bot' ? 'You' : 'Player 1', m === 'bot' ? 'Bot' : 'Player 2'], rng: browserRng, nowIso: new Date().toISOString() }).state);
  };

  useEffect(() => {
    if (!isBotTurn) return undefined;
    const t = setTimeout(() => {
      const cfg = { rows: 6, cols: 7, connectLength: 4 };
      const botAct = connectFourModule.getBotAction?.(state, 'Bot', difficulty, cfg, browserRng);
      if (!botAct) return;
      const next = connectFourModule.applyAction(state, 'Bot', botAct, cfg);
      audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'wrong') : 'hop');
      setState(next.state);
    }, 480);
    return () => clearTimeout(t);
  }, [isBotTurn, state, difficulty]);

  const drop = (col: number) => {
    if (isBotTurn) return;
    const cfg = { rows: 6, cols: 7, connectLength: 4 };
    if (!connectFourModule.validateAction(state, state.currentTurnPlayerId, { col }, cfg).valid) return;
    const next = connectFourModule.applyAction(state, state.currentTurnPlayerId, { col }, cfg);
    audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'winner') : 'hop');
    setState(next.state);
  };

  if (state.winnerPlayerId || state.isDraw) {
    return (
      <GameResultsCard
        gameName="Connect Four"
        headline={state.isDraw ? "It's a Draw!" : `${state.winnerPlayerId} Wins!`}
        subtitle={state.isDraw ? 'Full board — play again to break the tie!' : 'Four in a row!'}
        isDraw={state.isDraw}
        stats={[{ label: 'Grid', value: `${state.rows}×${state.cols}` }]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-3 border-0 shadow-none bg-transparent' : 'p-5 flex flex-col items-center gap-3.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Connect Four</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => { setMode('bot'); reset('bot'); }}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => { setMode('local'); reset('local'); }}>Pass &amp; Play</Button>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => { setDifficulty(lv); reset('bot'); }} />}
          <MatchLockHint locked={isLocked} />
          <BoardThemePills options={C4_THEME_OPTIONS} value={c4ThemeId} onChange={setC4ThemeId} compact label="Connect Four board style" />
        </>
      )}
      <Badge tone={state.winnerPlayerId ? 'success' : state.isDraw ? 'warning' : 'primary'}>
        {state.winnerPlayerId ? `${state.winnerPlayerId} Won!` : state.isDraw ? 'Draw!' : isBotTurn ? 'Bot is thinking...' : `Turn: ${state.currentTurnPlayerId}`}
      </Badge>
      <div className="rounded-2xl p-2.5 sm:p-3 w-full max-w-[440px] shadow-lg" style={{ backgroundColor: pal.frameBg }}>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, c) => (
            <button key={c} type="button" onClick={() => drop(c)} disabled={Boolean(state.winnerPlayerId || state.isDraw || isBotTurn)} style={{ backgroundColor: pal.btnBg }} className="rounded py-1 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40">▼</button>
          ))}
          {state.grid.flatMap((row, r) =>
            row.map((cell, c) => {
              const isP0 = cell === state.playerOrder[0];
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  aria-label={`Column ${c + 1} Row ${r + 1}`}
                  disabled={isBotTurn}
                  onClick={() => drop(c)}
                  style={{
                    backgroundColor: cell === null ? pal.slotBg : isP0 ? pal.p0Bg : pal.p1Bg,
                    color: cell === null ? 'transparent' : isP0 ? pal.p0Fg : pal.p1Fg,
                  }}
                  className={cn(
                    'aspect-square flex items-center justify-center rounded-full text-xs font-extrabold transition-all',
                    cell !== null && 'vt-tile-pop shadow-inner border-2 border-white/70',
                    state.winningCells?.some(([wr, wc]) => wr === r && wc === c) && 'ring-4 ring-emerald-400',
                  )}
                >
                  {cell === null ? '' : isP0 ? '●' : '▲'}
                </button>
              );
            }),
          )}
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Restart</Button>
    </Card>
  );
};

/* --- 4. Memory Match --- */
const SoloMemoryMatch: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [memThemeId, setMemThemeId] = useBoardTheme<MemThemeId>('vt_memory_theme_v1', MEM_THEME_IDS, 'classic');
  const [theme, setTheme] = useState<MemoryTheme>('festive');
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(8, 'festive', browserRng));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const reset = (th: MemoryTheme = theme) => {
    setCards(createMemoryDeck(8, th, browserRng));
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  const handleFlip = (id: number) => {
    if (locked || flipped.includes(id) || cards[id]?.matched) return;
    const nextFlipped = [...flipped, id];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const a = cards[nextFlipped[0]!]!;
      const b = cards[nextFlipped[1]!]!;
      if (a.pairId === b.pairId) {
        audioManager.playSfx('mark');
        setCards((cs) => cs.map((c) => (c.pairId === a.pairId ? { ...c, matched: true } : c)));
        setFlipped([]);
      } else {
        setLocked(true);
        setTimeout(() => { setFlipped([]); setLocked(false); }, 700);
      }
    }
  };
  const allMatched = cards.every((c) => c.matched);

  if (allMatched) {
    return (
      <GameResultsCard
        gameName="Memory Match"
        headline="All Pairs Matched!"
        subtitle="Sharp memory — well played!"
        stats={[
          { label: 'Moves', value: moves },
          { label: 'Pairs', value: cards.length / 2 },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  const memPal = MEM_THEMES[memThemeId];
  const isLocked = moves > 0 && !allMatched;

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-3 border-0 shadow-none bg-transparent' : 'p-5 flex flex-col items-center gap-3.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="font-display text-2xl font-extrabold">Memory Match</h1>
          <div className="flex flex-wrap justify-center gap-2 items-center">
            <select disabled={isLocked} value={theme} onChange={(e) => { const th = e.target.value as MemoryTheme; setTheme(th); reset(th); }} className="rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2 py-1 text-sm font-semibold disabled:opacity-50">
              <option value="festive">Festive</option><option value="fruits">Fruits</option><option value="animals">Animals</option><option value="symbols">Accessible Symbols</option>
            </select>
          </div>
          <MatchLockHint locked={isLocked} />
          <BoardThemePills options={MEM_THEME_OPTIONS} value={memThemeId} onChange={setMemThemeId} compact label="Memory Match card style" />
        </>
      )}
      <Badge tone={allMatched ? 'success' : 'neutral'}>{allMatched ? `Completed in ${moves} moves!` : `Moves: ${moves}`}</Badge>
      <div className="grid grid-cols-4 gap-2.5 w-full max-w-[380px]">
        {cards.map((c) => {
          const open = c.matched || flipped.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleFlip(c.id)}
              style={{
                backgroundColor: c.matched ? memPal.matchBg : open ? memPal.openBg : memPal.backBg,
                borderColor: c.matched ? memPal.matchBorder : open ? memPal.openBorder : memPal.backBg,
                color: open ? undefined : memPal.backFg,
              }}
              className="aspect-square flex items-center justify-center rounded-2xl border-2 text-3xl transition-all"
              aria-label={open ? c.symbol : 'Hidden card'}
            >
              {open ? c.symbol : '?'}
            </button>
          );
        })}
      </div>
      <Button variant="outline" size="sm" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Shuffle New Deck</Button>
    </Card>
  );
};

/* --- 5. Number Rush --- */
const SoloNumberRush: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [nrThemeId, setNrThemeId] = useBoardTheme<NrThemeId>('vt_nr_theme_v1', NR_THEME_IDS, 'classic');
  const [size, setSize] = useState<3 | 4 | 5>(4);
  const [board, setBoard] = useState(() => createNumberRushBoard(4, 'asc', browserRng));
  const [done, setDone] = useState(0);
  const [penalties, setPenalties] = useState(0);
  const [startMs, setStartMs] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const reset = (sz: 3 | 4 | 5 = size) => {
    setSize(sz);
    setBoard(createNumberRushBoard(sz, 'asc', browserRng));
    setDone(0);
    setPenalties(0);
    setStartMs(null);
    setElapsedMs(0);
  };
  const expected = getNextExpectedNumber(board, done);
  const tap = (n: number) => {
    if (expected === null) return;
    const now = performance.now();
    const s = startMs ?? now;
    if (startMs === null) setStartMs(now);
    if (n === expected) {
      audioManager.playSfx('mark');
      const nextDone = done + 1;
      setDone(nextDone);
      if (nextDone >= board.numbers.length) {
        setElapsedMs(Math.round(now - s));
        audioManager.playSfx('winner');
      }
    } else {
      audioManager.playSfx('error');
      setPenalties((p) => p + 1);
    }
  };

  if (expected === null) {
    return (
      <GameResultsCard
        gameName="Number Rush"
        headline="Board Cleared!"
        subtitle="Lightning-fast tapping!"
        stats={[
          { label: 'Time', value: `${(elapsedMs / 1000).toFixed(2)}s` },
          { label: 'Misses', value: penalties },
          { label: 'Grid', value: `${board.gridSize}×${board.gridSize}` },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  const nrPal = NR_THEMES[nrThemeId];
  const isLocked = startMs !== null && expected !== null;

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-3 border-0 shadow-none bg-transparent' : 'p-5 flex flex-col items-center gap-3.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="font-display text-2xl font-extrabold">Number Rush</h1>
          <div className="flex flex-wrap justify-center gap-2">
            {([3, 4, 5] as const).map((sz) => (
              <Button key={sz} size="sm" variant={size === sz ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(sz)}>{sz}×{sz}</Button>
            ))}
          </div>
          <MatchLockHint locked={isLocked} />
          <BoardThemePills options={NR_THEME_OPTIONS} value={nrThemeId} onChange={setNrThemeId} compact label="Number Rush board style" />
        </>
      )}
      <Badge tone={expected === null ? 'success' : 'accent'}>
        {expected === null ? `Done in ${(elapsedMs / 1000).toFixed(2)}s (${penalties} miss)` : `Find Next: ${expected} · Misses: ${penalties}`}
      </Badge>
      <div className="grid gap-2 w-full max-w-[360px]" style={{ gridTemplateColumns: `repeat(${board.gridSize}, minmax(0, 1fr))` }}>
        {board.numbers.map((n) => {
          const isDone = n < (expected ?? Infinity);
          return (
            <button
              key={n}
              type="button"
              disabled={isDone}
              onClick={() => tap(n)}
              style={{
                backgroundColor: isDone ? nrPal.doneBg : nrPal.cellBg,
                borderColor: isDone ? nrPal.doneBorder : nrPal.cellBorder,
                color: isDone ? nrPal.doneFg : nrPal.cellFg,
              }}
              className={cn(
                'aspect-square flex items-center justify-center rounded-xl border-2 text-xl font-extrabold tabular-nums transition-all',
                isDone && 'opacity-65',
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <Button variant="outline" size="sm" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> New Grid</Button>
    </Card>
  );
};

/* --- 6. Color Rush (Accessible Shape + Color Stroop) --- */
const SoloColorRush: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [prompt, setPrompt] = useState(() => createColorRushPrompt('medium', browserRng));
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const totalRounds = 10;

  const choose = (id: string) => {
    if (round > totalRounds) return;
    if (id === prompt.correctOptionId) {
      audioManager.playSfx('mark');
      setScore((s) => s + 1);
    } else {
      audioManager.playSfx('error');
    }
    setRound((r) => r + 1);
    setPrompt(createColorRushPrompt('medium', browserRng));
  };

  if (round > totalRounds) {
    return (
      <GameResultsCard
        gameName="Color Rush"
        headline={`Score: ${score}/${totalRounds}!`}
        subtitle={score >= 8 ? 'Incredible focus!' : 'Great reflexes — try again!'}
        stats={[
          { label: 'Correct', value: `${score}/${totalRounds}` },
          { label: 'Accuracy', value: `${Math.round((score / totalRounds) * 100)}%` },
        ]}
        onPlayAgain={() => { setScore(0); setRound(1); setPrompt(createColorRushPrompt('medium', browserRng)); }}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-3 sm:p-5 flex flex-col items-center gap-4 text-center border-0 shadow-none bg-transparent' : 'p-6 flex flex-col items-center gap-5 text-center'}>
      {!gameFullscreen && (
        <>
          <h1 className="font-display text-2xl font-extrabold">Color Rush</h1>
          <p className="text-xs text-[var(--vt-fg-muted)]">Match the <strong>ink color & shape</strong>, not the written word!</p>
        </>
      )}
      <Badge tone="neutral">Round {round}/{totalRounds} · Score {score}</Badge>
      <div className="rounded-2xl border-2 border-[var(--vt-border)] bg-[var(--vt-bg)] px-10 py-8">
        <p className="font-display text-4xl sm:text-5xl font-extrabold" style={{ color: prompt.ink.hex }}>
          {prompt.ink.shape} {prompt.word.label}
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 w-full">
        {COLOR_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => choose(opt.id)}
            className="min-h-[52px] rounded-xl border-2 font-bold text-white shadow-sm hover:brightness-110"
            style={{ backgroundColor: opt.hex, borderColor: opt.hex }}
          >
            {opt.shape} {opt.label}
          </button>
        ))}
      </div>
    </Card>
  );
};

/* --- 7. Reaction Battle --- */
const SoloReactionBattle: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'go' | 'result' | 'done'>('idle');
  const [results, setResults] = useState<ReactionRoundResult[]>([]);
  const goTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalRounds = 5;

  const startRound = () => {
    setPhase('waiting');
    const delay = sampleReactionDelayMs(browserRng, 1400, 3800);
    timerRef.current = setTimeout(() => {
      goTimeRef.current = performance.now();
      setPhase('go');
    }, delay);
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const tap = () => {
    if (phase === 'waiting') {
      if (timerRef.current) clearTimeout(timerRef.current);
      const next = [...results, { round: results.length + 1, falseStart: true, reactionMs: null }];
      setResults(next);
      audioManager.playSfx('error');
      setPhase(next.length >= totalRounds ? 'done' : 'result');
    } else if (phase === 'go') {
      const ms = Math.round(performance.now() - goTimeRef.current);
      const next = [...results, { round: results.length + 1, falseStart: false, reactionMs: ms }];
      setResults(next);
      audioManager.playSfx('mark');
      setPhase(next.length >= totalRounds ? 'done' : 'result');
    }
  };

  const avg = computeAverageReactionMs(results);

  if (phase === 'done') {
    const valid = results.filter((r) => !r.falseStart && r.reactionMs !== null);
    const best = valid.length > 0 ? Math.min(...valid.map((r) => r.reactionMs!)) : null;
    return (
      <GameResultsCard
        gameName="Reaction Battle"
        headline={avg !== null ? `Average: ${avg} ms!` : 'Rounds Complete!'}
        subtitle={valid.length === totalRounds ? 'Zero false starts!' : `${results.length - valid.length} early tap(s)`}
        stats={[
          { label: 'Average', value: avg !== null ? `${avg} ms` : '—' },
          { label: 'Fastest', value: best !== null ? `${best} ms` : '—' },
          { label: 'Clean Hits', value: `${valid.length}/${totalRounds}` },
        ]}
        onPlayAgain={() => { setResults([]); setPhase('idle'); }}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-3 sm:p-5 flex flex-col items-center gap-4 text-center border-0 shadow-none bg-transparent' : 'p-6 flex flex-col items-center gap-4 text-center'}>
      {!gameFullscreen && (
        <>
          <h1 className="font-display text-2xl font-extrabold">Reaction Battle</h1>
          <p className="text-xs text-[var(--vt-fg-muted)]">Tap as soon as the panel switches to GO (★). Tapping early counts as a false start!</p>
        </>
      )}

      <button
        type="button"
        onClick={phase === 'idle' || phase === 'result' ? startRound : tap}
        className={cn(
          'w-full max-w-md min-h-[200px] rounded-3xl border-4 font-display text-3xl font-extrabold text-white transition-colors shadow-lg',
          phase === 'idle' && 'bg-[var(--vt-primary)] border-[var(--vt-gold)]',
          phase === 'waiting' && 'bg-[#B91C1C] border-red-300',
          phase === 'go' && 'bg-[#15803D] border-emerald-300',
          phase === 'result' && 'bg-[#0369A1] border-sky-300',
        )}
      >
        {phase === 'idle' && 'Tap to Start Round 1'}
        {phase === 'waiting' && 'WAIT...'}
        {phase === 'go' && '★ TAP NOW! ★'}
        {phase === 'result' &&
          (results[results.length - 1]?.falseStart
            ? 'False Start! Tap for Next'
            : `${results[results.length - 1]?.reactionMs} ms! Tap for Next`)}
      </button>

      <div className="flex flex-wrap justify-center gap-2">
        {results.map((r) => (
          <Badge key={r.round} tone={r.falseStart ? 'danger' : 'success'}>
            R{r.round}: {r.falseStart ? 'Early' : `${r.reactionMs}ms`}
          </Badge>
        ))}
      </div>
    </Card>
  );
};

/* --- 8. Ludo (Ludo King-style: 2–8 Players, 1–7 Bots, 2v2 Team Up, Quick, Master, Classic!) --- */
const SoloLudo: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [ludoMode, setLudoMode] = useState<LudoMode>('classic');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [vsBots, setVsBots] = useState<boolean>(true);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);

  const buildIds = (modeVal: LudoMode, count: number, useBots: boolean): string[] => {
    const n = modeVal === 'team' ? 4 : Math.max(2, Math.min(8, count));
    if (!useBots) {
      return Array.from({ length: n }, (_, i) => `Player ${i + 1}`);
    }
    return ['You', ...Array.from({ length: n - 1 }, (_, i) => `Bot-${i + 1}`)];
  };

  const makeState = (modeVal: LudoMode, count: number, useBots: boolean) =>
    ludoModule.createInitialState(
      { ...ludoModule.defaultConfig, mode: modeVal },
      {
        playerIds: buildIds(modeVal, count, useBots),
        rng: browserRng,
        nowIso: new Date().toISOString(),
      },
    ).state;

  const [state, setState] = useState<LudoState>(() => makeState('classic', 4, true));
  const reset = (modeVal: LudoMode = ludoMode, count: number = playerCount, useBots: boolean = vsBots) => {
    const effectiveCount = modeVal === 'team' ? 4 : count;
    setLudoMode(modeVal);
    setPlayerCount(effectiveCount);
    setVsBots(useBots);
    setAnimating(false);
    setState(makeState(modeVal, effectiveCount, useBots));
  };

  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);
  const isBotTurn = vsBots && !state.winnerPlayerId && state.currentTurnPlayerId.startsWith('Bot');
  const isLocked = state.movesCount > 0 && !state.winnerPlayerId;
  const cfg = useMemo(() => ({ ...ludoModule.defaultConfig, mode: ludoMode }), [ludoMode]);

  // TRUE asynchronous turn-by-turn Bot runner — each Bot rolls its OWN dice and moves step-by-step!
  useEffect(() => {
    if (!isBotTurn || animating) return undefined;
    const delayMs = state.phase === 'roll' ? (state.lastEvent.includes('no moves') ? 1150 : 780) : 600;
    const t = setTimeout(() => {
      const botId = state.currentTurnPlayerId;
      const botAct = ludoModule.getBotAction?.(state, botId, difficulty, cfg, browserRng);
      if (!botAct) return;
      if (!ludoModule.validateAction(state, botId, botAct, cfg).valid) return;
      const res = ludoModule.applyAction(state, botId, botAct, cfg, browserRng);
      setState(res.state);
    }, delayMs);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, state, difficulty, cfg]);

  const runAction = (action: LudoAction) => {
    if (isBotTurn || animating) return;
    if (!ludoModule.validateAction(state, state.currentTurnPlayerId, action, cfg).valid) return;
    const res = ludoModule.applyAction(state, state.currentTurnPlayerId, action, cfg, browserRng);
    setState(res.state);
  };

  const finishedPos = getLudoGeometry(state.boardVariant ?? 'cross4').finishedPos;
  if (state.winnerPlayerId && !animating) {
    const standings = state.playerOrder
      .slice()
      .sort((a, b) => {
        const ra = state.rankings.indexOf(a);
        const rb = state.rankings.indexOf(b);
        if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
        return state.tokens[b]!.filter((p) => p === finishedPos).length - state.tokens[a]!.filter((p) => p === finishedPos).length;
      })
      .map((id) => ({
        id,
        name: state.mode === 'team' && state.teams
          ? `${id.replace('-', ' ')} (T${state.teams[id]! + 1})`
          : id.replace('-', ' '),
        metric: `${state.tokens[id]!.filter((p) => p === finishedPos).length}/${state.tokensPerPlayer} home`,
        isWinner:
          state.mode === 'team' && state.winningTeam !== null && state.teams
            ? state.teams[id] === state.winningTeam
            : id === state.winnerPlayerId,
      }));
    const headline =
      state.mode === 'team' && state.winningTeam !== null && state.winningTeam !== undefined
        ? `Team ${state.winningTeam === 0 ? '1 (Red + Yellow)' : '2 (Green + Blue)'} Wins!`
        : `${state.winnerPlayerId.replace('-', ' ')} Wins!`;
    return (
      <GameResultsCard
        gameName={`Ludo (${ludoMode.toUpperCase()})`}
        headline={headline}
        subtitle={
          state.mode === 'quick'
            ? 'First to capture & reach home!'
            : state.mode === 'team'
              ? 'All 8 team tokens safely home!'
              : 'All tokens brought safely home!'
        }
        standings={standings}
        stats={[
          { label: 'Total Rolls', value: state.movesCount },
          { label: 'Players', value: state.playerOrder.length },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1 sm:p-2 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-2.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Ludo</h1>
          {/* Mode Row */}
          <div className="flex flex-wrap justify-center gap-1.5">
            {([
              ['classic', 'Classic'],
              ['quick', 'Quick'],
              ['master', 'Master'],
              ['team', '2v2 Team'],
            ] as const).map(([mId, label]) => (
              <Button
                key={mId}
                size="sm"
                variant={ludoMode === mId ? 'primary' : 'outline'}
                disabled={isLocked}
                onClick={() => reset(mId, mId === 'team' ? 4 : playerCount, vsBots)}
              >
                {label}
              </Button>
            ))}
          </div>

          {/* Player Count (2P - 8P) */}
          {ludoMode !== 'team' && (
            <div className="flex flex-wrap justify-center gap-1">
              {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={isLocked}
                  onClick={() => reset(ludoMode, n, vsBots)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-all disabled:opacity-50 disabled:cursor-not-allowed',
                    playerCount === n
                      ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                      : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)]',
                  )}
                >
                  {n}P
                </button>
              ))}
            </div>
          )}

          {/* Bots vs Pass & Play */}
          <div className="flex flex-wrap justify-center gap-1.5">
            <Button size="sm" variant={vsBots ? 'accent' : 'outline'} disabled={isLocked} onClick={() => reset(ludoMode, playerCount, true)}>
              {ludoMode === 'team' ? 'You+Bot vs 2 Bots' : `Vs ${playerCount - 1} ${playerCount - 1 === 1 ? 'Bot' : 'Bots'}`}
            </Button>
            <Button size="sm" variant={!vsBots ? 'accent' : 'outline'} disabled={isLocked} onClick={() => reset(ludoMode, playerCount, false)}>
              Pass &amp; Play
            </Button>
            <Button size="sm" variant="ghost" onClick={() => reset()} aria-label="Restart Ludo"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {vsBots && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => setDifficulty(lv)} />}
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <LudoGameView
        state={state}
        playerName={(id) => id.replace('-', ' ')}
        myPlayerId={vsBots ? 'You' : undefined}
        canAct={!state.winnerPlayerId && !isBotTurn && !animating}
        botThinking={isBotTurn}
        onAction={runAction}
        onAnimatingChange={handleAnimatingChange}
      />
    </Card>
  );
};

/* --- 9. Snake & Ladder (Async Bot Rolls + Manual Move Sync!) --- */
const SoloSnakeLadder: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [mode, setMode] = useState<'bot' | 'local2' | 'local4'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);
  const makeState = (m: 'bot' | 'local2' | 'local4') => {
    const ids =
      m === 'bot' ? ['You', 'Bot']
      : m === 'local2' ? ['Player 1', 'Player 2']
      : ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
    return snakeLadderModule.createInitialState(snakeLadderModule.defaultConfig, {
      playerIds: ids,
      rng: browserRng,
      nowIso: new Date().toISOString(),
    }).state;
  };
  const [state, setState] = useState<SnakeLadderState>(() => makeState('bot'));
  const reset = (m: 'bot' | 'local2' | 'local4' = mode) => {
    setMode(m);
    setAnimating(false);
    setState(makeState(m));
  };
  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);

  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && state.currentTurnPlayerId.startsWith('Bot');
  const isLocked = state.movesCount > 0 && !state.winnerPlayerId;

  useEffect(() => {
    if (!isBotTurn || animating) return undefined;
    const t = setTimeout(() => {
      const cfg = snakeLadderModule.defaultConfig;
      const botId = state.currentTurnPlayerId;
      const res = snakeLadderModule.applyAction(state, botId, { type: 'roll' }, cfg, browserRng);
      setState(res.state);
    }, 850);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, state]);

  const runAction = (action: SnakeLadderAction) => {
    if (isBotTurn || animating) return;
    const cfg = snakeLadderModule.defaultConfig;
    if (!snakeLadderModule.validateAction(state, state.currentTurnPlayerId, action, cfg).valid) return;
    const res = snakeLadderModule.applyAction(state, state.currentTurnPlayerId, action, cfg, browserRng);
    setState(res.state);
  };

  if (state.winnerPlayerId && !animating) {
    const standings = state.playerOrder
      .slice()
      .sort((a, b) => (state.positions[b] ?? 0) - (state.positions[a] ?? 0))
      .map((id) => ({
        id,
        name: id,
        metric: `Sq ${state.positions[id] ?? 0}/100`,
        isWinner: id === state.winnerPlayerId,
      }));
    return (
      <GameResultsCard
        gameName="Snake & Ladder"
        headline={`${state.winnerPlayerId} Wins!`}
        subtitle="Reached square 100 first!"
        standings={standings}
        stats={[{ label: 'Total Turns', value: state.movesCount }]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1 sm:p-2 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Snake &amp; Ladder</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('bot')}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local2' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('local2')}>2P Local</Button>
            <Button size="sm" variant={mode === 'local4' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('local4')}>4P Local</Button>
            <Button size="sm" variant="ghost" onClick={() => reset()} aria-label="Restart Snake and Ladder"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => setDifficulty(lv)} />}
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <SnakeLadderGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={!state.winnerPlayerId && !isBotTurn && !animating}
        botThinking={isBotTurn}
        onAction={runAction}
        onAnimatingChange={handleAnimatingChange}
      />
    </Card>
  );
};

/* --- 10. Carrom (Classic / Free Style / Disc Pool + 16 Styled Boards + 3-Phase Bot!) --- */
const SoloCarrom: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [gameStyle, setGameStyle] = useState<CarromGameStyle>('classic');
  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('hard');
  const [animating, setAnimating] = useState(false);
  const [pendingBotShot, setPendingBotShot] = useState<CarromAction | null>(null);

  const makeCfg = (st: CarromGameStyle) => ({
    gameStyle: st,
    targetScore: st === 'freestyle' ? 120 : 9,
  });

  const makeState = (m: 'bot' | 'local', st: CarromGameStyle) =>
    carromModule.createInitialState(makeCfg(st), {
      playerIds: m === 'bot' ? ['You', 'Bot'] : ['Player 1', 'Player 2'],
      rng: browserRng,
      nowIso: new Date().toISOString(),
    }).state;
  const [state, setState] = useState<CarromState>(() => makeState('bot', 'classic'));
  const reset = (m: 'bot' | 'local' = mode, st: CarromGameStyle = gameStyle) => {
    setMode(m);
    setGameStyle(st);
    setAnimating(false);
    setPendingBotShot(null);
    setState(makeState(m, st));
  };
  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);

  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && state.currentTurnPlayerId === 'Bot';
  const isLocked = state.shotsCount > 0 && !state.winnerPlayerId;
  const cfg = useMemo(() => makeCfg(gameStyle), [gameStyle]);

  // Wait until player's shot animation COMPLETELY finishes, then queue Bot's visible Slide→Aim→Shoot!
  useEffect(() => {
    if (!isBotTurn || animating || pendingBotShot) return undefined;
    const t = setTimeout(() => {
      const botAct = carromModule.getBotAction?.(state, 'Bot', difficulty, cfg, browserRng);
      if (!botAct) return;
      setPendingBotShot(botAct);
    }, 550);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, pendingBotShot, state, difficulty, cfg]);

  const handleBotShotReady = useCallback(
    (shot: CarromAction) => {
      setPendingBotShot(null);
      setState((prev) => {
        if (prev.winnerPlayerId || prev.currentTurnPlayerId !== 'Bot') return prev;
        return carromModule.applyAction(prev, 'Bot', shot, cfg, browserRng).state;
      });
    },
    [cfg],
  );

  const runAction = (action: CarromAction) => {
    if (isBotTurn || animating || pendingBotShot) return;
    if (!carromModule.validateAction(state, state.currentTurnPlayerId, action, cfg).valid) return;
    const res = carromModule.applyAction(state, state.currentTurnPlayerId, action, cfg, browserRng);
    setState(res.state);
  };

  if (state.winnerPlayerId && !animating) {
    const standings = state.playerOrder
      .slice()
      .sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0))
      .map((id) => ({
        id,
        name: id,
        metric: `${state.scores[id] ?? 0} pts`,
        isWinner: id === state.winnerPlayerId,
      }));
    return (
      <GameResultsCard
        gameName={`Carrom (${gameStyle === 'freestyle' ? 'Free Style' : gameStyle === 'disc-pool' ? 'Disc Pool' : 'Classic'})`}
        headline={`${state.winnerPlayerId} Wins!`}
        subtitle={state.queenOwner ? `Queen covered by ${state.queenOwner}!` : gameStyle === 'disc-pool' ? 'Cleared all discs first!' : 'Great strikes!'}
        standings={standings}
        stats={[{ label: 'Total Shots', value: state.shotsCount }]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1 sm:p-2 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-2.5'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Carrom</h1>
          <div className="flex flex-wrap justify-center gap-1.5">
            {([
              ['classic', 'Classic'],
              ['freestyle', 'Free Style'],
              ['disc-pool', 'Disc Pool'],
            ] as const).map(([st, label]) => (
              <Button key={st} size="sm" variant={gameStyle === st ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(mode, st)}>
                {label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'accent' : 'outline'} disabled={isLocked} onClick={() => reset('bot', gameStyle)}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local' ? 'accent' : 'outline'} disabled={isLocked} onClick={() => reset('local', gameStyle)}>2P Pass &amp; Play</Button>
            <Button size="sm" variant="ghost" onClick={() => reset()} aria-label="Restart Carrom"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => setDifficulty(lv)} />}
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <CarromGameView
        state={state}
        playerName={(id) => id}
        mySide="white"
        canAct={!state.winnerPlayerId && !isBotTurn && !animating && !pendingBotShot}
        pendingBotShot={pendingBotShot}
        onBotShotReady={handleBotShotReady}
        onAnimatingChange={handleAnimatingChange}
        onAction={runAction}
      />
    </Card>
  );
};

/* --- 11. Word Hunt --- */
const SoloWordHunt: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [lang, setLang] = useState<WordHuntLanguage>('en');
  const makeState = (l: WordHuntLanguage) =>
    wordHuntModule.createInitialState(
      { gridSize: 8, language: l, category: 'mixed', wordCount: 6 },
      { playerIds: ['You'], rng: browserRng, nowIso: new Date().toISOString() },
    ).state;
  const [state, setState] = useState<WordHuntState>(() => makeState('en'));
  const reset = (l: WordHuntLanguage = lang) => { setLang(l); setState(makeState(l)); };
  const isLocked = state.foundCount > 0 && state.foundCount < state.words.length;

  const runAction = (action: WordHuntAction) => {
    const cfg = { gridSize: 8 as const, language: lang, category: 'mixed' as const, wordCount: 6 };
    if (!wordHuntModule.validateAction(state, 'You', action, cfg).valid) return;
    const res = wordHuntModule.applyAction(state, 'You', action, cfg, browserRng);
    setState(res.state);
  };

  if (state.foundCount >= state.words.length) {
    return (
      <GameResultsCard
        gameName="Word Hunt"
        headline="All Words Found!"
        subtitle={`Completed ${state.words.length} hidden words!`}
        stats={[
          { label: 'Words', value: `${state.foundCount}/${state.words.length}` },
          { label: 'Score', value: state.scores.You ?? 0 },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Word Hunt</h1>
          <div className="flex flex-wrap justify-center gap-2">
            {([['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']] as const).map(([code, label]) => (
              <Button key={code} size="sm" variant={lang === code ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(code)}>
                {label}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <WordHuntGameView state={state} playerName={(id) => id} canAct onAction={runAction} />
    </Card>
  );
};

/* --- 12. Quiz Battle --- */
const SoloQuizBattle: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [cat, setCat] = useState<QuizCategory>('all');
  const makeState = (c: QuizCategory) =>
    quizBattleModule.createInitialState(
      { category: c, questionCount: 6 },
      { playerIds: ['You'], rng: browserRng, nowIso: new Date().toISOString() },
    ).state;
  const [state, setState] = useState<QuizBattleState>(() => makeState('all'));
  const reset = (c: QuizCategory = cat) => { setCat(c); setState(makeState(c)); };
  const isLocked = (state.currentQuestionIndex > 0 || Object.keys(state.answers[0] ?? {}).length > 0) && state.phase !== 'finished';

  const runAction = (action: QuizBattleAction) => {
    const cfg = { category: cat, questionCount: 6 };
    if (!quizBattleModule.validateAction(state, 'You', action, cfg).valid) return;
    const res = quizBattleModule.applyAction(state, 'You', action, cfg, browserRng);
    setState(res.state);
  };

  if (state.phase === 'finished') {
    const score = state.scores.You ?? 0;
    return (
      <GameResultsCard
        gameName="Quiz Battle"
        headline={`Quiz Complete: ${score} pts!`}
        subtitle={`Answered ${state.questions.length} questions`}
        stats={[
          { label: 'Score', value: score },
          { label: 'Questions', value: state.questions.length },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Quiz Battle</h1>
          <div className="flex flex-wrap justify-center gap-1.5">
            {(['all', 'india', 'festivals', 'science', 'sports', 'fun'] as const).map((c) => (
              <Button key={c} size="sm" variant={cat === c ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(c)} className="capitalize">
                {c}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <QuizBattleGameView state={state} myPlayerId="You" isHost playerName={(id) => id} onAction={runAction} />
    </Card>
  );
};

/* --- 13. Maze Race --- */
const SoloMazeRace: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [size, setSize] = useState<9 | 11 | 13>(11);
  const makeState = (sz: 9 | 11 | 13) =>
    mazeRaceModule.createInitialState({ size: sz }, { playerIds: ['You'], rng: browserRng, nowIso: new Date().toISOString() }).state;
  const [state, setState] = useState<MazeRaceState>(() => makeState(11));
  const reset = (sz: 9 | 11 | 13 = size) => { setSize(sz); setState(makeState(sz)); };
  const isLocked = (state.steps.You ?? 0) > 0 && !state.winnerPlayerId;

  const runAction = (action: MazeRaceAction) => {
    const cfg = { size };
    if (!mazeRaceModule.validateAction(state, 'You', action, cfg).valid) return;
    setState(mazeRaceModule.applyAction(state, 'You', action, cfg, browserRng).state);
  };

  if (state.winnerPlayerId) {
    return (
      <GameResultsCard
        gameName="Maze Race"
        headline="Maze Escaped!"
        subtitle={`Reached the finish on a ${state.size}×${state.size} maze!`}
        stats={[
          { label: 'Steps', value: state.steps.You ?? 0 },
          { label: 'Maze', value: `${state.size}×${state.size}` },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Maze Race</h1>
          <div className="flex flex-wrap justify-center gap-2">
            {([9, 11, 13] as const).map((sz) => (
              <Button key={sz} size="sm" variant={size === sz ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(sz)}>
                {sz}×{sz}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <MazeRaceGameView state={state} myPlayerId="You" playerName={(id) => id} canAct onAction={runAction} />
    </Card>
  );
};

/* --- 14. 2048 Battle --- */
const SoloBattle2048: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [target, setTarget] = useState<512 | 1024 | 2048>(2048);
  const makeState = (t: 512 | 1024 | 2048) =>
    battle2048Module.createInitialState({ targetTile: t }, { playerIds: ['You'], rng: browserRng, nowIso: new Date().toISOString() }).state;
  const [state, setState] = useState<Battle2048State>(() => makeState(2048));
  const reset = (t: 512 | 1024 | 2048 = target) => { setTarget(t); setState(makeState(t)); };

  const runAction = (action: Battle2048Action) => {
    const cfg = { targetTile: target };
    if (!battle2048Module.validateAction(state, 'You', action, cfg).valid) return;
    setState(battle2048Module.applyAction(state, 'You', action, cfg, browserRng).state);
  };

  const myBoard = state.boards.You!;
  if (myBoard.done) {
    return (
      <GameResultsCard
        gameName="2048 Battle"
        headline={myBoard.reachedTarget ? `Reached ${state.targetTile}!` : `Final Score: ${myBoard.score}!`}
        subtitle={myBoard.reachedTarget ? 'Tile master victory!' : 'No more merges left — beat your high score!'}
        isDraw={!myBoard.reachedTarget}
        stats={[
          { label: 'Score', value: myBoard.score },
          { label: 'Best Tile', value: myBoard.maxTile },
          { label: 'Moves', value: myBoard.moves },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  const isLocked = myBoard.moves > 0 && !myBoard.done;

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">2048 Battle</h1>
          <div className="flex flex-wrap justify-center gap-2">
            {([512, 1024, 2048] as const).map((t) => (
              <Button key={t} size="sm" variant={target === t ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset(t)}>
                Goal {t}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <Battle2048GameView state={state} myPlayerId="You" playerName={(id) => id} canAct onAction={runAction} />
    </Card>
  );
};

/* --- 15. Chess (Full FIDE Rules + 4 AI Levels + Pass & Play) --- */
const SoloChess: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const makeState = (m: 'bot' | 'local') =>
    chessModule.createInitialState(chessModule.defaultConfig, {
      playerIds: m === 'bot' ? ['You', 'Bot'] : ['White', 'Black'],
      rng: browserRng,
      nowIso: new Date().toISOString(),
    }).state;
  const [state, setState] = useState<ChessState>(() => makeState('bot'));
  const reset = (m: 'bot' | 'local' = mode) => { setMode(m); setState(makeState(m)); };
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && !state.isDraw && state.currentTurnPlayerId === 'Bot';
  const isLocked = state.history.length > 0 && !state.winnerPlayerId && !state.isDraw;

  useEffect(() => {
    if (!isBotTurn) return undefined;
    const t = setTimeout(() => {
      const botAct = chessModule.getBotAction?.(state, 'Bot', difficulty, chessModule.defaultConfig, browserRng);
      if (!botAct) return;
      const next = chessModule.applyAction(state, 'Bot', botAct, chessModule.defaultConfig);
      audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'wrong') : next.state.inCheck ? 'error' : 'step');
      setState(next.state);
    }, 450);
    return () => clearTimeout(t);
  }, [isBotTurn, state, difficulty]);

  const runAction = (action: ChessAction) => {
    if (isBotTurn) return;
    if (!chessModule.validateAction(state, state.currentTurnPlayerId, action, chessModule.defaultConfig).valid) return;
    const next = chessModule.applyAction(state, state.currentTurnPlayerId, action, chessModule.defaultConfig);
    audioManager.playSfx(next.completed ? (next.isDraw ? 'pause' : 'winner') : 'step');
    setState(next.state);
  };

  if (state.winnerPlayerId || state.isDraw) {
    return (
      <GameResultsCard
        gameName="Chess"
        headline={state.isDraw ? "It's a Draw!" : `${state.winnerPlayerId} Wins!`}
        subtitle={state.statusText}
        isDraw={state.isDraw}
        stats={[{ label: 'Moves', value: state.history.length }]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Chess</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('bot')}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('local')}>Pass &amp; Play</Button>
            <Button size="sm" variant="ghost" onClick={() => reset()} aria-label="Restart Chess"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => setDifficulty(lv)} />}
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <ChessGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={!state.winnerPlayerId && !state.isDraw && !isBotTurn}
        botThinking={isBotTurn}
        onAction={runAction}
      />
    </Card>
  );
};

/* --- 16. Checkers (Mandatory Captures + Multi-Jump + 4 AI Levels) --- */
const SoloCheckers: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const makeState = (m: 'bot' | 'local') =>
    checkersModule.createInitialState(checkersModule.defaultConfig, {
      playerIds: m === 'bot' ? ['You', 'Bot'] : ['Red', 'Black'],
      rng: browserRng,
      nowIso: new Date().toISOString(),
    }).state;
  const [state, setState] = useState<CheckersState>(() => makeState('bot'));
  const reset = (m: 'bot' | 'local' = mode) => { setMode(m); setState(makeState(m)); };
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && state.currentTurnPlayerId === 'Bot';
  const isLocked = state.movesCount > 0 && !state.winnerPlayerId;

  useEffect(() => {
    if (!isBotTurn) return undefined;
    const t = setTimeout(() => {
      const botAct = checkersModule.getBotAction?.(state, 'Bot', difficulty, checkersModule.defaultConfig, browserRng);
      if (!botAct) return;
      const next = checkersModule.applyAction(state, 'Bot', botAct, checkersModule.defaultConfig);
      audioManager.playSfx(next.completed ? 'wrong' : 'hop');
      setState(next.state);
    }, 520);
    return () => clearTimeout(t);
  }, [isBotTurn, state, difficulty]);

  const runAction = (action: CheckersAction) => {
    if (isBotTurn) return;
    if (!checkersModule.validateAction(state, state.currentTurnPlayerId, action, checkersModule.defaultConfig).valid) return;
    const next = checkersModule.applyAction(state, state.currentTurnPlayerId, action, checkersModule.defaultConfig);
    audioManager.playSfx(next.completed ? 'winner' : 'hop');
    setState(next.state);
  };

  if (state.winnerPlayerId) {
    return (
      <GameResultsCard
        gameName="Checkers"
        headline={`${state.winnerPlayerId} Wins!`}
        subtitle="Captured all opponent pieces!"
        stats={[{ label: 'Moves', value: state.movesCount }]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="Solo Games"
      />
    );
  }

  return (
    <Card className={gameFullscreen ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent' : 'p-3 sm:p-5 flex flex-col items-center gap-3'}>
      {!gameFullscreen && (
        <>
          <h1 className="vt-heading text-2xl font-extrabold">Checkers</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant={mode === 'bot' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('bot')}>Vs Bot</Button>
            <Button size="sm" variant={mode === 'local' ? 'primary' : 'outline'} disabled={isLocked} onClick={() => reset('local')}>Pass &amp; Play</Button>
            <Button size="sm" variant="ghost" onClick={() => reset()} aria-label="Restart Checkers"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {mode === 'bot' && <BotDifficultyPicker locked={isLocked} value={difficulty} onChange={(lv) => setDifficulty(lv)} />}
          <MatchLockHint locked={isLocked} />
        </>
      )}
      <CheckersGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={!state.winnerPlayerId && !isBotTurn}
        botThinking={isBotTurn}
        onAction={runAction}
      />
    </Card>
  );
};
