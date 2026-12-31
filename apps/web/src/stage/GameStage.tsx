import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { audioManager } from '@vinodam/audio';
import type { GameId } from '@vinodam/shared-types';
import { toggleAppFullscreen } from '../components/FullscreenGameButton';
import { useAppStore } from '../state/useAppStore';
import { countPlay } from '../lib/visits';
import { GameArena } from './GameArena';
import { GAME_SOUNDS } from './gameSounds';
import { GAME_MOODS, GAME_TRACK } from './moods';
import { useStagePrefs } from './useStagePrefs';

/** 'learn' shows a whole game being played, with the reasons */
export type StagePhase = 'title' | 'learn' | 'countdown' | 'playing' | 'paused' | 'over';

export interface StageContextValue {
  gameId: GameId;
  phase: StagePhase;
  /** True only while the match is live. Bots, timers and key handlers must wait for it. */
  active: boolean;
  /** Milliseconds of live play so far, excluding pauses */
  clockMs: () => number;
  /** Time that was already on the clock when this sitting began. It counts from the next fresh start. */
  headStart: () => number;
  setHeadStart: (ms: number) => void;
  play: (opts?: { fresh?: boolean }) => void;
  finishCountdown: () => void;
  pause: () => void;
  toTitle: () => void;
  learn: () => void;
  finish: () => void;
  toggleFullscreen: () => void;
  styleSlot: HTMLElement | null;
  setStyleSlot: (el: HTMLElement | null) => void;
}

const StageContext = createContext<StageContextValue | null>(null);

/** Null when a board is rendered outside the solo stage (online rooms) */
export const useOptionalStage = (): StageContextValue | null => useContext(StageContext);

/** Where a board's looks and options are drawn when it is played online, outside the solo stage */
export const StyleSlotContext = createContext<{ slot: HTMLElement | null } | null>(null);

/** Null when there is no menu to put options in, so they belong next to the board */
export function useStyleSlot(): { slot: HTMLElement | null } | null {
  const stage = useContext(StageContext);
  const online = useContext(StyleSlotContext);
  return stage ? { slot: stage.styleSlot } : online;
}

export function useStage(): StageContextValue {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useStage must be used inside <GameStage>');
  return stage;
}

/**
 * Board-level options (skins, auto-move, ...) live next to the board code but belong in the
 * title and pause menus while on stage. Outside the stage they render `inline`.
 */
export const StageOptions: React.FC<{ children: React.ReactNode; inline?: React.ReactNode }> = ({ children, inline = null }) => {
  const menu = useStyleSlot();
  if (!menu) return <>{inline}</>;
  return menu.slot ? createPortal(children, menu.slot) : null;
};

/** Going straight from one game to the next keeps full screen on */
let closing: ReturnType<typeof setTimeout> | undefined;

export const GameStage: React.FC<{ gameId: GameId; children: React.ReactNode }> = ({ gameId, children }) => {
  const mood = GAME_MOODS[gameId];
  const setGameFullscreen = useAppStore((s) => s.setGameFullscreen);
  const music = useStagePrefs((s) => s.music);
  const haptics = useStagePrefs((s) => s.haptics);
  const [phase, setPhase] = useState<StagePhase>('title');
  const [styleSlot, setStyleSlot] = useState<HTMLElement | null>(null);
  const clockRef = useRef<{ banked: number; startedAt: number | null }>({ banked: 0, startedAt: null });
  const ignoreFullscreenExitRef = useRef(false);
  const active = phase === 'playing';

  // Focus mode: hides site chrome and each board's inline option pills for as long as the stage is open
  useEffect(() => {
    clearTimeout(closing);
    setGameFullscreen(true);
    return () => {
      setGameFullscreen(false);
      closing = setTimeout(() => void toggleAppFullscreen(false), 250);
    };
  }, [setGameFullscreen]);

  useEffect(() => {
    audioManager.setHapticsEnabled(haptics);
  }, [haptics]);

  // Clock runs only while the match is live
  useEffect(() => {
    if (!active) return undefined;
    const clock = clockRef.current;
    clock.startedAt = performance.now();
    return () => {
      clock.banked += performance.now() - (clock.startedAt ?? performance.now());
      clock.startedAt = null;
    };
  }, [active]);

  const headRef = useRef(0);
  const headStart = useCallback(() => headRef.current, []);
  const setHeadStart = useCallback((ms: number) => { headRef.current = ms; if (clockRef.current.startedAt === null) clockRef.current.banked = ms; }, []);
  const clockMs = useCallback(() => {
    const { banked, startedAt } = clockRef.current;
    return banked + (startedAt === null ? 0 : performance.now() - startedAt);
  }, []);

  const musicVolume = useStagePrefs((s) => s.musicVolume);
  useEffect(() => audioManager.setMusicVolume(musicVolume), [musicVolume]);
  useEffect(() => audioManager.prepare(GAME_SOUNDS[gameId]), [gameId]);

  const musicOn = music && musicVolume > 0 && (phase === 'playing' || phase === 'countdown');
  useEffect(() => {
    if (!musicOn) return undefined;
    audioManager.startAmbience(mood.music, GAME_TRACK[gameId]);
    return () => audioManager.stopAmbience();
  }, [musicOn, mood, gameId]);

  // Leaving the app or full screen pauses the match instead of letting it run on unseen
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'countdown') return undefined;
    const pauseIfHidden = () => {
      if (document.hidden) setPhase('paused');
    };
    const pauseOnFullscreenExit = () => {
      if (document.fullscreenElement) return;
      if (!ignoreFullscreenExitRef.current) setPhase('paused');
      ignoreFullscreenExitRef.current = false;
    };
    document.addEventListener('visibilitychange', pauseIfHidden);
    document.addEventListener('fullscreenchange', pauseOnFullscreenExit);
    return () => {
      document.removeEventListener('visibilitychange', pauseIfHidden);
      document.removeEventListener('fullscreenchange', pauseOnFullscreenExit);
    };
  }, [phase]);

  // Long thinks (chess, sudoku) should not let the phone screen go dark
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return undefined;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      void lock?.release().catch(() => {});
    };
  }, [active]);

  const play = useCallback(
    ({ fresh = false }: { fresh?: boolean } = {}) => {
      audioManager.unlock();
      if (useStagePrefs.getState().autoFullscreen) void toggleAppFullscreen(true);
      if (fresh) {
        clockRef.current = { banked: headRef.current, startedAt: clockRef.current.startedAt === null ? null : performance.now() };
        audioManager.playSfx('whoosh');
        countPlay(gameId);
      }
      setPhase(fresh && mood.countdown ? 'countdown' : 'playing');
    },
    [mood.countdown, gameId],
  );
  const finishCountdown = useCallback(() => setPhase('playing'), []);
  const pause = useCallback(() => {
    audioManager.clearSpeechQueue();
    setPhase('paused');
  }, []);
  const toTitle = useCallback(() => setPhase('title'), []);
  const learn = useCallback(() => {
    audioManager.unlock();
    setPhase('learn');
  }, []);
  const finish = useCallback(() => setPhase('over'), []);
  const toggleFullscreen = useCallback(() => {
    // Chosen from the HUD, so shrinking the window should not interrupt the match
    ignoreFullscreenExitRef.current = Boolean(document.fullscreenElement);
    void toggleAppFullscreen(!document.fullscreenElement);
  }, []);

  const value = useMemo<StageContextValue>(
    () => ({ gameId, phase, active, clockMs, headStart, setHeadStart, play, finishCountdown, pause, toTitle, learn, finish, toggleFullscreen, styleSlot, setStyleSlot }),
    [gameId, phase, active, clockMs, headStart, setHeadStart, play, finishCountdown, pause, toTitle, learn, finish, toggleFullscreen, styleSlot],
  );

  return (
    <StageContext.Provider value={value}>
      <GameArena gameId={gameId} className="vt-stage">
        {children}
      </GameArena>
    </StageContext.Provider>
  );
};
