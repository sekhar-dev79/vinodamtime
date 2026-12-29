import { useMemo } from 'react';
import { create } from 'zustand';
import { ApiClientError, type SignedIn } from '@vinodam/api-client';
import { applyPlay, emptyStats, localDay, variantKey } from '@vinodam/config';
import type { GameId, PlayDto, PlayerStatsDto, ProfileDto } from '@vinodam/shared-types';
import { apiClient } from '../lib/env';
import { beats, claimOldRecords, mergeRecords, oldRecords, type GameRecord, type GameRecords } from '../stage/records';
import { useAppStore } from './useAppStore';

const GUEST_KEY = 'vt_guest_progress_v1';
const PROFILE_KEY = 'vt_profile_v1';
const waitingKey = (username: string | null) => (username ? `vt_plays_waiting_v1:${username}` : 'vt_plays_waiting_v1');
/** Enough for a month of heavy play before signing up */
const MAX_WAITING = 400;

const read = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full: this visit still works, it just is not remembered
  }
};

const addPlay = (stats: PlayerStatsDto, play: PlayDto) => applyPlay(stats, play, localDay(play.playedAt, new Date().getTimezoneOffset()));

export interface PlayOutcome {
  record: GameRecord;
  isNewBest: boolean;
  /** XP before and after, for the result card */
  xpBefore: number;
  xpAfter: number;
}

interface ProgressState {
  /** The server's copy for whoever is signed in, kept so it also shows without a connection */
  profile: ProfileDto | null;
  guest: PlayerStatsDto;
  /** Finished games the server has not counted yet. A guest's wait until they sign up. */
  waiting: PlayDto[];
  /** Badges won and not shown yet */
  newBadges: string[];

  recordPlay: (play: Omit<PlayDto, 'id' | 'playedAt'>) => PlayOutcome;
  signedIn: (opened: SignedIn, opts: { isNew: boolean; bringGuestGames: boolean }) => Promise<void>;
  /** `waiting` is what is left to send, when the profile already counts the rest */
  setProfile: (profile: ProfileDto, waiting?: PlayDto[]) => void;
  /** Sends waiting games and fetches the server's count */
  sync: () => Promise<void>;
  /** `gone` when the account was just deleted, so there is nothing left to send games to */
  signOut: (gone?: boolean) => Promise<void>;
  badgeShown: () => void;
}

export const statsOf = (s: Pick<ProgressState, 'profile' | 'guest' | 'waiting'>): PlayerStatsDto =>
  s.profile ? s.waiting.reduce((stats, play) => addPlay(stats, play).stats, s.profile.stats) : s.guest;

const recordsOf = (s: Pick<ProgressState, 'profile' | 'guest' | 'waiting'>): GameRecords =>
  mergeRecords(oldRecords(s.profile?.account.username ?? null), statsOf(s).games);

const savedProfile = read<ProfileDto | null>(PROFILE_KEY, null);
let syncing: Promise<void> | null = null;

export const useProgress = create<ProgressState>((set, get) => ({
  profile: savedProfile,
  guest: read(GUEST_KEY, emptyStats()),
  waiting: read(waitingKey(savedProfile?.account.username ?? null), []),
  newBadges: [],

  recordPlay(finished) {
    const play: PlayDto = { ...finished, id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, playedAt: new Date().toISOString() };
    const before = get();
    const old = recordsOf(before)[play.gameId]?.best[variantKey(play.variant)];
    const { stats, earned } = addPlay(statsOf(before), play);
    const waiting = [...before.waiting, play].slice(-MAX_WAITING);
    write(waitingKey(before.profile?.account.username ?? null), waiting);
    if (!before.profile) write(GUEST_KEY, stats);
    set({ waiting, guest: before.profile ? before.guest : stats, newBadges: [...before.newBadges, ...earned] });
    if (before.profile) void get().sync();
    return {
      record: recordsOf(get())[play.gameId]!,
      // A first-ever score sets the bar. It only counts as a new best once there was one to beat.
      isNewBest: Boolean(play.score && old && beats(play.score, old)),
      xpBefore: statsOf(before).xp,
      xpAfter: stats.xp,
    };
  },

  async signedIn(opened, { isNew, bringGuestGames }) {
    const { username } = opened.profile.account;
    const guestGames = get().profile ? [] : get().waiting;
    const own = read<PlayDto[]>(waitingKey(username), []);
    const waiting = bringGuestGames ? [...own, ...guestGames] : own;
    write(waitingKey(username), waiting);
    write(PROFILE_KEY, opened.profile);
    if (bringGuestGames) {
      write(waitingKey(null), null);
      write(GUEST_KEY, null);
      set({ guest: emptyStats() });
      if (isNew) claimOldRecords(username);
    }
    set({ profile: opened.profile, waiting });
    useAppStore.getState().adoptSession(opened);
    await get().sync();
  },

  setProfile(profile, waiting) {
    const before = get();
    // Badges can also be won in a room, where the server is the one that counts
    const seen = before.profile?.account.username === profile.account.username ? statsOf(before).achievements : null;
    const fresh = seen ? Object.keys(profile.stats.achievements).filter((id) => !seen[id]) : [];
    write(PROFILE_KEY, profile);
    set({ profile, waiting: waiting ?? before.waiting, newBadges: [...before.newBadges, ...fresh.filter((id) => !before.newBadges.includes(id))] });
  },

  sync() {
    syncing ??= (async () => {
      try {
        for (;;) {
          const username = get().profile?.account.username;
          if (!username) return;
          if (!useAppStore.getState().token) return endSignIn();
          const batch = get().waiting.slice(0, 50);
          const profile = batch.length > 0 ? (await apiClient.sendPlays(batch)).profile : await apiClient.getProfile();
          if (get().profile?.account.username !== username) return;
          const sent = new Set(batch.map((p) => p.id));
          const waiting = get().waiting.filter((p) => !sent.has(p.id));
          write(waitingKey(username), waiting);
          get().setProfile(profile, waiting);
          if (waiting.length === 0) return;
        }
      } catch (err) {
        // Signed out elsewhere, or the account is gone. The games stay here until the next sign-in.
        if (err instanceof ApiClientError && (err.status === 401 || err.code === 'ACCOUNT_REQUIRED')) {
          useAppStore.getState().dropSession();
          endSignIn();
        }
      } finally {
        syncing = null;
      }
    })();
    return syncing;
  },

  async signOut(gone = false) {
    if (!gone && get().waiting.length > 0) await get().sync();
    await useAppStore.getState().logout();
    forget();
  },

  badgeShown: () => set((s) => ({ newBadges: s.newBadges.slice(1) })),
}));

/** Back to being a guest on this device */
function forget() {
  write(PROFILE_KEY, null);
  useProgress.setState({ profile: null, guest: read(GUEST_KEY, emptyStats()), waiting: read(waitingKey(null), []), newBadges: [] });
}

function endSignIn() {
  forget();
  useAppStore.getState().pushToast('You have been signed out. Sign in again to keep saving your progress.', 'warning');
}

// Games in a room are counted by the server, so ask it for the new totals once one ends
useAppStore.subscribe((s, prev) => {
  const ended =
    (s.genericGameState?.status === 'COMPLETED' && prev.genericGameState?.status === 'IN_PROGRESS') ||
    (s.lastResult !== null && s.lastResult.gameId !== prev.lastResult?.gameId);
  if (ended && useProgress.getState().profile) setTimeout(() => void useProgress.getState().sync(), 1500);
});

export const loadGameRecords = (): GameRecords => recordsOf(useProgress.getState());
export const loadGameRecord = (id: GameId): GameRecord | undefined => loadGameRecords()[id];

export function useStats(): PlayerStatsDto {
  const profile = useProgress((s) => s.profile);
  const guest = useProgress((s) => s.guest);
  const waiting = useProgress((s) => s.waiting);
  return useMemo(() => statsOf({ profile, guest, waiting }), [profile, guest, waiting]);
}

export function useGameRecords(): GameRecords {
  const stats = useStats();
  const username = useProgress((s) => s.profile?.account.username ?? null);
  return useMemo(() => mergeRecords(oldRecords(username), stats.games), [stats, username]);
}

/** Days in a row, as of today: a run that was not kept up is over even before the next game is played */
export function currentDayStreak(stats: PlayerStatsDto): number {
  const now = new Date().toISOString();
  const today = localDay(now, new Date().getTimezoneOffset());
  const yesterday = localDay(new Date(Date.now() - 86_400_000).toISOString(), new Date().getTimezoneOffset());
  return stats.days.last === today || stats.days.last === yesterday ? stats.days.current : 0;
}

export function playedToday(stats: PlayerStatsDto): boolean {
  return stats.days.last === localDay(new Date().toISOString(), new Date().getTimezoneOffset());
}
