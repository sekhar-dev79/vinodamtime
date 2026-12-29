import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Flame,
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
} from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { GAME_CATALOG, variantKey } from '@vinodam/config';
import type { PlayKind, PlayScore } from '@vinodam/shared-types';
import { appendLocalGameHistory } from '@vinodam/storage';
import { cn, Switch } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';
import { GameResultsCard, type ResultStanding, type ResultStatItem } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';
import { loadGameRecord, useProgress, type PlayOutcome } from '../state/useProgress';
import { useStage } from './GameStage';
import { GAME_MOODS } from './moods';
import { useStagePrefs } from './useStagePrefs';

export interface MatchResult {
  kind: PlayKind;
  headline: string;
  subtitle?: string;
  stats?: ReadonlyArray<ResultStatItem>;
  standings?: ReadonlyArray<ResultStanding>;
  score?: PlayScore;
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
  /** How long the finished board stays in view before the result card */
  revealDelayMs?: number;
  onRestart: () => void;
  children: React.ReactNode;
}

export const formatClock = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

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
  revealDelayMs = 1300,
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
  const { music, haptics, autoFullscreen, setStagePrefs } = useStagePrefs();

  const [showResult, setShowResult] = useState(false);
  const [outcome, setOutcome] = useState<PlayOutcome | null>(null);
  const [record, setRecord] = useState(() => loadGameRecord(gameId));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudIdle, setHudIdle] = useState(false);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const recordedRef = useRef(false);
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const over = result !== null;
  const resultRef = useRef(result);
  resultRef.current = result;

  // Match ended: record it once, let the final board breathe, then bring in the result
  useEffect(() => {
    const final = resultRef.current;
    if (!over || !final) {
      recordedRef.current = false;
      setShowResult(false);
      return undefined;
    }
    stage.finish();
    if (!recordedRef.current) {
      recordedRef.current = true;
      const durationMs = Math.round(stage.clockMs());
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
    }
    const t = setTimeout(() => {
      setShowResult(true);
      audioManager.playSfx(final.kind === 'win' ? 'fanfare' : final.kind === 'loss' ? 'defeat' : 'complete');
      if (final.kind === 'win' || final.kind === 'done') triggerCelebration();
    }, revealDelayMs);
    return () => clearTimeout(t);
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

  const setSound = (on: boolean) => setPreferences({ sfxEnabled: on });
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
      } else if (key === 'f' && canFullscreen) {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const startFresh = () => {
    onRestart();
    setShowResult(false);
    stage.play({ fresh: true });
  };
  const openSetup = () => {
    onRestart();
    setShowResult(false);
    stage.toTitle();
  };

  const frozen = phase === 'title' || phase === 'paused' || showResult;
  const best = record?.best[variantKey(variant)];

  // React 18 has no typed `inert`; it keeps focus and taps out of the board while a menu is open
  useEffect(() => {
    boardRef.current?.toggleAttribute('inert', phase !== 'playing');
  }, [phase]);

  return (
    <>
      <div
        className={cn('vt-stage-play', frozen && 'vt-stage-frozen', myTurn && phase === 'playing' && 'vt-stage-myturn')}
        aria-hidden={frozen}
      >
        <header className={cn('vt-stage-hud', hudIdle && 'vt-stage-hud-idle')}>
          <HudButton onClick={stage.pause} disabled={phase !== 'playing'} aria-label="Pause game" title="Pause (Esc)">
            <Pause className="h-5 w-5" />
          </HudButton>
          <div className="min-w-0 flex-1 text-center leading-tight text-white">
            <p className="truncate text-sm font-extrabold" aria-live="polite">{status ?? game.name}</p>
            <p className="truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
              {variant}
              {showClock && (
                <>
                  <span className="mx-1.5 opacity-60">/</span>
                  <StageClock />
                </>
              )}
            </p>
          </div>
          <HudButton
            onClick={() => setSound(!sfxEnabled)}
            aria-label={sfxEnabled ? 'Mute sound' : 'Turn sound on'}
            title="Sound (M)"
          >
            {sfxEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </HudButton>
          {canFullscreen && (
            <HudButton
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'}
              title="Full screen (F)"
            >
              {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </HudButton>
          )}
        </header>
        <div ref={boardRef} className="vt-stage-board">
          <div className="my-auto w-full">{children}</div>
        </div>
      </div>

      {phase === 'countdown' && <Countdown />}

      {phase === 'title' && (
        <div className="vt-stage-overlay vt-stage-menu">
          <div className="vt-stage-title">
            <div className="vt-stage-title-intro">
              <Link
                to="/solo"
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl pr-3 text-sm font-bold text-[var(--vt-fg-muted)] hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" /> All games
              </Link>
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
                <Play className="h-6 w-6 fill-current" /> Play
              </button>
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

      {phase === 'paused' && (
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
              <Link to="/solo" className="vt-stage-tile">
                <LogOut className="h-5 w-5" /> Quit
              </Link>
            </div>
            <div ref={setStyleSlot} className="vt-stage-style-slot" />
            <div className="space-y-3 rounded-2xl bg-black/25 p-4">
              <Switch label="Sound" checked={sfxEnabled} onChange={setSound} />
              <Switch label="Music" checked={music && sfxEnabled} disabled={!sfxEnabled} onChange={(v) => setStagePrefs({ music: v })} />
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
            newBest={outcome?.isNewBest}
            xp={outcome ? { before: outcome.xpBefore, after: outcome.xpAfter } : undefined}
            streak={result.kind === 'win' ? record?.streak : undefined}
            celebrate={false}
            onPlayAgain={startFresh}
            playAgainLabel={result.kind === 'loss' ? 'Rematch' : 'Play again'}
            onChangeSetup={setup ? openSetup : undefined}
            secondaryLinkTo="/solo"
            secondaryLinkLabel="All games"
          />
        </div>
      )}
    </>
  );
};
