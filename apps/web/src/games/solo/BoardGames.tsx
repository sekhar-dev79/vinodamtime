import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { battle2048Module, type Battle2048Action, type Battle2048State } from '@vinodam/game-battle-2048';
import { carromModule, type CarromAction, type CarromBoardSpeed, type CarromGameStyle, type CarromState } from '@vinodam/game-carrom';
import { getLudoGeometry, ludoModule, type LudoAction, type LudoMode, type LudoState } from '@vinodam/game-ludo';
import { mazeRaceModule, type MazeRaceAction, type MazeRaceState } from '@vinodam/game-maze-race';
import { quizBattleModule, type QuizBattleAction, type QuizBattleState, type QuizCategory } from '@vinodam/game-quiz-battle';
import { wordHuntModule, type WordHuntAction, type WordHuntLanguage, type WordHuntState } from '@vinodam/game-word-hunt';
import { formatClock, GameScreen, type MatchResult } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { Battle2048GameView } from '../Battle2048GameView';
import { CarromGameView } from '../CarromGameView';
import { LudoGameView } from '../LudoGameView';
import { MazeRaceGameView } from '../MazeRaceGameView';
import { QuizBattleGameView } from '../QuizBattleGameView';
import { WordHuntGameView } from '../WordHuntGameView';
import {
  BotLevelOption,
  botLevelLabel,
  browserRng,
  nowIso,
  versusResult,
  VsModeOption,
  type BotDifficulty,
  type VsMode,
} from './shared';

const spaced = (id: string) => id.replace('-', ' ');

/* --- Ludo --- */
const LUDO_MODES = [
  { id: 'classic', label: 'Classic' },
  { id: 'quick', label: 'Quick' },
  { id: 'master', label: 'Master' },
  { id: 'team', label: '2v2' },
] as const satisfies ReadonlyArray<{ id: LudoMode; label: string }>;
const LUDO_COUNTS = [2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: n, label: String(n) }));

export const SoloLudo: React.FC = () => {
  const stage = useStage();
  const [ludoMode, setLudoMode] = useState<LudoMode>('classic');
  const [playerCount, setPlayerCount] = useState(4);
  const [opponent, setOpponent] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);
  const [finish, setFinish] = useState<'first' | 'places'>('first');
  const [exitOn, setExitOn] = useState<'six' | 'one-or-six'>('six');
  const vsBots = opponent === 'bot';

  const makeState = (mode: LudoMode, count: number, opp: VsMode): LudoState =>
    ludoModule.createInitialState(
      { ...ludoModule.defaultConfig, mode },
      {
        playerIds:
          opp === 'bot'
            ? ['You', ...Array.from({ length: count - 1 }, (_, i) => `Bot-${i + 1}`)]
            : Array.from({ length: count }, (_, i) => `Player ${i + 1}`),
        rng: browserRng,
        nowIso: nowIso(),
      },
    ).state;

  const [state, setState] = useState(() => makeState('classic', 4, 'bot'));
  const reset = ({ mode = ludoMode, count = playerCount, opp = opponent } = {}) => {
    const effectiveCount = mode === 'team' ? 4 : count;
    setLudoMode(mode);
    setPlayerCount(effectiveCount);
    setOpponent(opp);
    setAnimating(false);
    setState(makeState(mode, effectiveCount, opp));
  };

  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);
  const racing = ludoMode === 'classic' || ludoMode === 'master';
  const isBotTurn = vsBots && !state.winnerPlayerId && state.currentTurnPlayerId.startsWith('Bot');
  const cfg = useMemo(() => ({ ...ludoModule.defaultConfig, mode: ludoMode, finish, exitOn }), [ludoMode, finish, exitOn]);

  // One bot action at a time, so every roll and hop is visible
  useEffect(() => {
    if (!isBotTurn || animating || !stage.active) return undefined;
    const delayMs = state.phase === 'roll' ? 420 : 480;
    const t = setTimeout(() => {
      const botId = state.currentTurnPlayerId;
      const act = ludoModule.getBotAction?.(state, botId, difficulty, cfg, browserRng);
      if (!act || !ludoModule.validateAction(state, botId, act, cfg).valid) return;
      setState(ludoModule.applyAction(state, botId, act, cfg, browserRng).state);
    }, delayMs);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, stage.active, state, difficulty, cfg]);

  const runAction = (action: LudoAction) => {
    if (isBotTurn || animating || !stage.active) return;
    if (!ludoModule.validateAction(state, state.currentTurnPlayerId, action, cfg).valid) return;
    setState(ludoModule.applyAction(state, state.currentTurnPlayerId, action, cfg, browserRng).state);
  };

  const buildResult = (): MatchResult | null => {
    if (!state.winnerPlayerId || animating) return null;
    const { finishedPos } = getLudoGeometry(state.boardVariant ?? 'cross4');
    const home = (id: string) => state.tokens[id]!.filter((p) => p === finishedPos).length;
    const teams = state.mode === 'team' ? state.teams : undefined;
    const won = (id: string) => (teams ? teams[id] === state.winningTeam : id === state.winnerPlayerId);
    const standings = state.playerOrder
      .slice()
      .sort((a, b) => {
        if (won(a) !== won(b)) return won(a) ? -1 : 1;
        const ra = state.rankings.indexOf(a);
        const rb = state.rankings.indexOf(b);
        if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
        return home(b) - home(a);
      })
      .map((id) => ({
        id,
        name: teams ? `${spaced(id)} (Team ${teams[id]! + 1})` : spaced(id),
        metric: `${home(id)}/${state.tokensPerPlayer} home`,
        isWinner: won(id),
      }));
    const base = versusResult(state.winnerPlayerId, vsBots, {
      standings,
      stats: [{ label: 'Total rolls', value: state.movesCount }],
    });
    if (!teams) return base;
    const headline = `Team ${state.winningTeam === 0 ? '1 (Red and Yellow)' : '2 (Green and Blue)'} wins!`;
    return { ...base, headline, kind: vsBots ? (won('You') ? 'win' : 'loss') : 'done' };
  };

  const modeLabel = LUDO_MODES.find((m) => m.id === ludoMode)!.label;
  return (
    <GameScreen
      variant={`${modeLabel}, ${playerCount} players${vsBots ? `, ${botLevelLabel(difficulty)}` : ''}`}
      sameDevice={!vsBots}
      myTurn={vsBots && !isBotTurn && !animating}
      status={state.winnerPlayerId ? 'Game over' : isBotTurn ? `${spaced(state.currentTurnPlayerId)} is playing` : vsBots ? 'Your turn' : `${spaced(state.currentTurnPlayerId)}'s turn`}
      setup={
        <>
          <StageOption label="Rules" options={LUDO_MODES} value={ludoMode} onChange={(mode) => reset({ mode })} />
          {ludoMode !== 'team' && (
            <StageOption label="Players" options={LUDO_COUNTS} value={playerCount} onChange={(count) => reset({ count })} />
          )}
          <VsModeOption value={opponent} onChange={(opp) => reset({ opp })} />
          {vsBots && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageMore>
            <StageOption
              label="Leave the yard on"
              options={[{ id: 'six', label: 'A 6' }, { id: 'one-or-six', label: 'A 1 or a 6' }]}
              value={exitOn}
              onChange={setExitOn}
            />
            {racing && playerCount > 2 && (
              <StageOption
                label="Match ends"
                options={[{ id: 'first', label: 'First player home' }, { id: 'places', label: 'Play for places' }]}
                value={finish}
                onChange={setFinish}
              />
            )}
          </StageMore>
        </>
      }
      result={buildResult()}
      onRestart={() => reset()}
    >
      <LudoGameView
        state={state}
        playerName={spaced}
        myPlayerId={vsBots ? 'You' : undefined}
        canAct={stage.active && !state.winnerPlayerId && !isBotTurn && !animating}
        onAction={runAction}
        onAnimatingChange={handleAnimatingChange}
      />
    </GameScreen>
  );
};

/* --- Carrom --- */
const CARROM_STYLES = [
  { id: 'classic', label: 'Classic' },
  { id: 'freestyle', label: 'Free style' },
  { id: 'disc-pool', label: 'Disc pool' },
] as const satisfies ReadonlyArray<{ id: CarromGameStyle; label: string }>;
const BOARD_SPEEDS = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
] as const satisfies ReadonlyArray<{ id: CarromBoardSpeed; label: string }>;

export const SoloCarrom: React.FC = () => {
  const stage = useStage();
  const [gameStyle, setGameStyle] = useState<CarromGameStyle>('classic');
  const [boardSpeed, setBoardSpeed] = useState<CarromBoardSpeed>('normal');
  const [mode, setMode] = useState<VsMode>('bot');
  const [count, setCount] = useState<2 | 4>(2);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);

  const makeState = (m: VsMode, st: CarromGameStyle, n: 2 | 4, speed: CarromBoardSpeed): CarromState =>
    carromModule.createInitialState(
      { ...carromModule.defaultConfig, gameStyle: st, boardSpeed: speed },
      {
        playerIds: Array.from({ length: n }, (_, i) => (m === 'local' ? `Player ${i + 1}` : i === 0 ? 'You' : n === 2 ? 'Bot' : i === 2 ? 'Bot partner' : `Bot ${(i + 1) / 2}`)),
        rng: browserRng,
        nowIso: nowIso(),
      },
    ).state;
  const [state, setState] = useState(() => makeState('bot', 'classic', 2, 'normal'));
  const reset = ({ m = mode, st = gameStyle, n = count, speed = boardSpeed } = {}) => {
    setMode(m);
    setGameStyle(st);
    setCount(n);
    setBoardSpeed(speed);
    setAnimating(false);
    setState(makeState(m, st, n, speed));
  };
  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);
  const cfg = useMemo(() => ({ ...carromModule.defaultConfig, gameStyle, boardSpeed }), [gameStyle, boardSpeed]);
  const turn = state.currentTurnPlayerId;
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && turn !== 'You';

  // The board shows the bot sliding, aiming and drawing back before its shot plays
  useEffect(() => {
    if (!isBotTurn || animating || !stage.active) return undefined;
    const t = setTimeout(() => {
      const act = carromModule.getBotAction?.(state, turn, difficulty, cfg, browserRng);
      if (act) setState(carromModule.applyAction(state, turn, act, cfg, browserRng).state);
    }, 350);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, stage.active, state, turn, difficulty, cfg]);

  const runAction = (action: CarromAction) => {
    if (isBotTurn || animating || !stage.active) return;
    if (!carromModule.validateAction(state, turn, action, cfg).valid) return;
    setState(carromModule.applyAction(state, turn, action, cfg, browserRng).state);
  };

  const styleLabel = CARROM_STYLES.find((s) => s.id === gameStyle)!.label;
  const winners = state.winnerPlayerIds;
  const won = mode === 'local' || winners.includes('You');
  const queenBy = state.queenOwner && winners.includes(state.queenOwner);
  return (
    <GameScreen
      variant={`${styleLabel}, ${mode === 'bot' ? botLevelLabel(difficulty) : 'pass and play'}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn && !animating}
      status={animating ? 'Shot in play' : state.winnerPlayerId ? 'Board cleared' : isBotTurn ? `${turn}'s shot` : mode === 'bot' ? 'Your shot' : `${turn}'s shot`}
      setup={
        <>
          <StageOption label="Rules" options={CARROM_STYLES} value={gameStyle} onChange={(st) => reset({ st })} />
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          <StageOption
            label="Players"
            options={[{ id: 2, label: 'One on one' }, { id: 4, label: gameStyle === 'freestyle' ? 'Four players' : 'Doubles' }]}
            value={count}
            onChange={(n) => reset({ n: n as 2 | 4 })}
          />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageMore>
            <StageOption label="Board speed" options={BOARD_SPEEDS} value={boardSpeed} onChange={(speed) => reset({ speed })} />
          </StageMore>
        </>
      }
      result={
        state.winnerPlayerId && !animating
          ? versusResult(mode === 'bot' && won ? 'You' : state.winnerPlayerId, mode === 'bot', {
              subtitle:
                gameStyle === 'freestyle'
                  ? undefined
                  : `${winners.length > 1 ? `${winners.join(' and ')} take` : 'Worth'} ${state.boardPoints} point${state.boardPoints === 1 ? '' : 's'}${queenBy ? ', queen included' : ''}.`,
              standings: state.playerOrder
                .slice()
                .sort((a, b) => Number(winners.includes(b)) - Number(winners.includes(a)) || (state.scores[b] ?? 0) - (state.scores[a] ?? 0))
                .map((id) => ({
                  id,
                  name: id,
                  metric: gameStyle === 'freestyle' ? `${state.scores[id] ?? 0} pts` : `${state.scores[id] ?? 0} of 9`,
                  isWinner: winners.includes(id),
                })),
              stats: [{ label: 'Shots taken', value: state.shotsCount }],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <CarromGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={stage.active && !state.winnerPlayerId && !isBotTurn && !animating}
        onAnimatingChange={handleAnimatingChange}
        onAction={runAction}
      />
    </GameScreen>
  );
};

/* --- Word Hunt --- */
const WORD_LANGS = [
  { id: 'en', label: 'English' },
  { id: 'te', label: 'తెలుగు' },
  { id: 'hi', label: 'हिन्दी' },
] as const satisfies ReadonlyArray<{ id: WordHuntLanguage; label: string }>;

export const SoloWordHunt: React.FC = () => {
  const stage = useStage();
  const [lang, setLang] = useState<WordHuntLanguage>('en');
  const configFor = (language: WordHuntLanguage) => ({ gridSize: 8 as const, language, category: 'mixed' as const, wordCount: 6 });
  const makeState = (l: WordHuntLanguage): WordHuntState =>
    wordHuntModule.createInitialState(configFor(l), { playerIds: ['You'], rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => makeState('en'));
  const [finalMs, setFinalMs] = useState(0);
  const reset = (l = lang) => {
    setLang(l);
    setState(makeState(l));
  };

  const runAction = (action: WordHuntAction) => {
    const cfg = configFor(lang);
    if (!wordHuntModule.validateAction(state, 'You', action, cfg).valid) return;
    const next = wordHuntModule.applyAction(state, 'You', action, cfg, browserRng).state;
    if (next.foundCount >= next.words.length) setFinalMs(stage.clockMs());
    setState(next);
  };

  const over = state.foundCount >= state.words.length;
  return (
    <GameScreen
      variant={WORD_LANGS.find((l) => l.id === lang)!.label}
      status={over ? 'All found!' : `${state.foundCount} of ${state.words.length} words`}
      setup={<StageOption label="Language" options={WORD_LANGS} value={lang} onChange={reset} />}
      result={
        over
          ? {
              kind: 'done',
              headline: 'Every word found!',
              score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Score', value: state.scores.You ?? 0 },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <WordHuntGameView state={state} playerName={(id) => id} canAct={stage.active} onAction={runAction} />
    </GameScreen>
  );
};

/* --- Quiz Battle --- */
const QUIZ_CATEGORIES = [
  { id: 'all', label: 'Everything' },
  { id: 'india', label: 'India' },
  { id: 'festivals', label: 'Festivals' },
  { id: 'science', label: 'Science' },
  { id: 'sports', label: 'Sports' },
  { id: 'fun', label: 'Fun' },
] as const satisfies ReadonlyArray<{ id: QuizCategory; label: string }>;

export const SoloQuizBattle: React.FC = () => {
  const [cat, setCat] = useState<QuizCategory>('all');
  const configFor = (category: QuizCategory) => ({ category, questionCount: 6 });
  const makeState = (c: QuizCategory): QuizBattleState =>
    quizBattleModule.createInitialState(configFor(c), { playerIds: ['You'], rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => makeState('all'));
  const reset = (c = cat) => {
    setCat(c);
    setState(makeState(c));
  };

  const runAction = (action: QuizBattleAction) => {
    const cfg = configFor(cat);
    if (!quizBattleModule.validateAction(state, 'You', action, cfg).valid) return;
    setState(quizBattleModule.applyAction(state, 'You', action, cfg, browserRng).state);
  };

  const score = state.scores.You ?? 0;
  const correct = state.questions.filter((q, i) => state.answers[i]?.You === q.correctIndex).length;
  const over = state.phase === 'finished';
  return (
    <GameScreen
      variant={QUIZ_CATEGORIES.find((c) => c.id === cat)!.label}
      status={over ? 'Final answer' : `Question ${state.currentQuestionIndex + 1} of ${state.questions.length}`}
      setup={<StageOption label="Topic" options={QUIZ_CATEGORIES} value={cat} onChange={reset} />}
      revealDelayMs={400}
      result={
        over
          ? {
              kind: 'done',
              headline: `${score} points`,
              subtitle: correct === state.questions.length ? 'A perfect round.' : undefined,
              score: { value: score, label: `${score} pts`, better: 'high' },
              stats: [{ label: 'Correct answers', value: `${correct} of ${state.questions.length}` }],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <QuizBattleGameView state={state} myPlayerId="You" isHost playerName={(id) => id} onAction={runAction} />
    </GameScreen>
  );
};

/* --- Maze Race --- */
type MazeSize = 9 | 11 | 13;

export const SoloMazeRace: React.FC = () => {
  const stage = useStage();
  const [size, setSize] = useState<MazeSize>(11);
  const makeState = (sz: MazeSize): MazeRaceState =>
    mazeRaceModule.createInitialState({ size: sz }, { playerIds: ['You'], rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => makeState(11));
  const [finalMs, setFinalMs] = useState(0);
  const reset = (sz = size) => {
    setSize(sz);
    setState(makeState(sz));
  };

  const runAction = (action: MazeRaceAction) => {
    const cfg = { size };
    if (!mazeRaceModule.validateAction(state, 'You', action, cfg).valid) return;
    const next = mazeRaceModule.applyAction(state, 'You', action, cfg, browserRng).state;
    if (next.winnerPlayerId) setFinalMs(stage.clockMs());
    setState(next);
  };

  return (
    <GameScreen
      variant={`${size}×${size}`}
      status={state.winnerPlayerId ? 'Escaped!' : 'Find the flag'}
      setup={
        <StageOption
          label="Maze"
          options={[{ id: 9, label: 'Small' }, { id: 11, label: 'Medium' }, { id: 13, label: 'Large' }]}
          value={size}
          onChange={(sz) => reset(sz as MazeSize)}
        />
      }
      result={
        state.winnerPlayerId
          ? {
              kind: 'done',
              headline: 'You escaped!',
              score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Steps', value: state.steps.You ?? 0 },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <MazeRaceGameView state={state} myPlayerId="You" playerName={(id) => id} canAct={stage.active} onAction={runAction} />
    </GameScreen>
  );
};

/* --- 2048 Battle --- */
type Target2048 = 512 | 1024 | 2048;

export const SoloBattle2048: React.FC = () => {
  const stage = useStage();
  const [target, setTarget] = useState<Target2048>(2048);
  const makeState = (t: Target2048): Battle2048State =>
    battle2048Module.createInitialState({ targetTile: t }, { playerIds: ['You'], rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => makeState(2048));
  const reset = (t = target) => {
    setTarget(t);
    setState(makeState(t));
  };

  const runAction = (action: Battle2048Action) => {
    const cfg = { targetTile: target };
    if (!battle2048Module.validateAction(state, 'You', action, cfg).valid) return;
    setState(battle2048Module.applyAction(state, 'You', action, cfg, browserRng).state);
  };

  const board = state.boards.You!;
  return (
    <GameScreen
      variant={`Goal ${target}`}
      status={board.done ? (board.reachedTarget ? `${target}!` : 'No moves left') : `${board.score.toLocaleString()} points`}
      setup={
        <StageOption
          label="Goal tile"
          options={[{ id: 512, label: '512' }, { id: 1024, label: '1024' }, { id: 2048, label: '2048' }]}
          value={target}
          onChange={(t) => reset(t as Target2048)}
        />
      }
      result={
        board.done
          ? {
              kind: board.reachedTarget ? 'win' : 'loss',
              headline: board.reachedTarget ? `You made ${target}!` : 'Board full',
              subtitle: board.reachedTarget ? undefined : 'Keep your biggest tile in a corner and build towards it.',
              score: { value: board.score, label: `${board.score.toLocaleString()} pts`, better: 'high' },
              stats: [
                { label: 'Score', value: board.score.toLocaleString() },
                { label: 'Best tile', value: board.maxTile },
                { label: 'Moves', value: board.moves },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <Battle2048GameView state={state} myPlayerId="You" playerName={(id) => id} canAct={stage.active} onAction={runAction} />
    </GameScreen>
  );
};
