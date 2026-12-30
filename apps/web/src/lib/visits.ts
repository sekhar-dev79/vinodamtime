import type { GameId } from '@vinodam/shared-types';
import { API_URL } from './env';

/** Pages are counted by kind, so no room code, username or game id ever leaves in a page name */
export function pageKind(path: string): string {
  const [first = '', second] = path.split('/').filter(Boolean);
  if (!first) return 'home';
  if (first === 'solo') return second ? 'playing' : 'games';
  if (first === 'games') return second ? 'game-info' : 'games';
  if (first === 'rooms' || first === 'join') return second === 'create' ? 'create-room' : second === 'join' || first === 'join' ? 'join-room' : 'room';
  if (first === 'players') return 'player';
  const known = ['ranks', 'badges', 'profile', 'history', 'settings', 'signup', 'login', 'stats', 'about', 'how-to-play', 'faq', 'help', 'fairness', 'fair-play', 'privacy', 'terms', 'contact', 'offline', 'results', 'spectate'];
  return known.includes(first) ? first : 'other';
}
export const PAGE_NAMES: Record<string, string> = {
  home: 'Home', games: 'All games', playing: 'Playing a game', 'game-info': 'Game rules', 'create-room': 'Create a room', 'join-room': 'Join a room', room: 'In a room',
  ranks: 'Ranks', badges: 'Badges', profile: 'Profile', player: 'Player pages', history: 'History', settings: 'Settings', signup: 'Create a player', login: 'Sign in', stats: 'Site numbers',
  about: 'About', 'how-to-play': 'How to play', faq: 'Questions', help: 'Help', fairness: 'Check a game', 'fair-play': 'Fair play', privacy: 'Privacy', terms: 'Terms', contact: 'Contact',
  offline: 'Without internet', results: 'Results', spectate: 'Watching', other: 'Other pages',
};

const askedNotTo = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.doNotTrack === '1' || n.globalPrivacyControl === true;
};

function send(body: object): void {
  if (!navigator.onLine || askedNotTo()) return;
  const wide = Math.min(window.screen.width, window.screen.height);
  const device = !window.matchMedia('(pointer: coarse)').matches ? 'computer' : wide < 600 ? 'phone' : 'tablet';
  // Nothing on the page waits for this, and nothing breaks without it
  void fetch(`${API_URL}/visits`, { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, device }) }).catch(() => {});
}

let last = '';
export function countView(path: string): void {
  if (path === last || path.startsWith('/admin')) return;
  const first = last === '';
  last = path;
  send({ kind: 'view', page: pageKind(path), first });
}
export const countPlay = (game: GameId): void => send({ kind: 'play', game });
