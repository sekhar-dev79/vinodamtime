import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Flame,
  GraduationCap,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { GAME_CATALOG, MIND_GAMES, variantKey } from '@vinodam/config';
import type { PlayKind, PlayScore } from '@vinodam/shared-types';
import { appendLocalGameHistory } from '@vinodam/storage';
import { cn, Switch } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';
import { HeartButton } from '../components/HeartButton';
import { MusicIcon } from '../components/MusicIcon';
import { GameResultsCard, type ResultStanding, type ResultStatItem } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';
import { loadGameRecord, useProgress, type PlayOutcome } from '../state/useProgress';
import { lastPage } from '../lib/lastPage';
import { useStage } from './GameStage';
import { LeaveCard, useBackGuard } from './LeaveGame';
import { BackdropPicker, LooksIcon, LooksMenu, useLooksMenu } from './looks';
import { GAME_MOODS } from './moods';
import { useStagePrefs } from './useStagePrefs';
import { useStageRoom } from './useStageRoom';
import { CHEER_MS, WinnerCheer } from './WinnerCheer';

/** Their boards take their colour from the background */
const MIND: ReadonlySet<string> = new Set(MIND_GAMES);

export interface MatchResult {
  kind: PlayKind;
  headline: string;
  subtitle?: string;
  stats?: ReadonlyArray<ResultStatItem>;
  standings?: ReadonlyArray<ResultStanding>;
  score?: PlayScore;
  /** Drawn on the result card under the numbers */
  more?: React.ReactNode;
  /** What to do next, when that is something else than the same again */
  next?: { label: string; to: string };
}

export interface GameScreenProps {
  /** Match settings (StageOption rows) shown on the title screen */
  setup?: React.ReactNode;
  /** Names the current settings, e.g. "Hard". Personal bests are kept per variant. */
  variant?: string;
  /** Short live status in the HUD, e.g. "Your turn" */
  status?: React.ReactNode;
  /** Lights up the arena edge when it is the local player's move */
  myTurn?: boolean;
  sameDevice?: boolean;
  showClock?: boolean;
  /** Set once the match has ended */
  result: MatchResult | null;
  /** A whole game played step by step. `start` begins a game of your own. */
  learn?: (start: () => void) => React.ReactNode;
  /** What becomes of the game when the player leaves it */
  leaveNote?: string;
  /** Said on the big button, when a game waits to be finished */
  playLabel?: string;
  /** The game is about to start by itself, so its title is not shown */
  starting?: boolean;
  /** How long the last move needs before the winner is cheered */
  revealDelayMs?: number;
  onRestart: () => void;
  children: React.ReactNode;
}

export const formatClock = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** How long a result has to stand before it counts */
const SETTLE_MS = 90;

export const HudButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...props }) => (
  <button
    type="button"
    className={cn(
      'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black/35 text-white transition-colors duration-150 hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
      className,
    )}
    {...props}
  />
);

/** A note, with a line through it when the music is off */
const StageClock: React.FC = () => {
  const { clockMs, phase } = useStage();
  const [text, setText] = useState('0:00');
  useEffect(() => {
    const sync = () => setText(formatClock(clockMs()));
    sync();
    if (phase !== 'playing') return undefined;
    const t = setInterval(sync, 250);
    return () => clearInterval(t);
  }, [clockMs, phase]);
  return <span className="tabular-nums">{text}</span>;
};

const Countdown: React.FC = () => {
  const { finishCountdown } = useStage();
  const [n, setN] = useState(3);
  useEffect(() => {
    audioManager.playSfx(n > 0 ? 'tick' : 'go');
    const t = setTimeout(() => (n > 0 ? setN(n - 1) : finishCountdown()), n > 0 ? 620 : 380);
    return () => clearTimeout(t);
  }, [n, finishCountdown]);
  return (
    <div className="vt-stage-overlay flex items-center justify-center" role="status">
      <span key={n} className="vt-count vt-heading text-[9rem] font-extrabold leading-none text-[var(--vt-primary)]">
        {n > 0 ? n : 'Go!'}
      </span>
    </div>
  );
};

/** Title, live play, pause menu and result for one solo game. Every game renders exactly one of these. */
export const GameScreen: React.FC<GameScreenProps> = ({
  setup,
  variant = 'Standard',
  status,
  myTurn = false,
  sameDevice = false,
  showClock = true,
  result,
  learn,
  leaveNote = 'This game is not finished, and it will not be kept.',
  playLabel = 'Play',
  starting = false,
  revealDelayMs = 900,
  onRestart,
  children,
}) => {
  const stage = useStage();
  const { gameId, phase, setStyleSlot } = stage;
  const mood = GAME_MOODS[gameId];
  const game = GAME_CATALOG.find((g) => g.id === gameId)!;
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const sfxEnabled = useAppStore((s) => s.preferences.sfxEnabled);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const sessionAvatar = useAppStore((s) => s.session?.avatarId);
  const myAvatar = useProgress((s) => s.profile?.account.avatarId) ?? sessionAvatar;
  const { music, haptics, autoFullscreen, setStagePrefs } = useStagePrefs();

  const [showResult, setShowResult] = useState(false);
  const [cheering, setCheering] = useState(false);
  const [outcome, setOutcome] = useState<PlayOutcome | null>(null);
  const [record, setRecord] = useState(() => loadGameRecord(gameId));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudIdle, setHudIdle] = useState(false);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const looks = useLooksMenu();
  const recordedRef = useRef(false);
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const backdropNoun = MIND.has(gameId) ? 'Board' : 'Background';

  const over = result !== null;
  const resultRef = useRef(result);
  resultRef.current = result;

  // Match ended: record it once, let the final board breathe, then bring in the result
  useEffect(() => {
    const final = resultRef.current;
    if (!over || !final) {
      recordedRef.current = false;
      setShowResult(false);
      setCheering(false);
      return undefined;
    }
    // Only this sitting. What went before may have had other games in between.
    const durationMs = Math.max(1000, Math.round(stage.clockMs() - stage.headStart()));
    // A board that still has the winning move to show takes the result back at once, and hands it over again when its
    // pieces rest. Counting waits for that, or the game would count twice.
    const count = setTimeout(() => {
      stage.finish();
      if (recordedRef.current) return;
      recordedRef.current = true;
      const mode = sameDevice ? 'same_device' : 'solo';
      const saved = useProgress.getState().recordPlay({ gameId, kind: final.kind, mode, variant, durationMs, score: final.score });
      setRecord(saved.record);
      setOutcome(saved);
      void appendLocalGameHistory({
        id: `${gameId}_${Date.now()}`,
        gameId,
        gameName: game.name,
        mode,
        kind: final.kind,
        variant,
        owner: useProgress.getState().profile?.account.username,
        outcome: final.score ? final.score.label : final.headline,
        score: final.score?.value,
        durationMs,
        playedAt: new Date().toISOString(),
      });
    }, SETTLE_MS);
    // The last move is seen, then the winner is cheered on the board, and only then the result comes in
    const card = setTimeout(() => {
      setCheering(false);
      setShowResult(true);
    }, Math.max(SETTLE_MS, revealDelayMs) + CHEER_MS);
    const t = setTimeout(() => {
      setCheering(true);
      audioManager.playSfx(final.kind === 'win' ? 'fanfare' : final.kind === 'loss' ? 'defeat' : 'complete');
      if (final.kind === 'win' || final.kind === 'done') triggerCelebration();
    }, Math.max(SETTLE_MS, revealDelayMs));
    return () => {
      clearTimeout(count);
      clearTimeout(t);
      clearTimeout(card);
    };
    // Runs on the over/not-over edge only; everything else is read at that moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  // HUD fades back while you concentrate, and returns on any movement
  useEffect(() => {
    if (phase !== 'playing') {
      setHudIdle(false);
      return undefined;
    }
    let t = setTimeout(() => setHudIdle(true), 3500);
    const wake = () => {
      setHudIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setHudIdle(true), 3500);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [phase]);

  useStageRoom(boardRef);
  const setSound = (on: boolean) => setPreferences({ sfxEnabled: on });
  const setMusic = (on: boolean) => setStagePrefs({ music: on });
  const toggleFullscreen = stage.toggleFullscreen;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const key = e.key.toLowerCase();
      if (key === 'escape' || key === 'p') {
        if (phase === 'playing') stage.pause();
        else if (phase === 'paused') stage.play();
      } else if (key === 'm') {
        setSound(!sfxEnabled);
      } else if (key === 'n') {
        setMusic(!music);
      } else if (key === 'f' && canFullscreen) {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const leave = () => navigate(lastPage(), { replace: true });
  /** Straight out when there is nothing to lose, otherwise the game waits while the player decides */
  const askToLeave = () => {
    if (phase !== 'playing' && phase !== 'countdown' && phase !== 'paused') { leave(); return; }
    if (phase !== 'paused') stage.pause();
    setLeaving(true);
  };
  const stay = () => { setLeaving(false); stage.play(); };
  useBackGuard(phase !== 'title' && phase !== 'learn', askToLeave);

  const startFresh = () => {
    onRestart();
    setShowResult(false);
    setCheering(false);
    stage.play({ fresh: true });
  };
  const openSetup = () => {
    onRestart();
    setShowResult(false);
    stage.toTitle();
  };

  const lesson = phase === 'learn' && learn;
  const covered = phase === 'title' || phase === 'paused';
  const frozen = phase === 'title' || phase === 'paused' || showResult;
  const best = record?.best[variantKey(variant)];

  // React 18 has no typed `inert`; it keeps focus and taps out of the board while a menu is open
  useEffect(() => {
    boardRef.current?.toggleAttribute('inert', phase !== 'playing' && phase !== 'learn');
  }, [phase]);

  return (
    <>
      <div
        className={cn('vt-stage-play', frozen && 'vt-stage-frozen', covered && 'vt-stage-covered', myTurn && phase === 'playing' && 'vt-stage-myturn')}
        aria-hidden={frozen}
      >
        <header className={cn('vt-stage-hud', hudIdle && 'vt-stage-hud-idle')}>
          {lesson ? (
            <HudButton onClick={stage.toTitle} aria-label="Leave the lesson" title="Leave the lesson"><ArrowLeft className="h-5 w-5" /></HudButton>
          ) : (
            <HudButton onClick={stage.pause} disabled={phase !== 'playing'} aria-label="Pause game" title="Pause (Esc)">
              <Pause className="h-5 w-5" />
            </HudButton>
          )}
          <div className="min-w-0 flex-1 text-center leading-tight text-white">
            <p className="truncate text-sm font-extrabold" aria-live="polite">{lesson ? `Learn ${game.name}` : status ?? game.name}</p>
            <p className="truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
              {lesson ? 'A whole game, step by step' : variant}
              {showClock && !lesson && (
                <>
                  <span className="mx-1.5 opacity-60">/</span>
                  <StageClock />
                </>
              )}
            </p>
          </div>
          <HudButton className="max-[459px]:hidden" onClick={() => setMusic(!music)} aria-pressed={music} aria-label={music ? 'Stop the music' : 'Play music'} title="Music (N)">
            <MusicIcon on={music} />
          </HudButton>
          <HudButton
            className="max-[459px]:hidden"
            onClick={() => setSound(!sfxEnabled)}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? 'Mute the game sounds' : 'Turn the game sounds on'}
            title="Game sounds (M)"
          >
            {sfxEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </HudButton>
          <HudButton onClick={looks.toggle} aria-expanded={looks.open} aria-label="Colours and sound" title="Colours and sound">{LooksIcon}</HudButton>
          {canFullscreen && (
            <HudButton
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'}
              title="Full screen (F)"
            >
              {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </HudButton>
          )}
          <HudButton onClick={askToLeave} aria-label="Leave the game" title="Leave the game" className="vt-hud-exit"><X className="h-6 w-6" strokeWidth={2.8} /></HudButton>
        </header>
        {!covered && (
          <LooksMenu open={looks.open} slot={setStyleSlot}>
            <BackdropPicker gameId={gameId} mood={mood} noun={backdropNoun} />
          </LooksMenu>
        )}
        <div ref={boardRef} className="vt-stage-board" onPointerDownCapture={looks.touched}>
          <div className="my-auto w-full">{lesson ? learn(startFresh) : children}</div>
        </div>
        {cheering && result && <WinnerCheer kind={result.kind} headline={result.headline} avatarId={result.kind === 'win' ? myAvatar : undefined} />}
      </div>

      {phase === 'countdown' && <Countdown />}

      {phase === 'title' && !starting && (
        <div className="vt-stage-overlay vt-stage-menu">
          <div className="vt-stage-title">
            <div className="vt-stage-title-intro">
              <div className="flex w-full items-center justify-between gap-3">
                <Link to="/solo" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl pr-3 text-sm font-bold text-[var(--vt-fg-muted)] hover:text-white">
                  <ArrowLeft className="h-4 w-4" /> All games
                </Link>
                <HeartButton gameId={gameId} label />
              </div>
              <div className="vt-stage-emblem">
                <GameArtwork gameId={gameId} className="h-full w-full" />
              </div>
              <h1 className="vt-stage-name vt-heading font-extrabold text-white">{game.name}</h1>
              <p className="max-w-sm text-base font-semibold leading-snug text-[var(--vt-fg-muted)]">{mood.scene}</p>
              {record && record.plays > 0 && (
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-white">
                  {best && (
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 text-[var(--vt-primary)]" /> Best {best.label}
                    </span>
                  )}
                  {record.streak > 1 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Flame className="h-4 w-4 text-[var(--vt-accent)]" /> {record.streak} wins in a row
                    </span>
                  )}
                  <span className="text-[var(--vt-fg-muted)]">
                    {record.wins + record.losses > 0 ? `${record.wins} won, ${record.losses} lost` : `Played ${record.plays}×`}
                  </span>
                </p>
              )}
            </div>
            <div className="vt-stage-title-panel">
              {setup}
              <div ref={setStyleSlot} className="vt-stage-style-slot" />
              <button type="button" autoFocus onClick={startFresh} className="vt-btn vt-stage-cta">
                <Play className="h-6 w-6 fill-current" /> {playLabel}
              </button>
              {learn && (
                <button type="button" onClick={stage.learn} className="vt-stage-learn">
                  <GraduationCap className="h-6 w-6 shrink-0 text-[var(--vt-primary)]" />
                  <span><span className="block font-extrabold text-white">Learn</span> Watch a whole game, step by step</span>
                </button>
              )}
              <details className="group rounded-2xl bg-black/25 px-4 py-3 text-sm">
                <summary className="cursor-pointer font-bold text-white">How to play</summary>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-snug text-[var(--vt-fg-muted)]">
                  {mood.howTo.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        </div>
      )}

      {phase === 'paused' && leaving && <LeaveCard gameId={gameId} note={leaveNote} onStay={stay} choices={[{ label: 'Leave', onClick: leave, strong: true }]} />}

      {phase === 'paused' && !leaving && (
        <div className="vt-stage-overlay vt-stage-menu" role="dialog" aria-modal="true" aria-label="Game paused">
          <div className="vt-stage-pause">
            <div className="text-center">
              <h2 className="vt-heading text-4xl font-extrabold text-white">Paused</h2>
              <p className="mt-1 text-sm font-semibold text-[var(--vt-fg-muted)]">
                {game.name}, {variant}
                {showClock && <>, {formatClock(stage.clockMs())}</>}
              </p>
            </div>
            <button type="button" autoFocus onClick={() => stage.play()} className="vt-btn vt-stage-cta">
              <Play className="h-6 w-6 fill-current" /> Resume
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={startFresh} className="vt-stage-tile">
                <RotateCcw className="h-5 w-5" /> Restart
              </button>
              <button type="button" onClick={openSetup} className="vt-stage-tile">
                <SlidersHorizontal className="h-5 w-5" /> New setup
              </button>
              <button type="button" onClick={leave} className="vt-stage-tile">
                <LogOut className="h-5 w-5" /> Leave
              </button>
            </div>
            <div ref={setStyleSlot} className="vt-stage-style-slot" />
            <div className="vt-stage-style-slot"><BackdropPicker gameId={gameId} mood={mood} noun={backdropNoun} /></div>
            <div className="space-y-3 rounded-2xl bg-black/25 p-4">
              <Switch label="Game sounds" checked={sfxEnabled} onChange={setSound} />
              <Switch label="Music" checked={music} onChange={setMusic} />
              <Switch label="Vibration" checked={haptics} onChange={(v) => setStagePrefs({ haptics: v })} />
              {canFullscreen && (
                <Switch
                  label="Full screen when I play"
                  checked={autoFullscreen}
                  onChange={(v) => setStagePrefs({ autoFullscreen: v })}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {showResult && result && (
        <div className="vt-stage-overlay vt-stage-menu" role="dialog" aria-modal="true" aria-label="Match result">
          <GameResultsCard
            gameName={game.name}
            kind={result.kind}
            headline={result.headline}
            subtitle={result.subtitle}
            stats={result.stats}
            standings={result.standings}
            more={result.more}
            next={result.next}
            newBest={outcome?.isNewBest}
            xp={outcome ? { before: outcome.xpBefore, after: outcome.xpAfter } : undefined}
            streak={result.kind === 'win' ? record?.streak : undefined}
            celebrate={false}
            onPlayAgain={startFresh}
            playAgainLabel={result.more ? 'A new one' : result.kind === 'loss' ? 'Rematch' : 'Play again'}
            onChangeSetup={setup ? openSetup : undefined}
            secondaryLinkTo={result.next ? '/' : '/solo'}
            secondaryLinkLabel={result.next ? 'Home' : 'All games'}
          />
        </div>
      )}
    </>
  );
};
