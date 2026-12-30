import { create } from 'zustand';
import { GAME_CATALOG } from '@vinodam/config';
import type { GameId } from '@vinodam/shared-types';
import { apiClient } from '../lib/env';
import { useProgress } from './useProgress';

const KEY = 'vt_favorites_v1';
interface Kept {
  list: GameId[];
  /** Whose hearts these are, or null for a guest's */
  owner: string | null;
  /** Changed here and not saved to the account yet */
  dirty: boolean;
}
const read = (): Kept => {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null;
    return { list: (Array.isArray(k?.list) ? k.list : []).filter((id) => GAME_CATALOG.some((g) => g.id === id)), owner: k?.owner ?? null, dirty: Boolean(k?.dirty) };
  } catch {
    return { list: [], owner: null, dirty: false };
  }
};

/** Games with a heart, the newest first. A guest's stay on this device until they sign in, and then join the account's. */
export const useFavorites = create<Kept & { toggle: (id: GameId) => boolean }>((_set, get) => ({
  ...read(),
  toggle(id) {
    const { list } = get();
    const on = !list.includes(id);
    keep({ list: on ? [id, ...list] : list.filter((x) => x !== id), dirty: true });
    save(500);
    return on;
  },
}));

function keep(patch: Partial<Kept>): void {
  useFavorites.setState(patch);
  const { list, owner, dirty } = useFavorites.getState();
  try { localStorage.setItem(KEY, JSON.stringify({ list, owner, dirty })); } catch { /* this visit still works */ }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Several hearts in a row are sent once. Without a connection they wait for the next time the profile arrives. */
function save(wait: number): void {
  clearTimeout(timer);
  const owner = useProgress.getState().profile?.account.username;
  if (!owner) return;
  timer = setTimeout(() => {
    const sent = useFavorites.getState().list;
    apiClient.updateAccount({ favoriteGames: sent }).then((profile) => {
      if (useProgress.getState().profile?.account.username !== owner) return;
      if (useFavorites.getState().list === sent) keep({ dirty: false });
      useProgress.getState().setProfile(profile);
    }).catch(() => {});
  }, wait);
}

const follow = () => {
  const account = useProgress.getState().profile?.account;
  const { list, owner, dirty } = useFavorites.getState();
  if (!account) {
    // Signing out leaves nothing of the account behind on a shared phone
    if (owner !== null) keep({ list: [], owner: null, dirty: false });
    return;
  }
  // A server that does not know hearts yet has nothing to say about them
  if (!account.favoriteGames) return;
  const theirs = account.favoriteGames;
  if (owner !== account.username) {
    const mine = owner === null ? list.filter((id) => !theirs.includes(id)) : [];
    keep({ list: [...mine, ...theirs], owner: account.username, dirty: mine.length > 0 });
    if (mine.length > 0) save(0);
  } else if (dirty) save(1500);
  else if (theirs.join() !== list.join()) keep({ list: theirs });
};
useProgress.subscribe((s, was) => { if (s.profile !== was.profile) follow(); });
follow();
