import { newerGame } from './newerGame';
import { create } from 'zustand';
import { ApiClientError } from '@vinodam/api-client';
import { audioManager } from '@vinodam/audio';
import {
  buildThemeCssVars,
  DEFAULT_USER_PREFERENCES,
  normalizeThemeId,
  resolveEffectiveAppearance,
  resolveThemeDefinition,
} from '@vinodam/config';
import { createVinodamSocket, type VinodamSocket } from '@vinodam/multiplayer';
import type {
  GameResultDto,
  GenericGameStateDto,
  JaldiGameStateDto,
  PlayerSessionDto,
  ReactionPayload,
  RoomDto,
  UserPreferences,
} from '@vinodam/shared-types';
import { loadLocalPreferences, saveLocalPreferences } from '@vinodam/storage';
import { apiClient, SOCKET_URL } from '../lib/env';

const TOKEN_KEY = 'vt_session_token';
const PREFS_KEY = 'vt_prefs_v1';

/** Saved settings may be from an older version: fill the gaps and swap a retired theme for a current one */
function completePreferences(saved: Partial<UserPreferences>): UserPreferences {
  return { ...DEFAULT_USER_PREFERENCES, ...saved, theme: normalizeThemeId(saved.theme) };
}

function readSyncPreferences(): UserPreferences {
  if (typeof localStorage === 'undefined') return DEFAULT_USER_PREFERENCES;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    return completePreferences(JSON.parse(raw) as Partial<UserPreferences>);
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

interface AppState {
  session: PlayerSessionDto | null;
  token: string | null;
  sessionChecked: boolean;
  preferences: UserPreferences;
  socket: VinodamSocket | null;
  connectionStatus: 'disconnected' | 'connecting' | 'connected';
  room: RoomDto | null;
  jaldiState: JaldiGameStateDto | null;
  genericGameState: GenericGameStateDto | null;
  lastResult: GameResultDto | null;
  reactions: ReactionPayload[];
  toasts: ToastItem[];
  online: boolean;
  gameFullscreen: boolean;
  installPrompt: BeforeInstallPromptEvent | null;
  celebrationTick: number;

  hydrate: () => Promise<void>;
  setPreferences: (patch: Partial<UserPreferences>) => void;
  triggerCelebration: () => void;
  ensureGuestSession: (nickname: string, avatarId: string) => Promise<PlayerSessionDto>;
  /** Use the session the server just opened, with the settings that belong to it */
  adoptSession: (opened: { session: PlayerSessionDto; token: string }) => void;
  dropSession: () => void;
  logout: () => Promise<void>;
  connectSocket: () => VinodamSocket;
  setRoom: (room: RoomDto | null) => void;
  setJaldiState: (state: JaldiGameStateDto | null) => void;
  setGenericGameState: (state: GenericGameStateDto | null) => void;
  setLastResult: (res: GameResultDto | null) => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  setInstallPrompt: (e: BeforeInstallPromptEvent | null) => void;
  setOnline: (v: boolean) => void;
  setGameFullscreen: (v: boolean) => void;
}

const INDIC_FONT_MAP: Record<string, string> = {
  ta: 'family=Noto+Sans+Tamil:wght@400;600;700',
  kn: 'family=Noto+Sans+Kannada:wght@400;600;700',
  ml: 'family=Noto+Sans+Malayalam:wght@400;600;700',
  bn: 'family=Noto+Sans+Bengali:wght@400;600;700',
  gu: 'family=Noto+Sans+Gujarati:wght@400;600;700',
  pa: 'family=Noto+Sans+Gurmukhi:wght@400;600;700',
  or: 'family=Noto+Sans+Oriya:wght@400;600;700',
};

function ensureGoogleFontLink(id: string, query: string | undefined) {
  if (typeof document === 'undefined' || !query) return;
  const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  const existing = document.getElementById(id) as HTMLLinkElement | null;
  if (existing) {
    if (existing.href !== href) existing.href = href;
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function applyPrefsToDom(rawPrefs: UserPreferences) {
  const prefs: UserPreferences = { ...DEFAULT_USER_PREFERENCES, ...rawPrefs };
  if (typeof document === 'undefined') return;
  const prefersDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const appearance = resolveEffectiveAppearance(prefs.theme, prefs.appearance, prefersDark);
  const def = resolveThemeDefinition(prefs.theme);
  const vars = buildThemeCssVars(prefs.theme, appearance, {
    customPrimary: prefs.customPrimary,
    customAccent: prefs.customAccent,
    fontOverride: prefs.fontOverride,
  });

  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-appearance', appearance);
  root.setAttribute('data-pattern', def.surfacePattern);
  root.setAttribute('data-anim', prefs.reducedMotion ? 'off' : prefs.animationIntensity);
  root.setAttribute('data-large-text', String(prefs.largeText));
  root.setAttribute('data-reduced-motion', String(prefs.reducedMotion));
  root.lang = prefs.locale;
  const scale = Math.max(0.9, Math.min(1.2, prefs.fontScale ?? 1));
  root.style.fontSize = prefs.largeText ? `${Math.round(18 * scale)}px` : `${Math.round(16 * scale)}px`;

  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--vt-surface']!);

  // Persist lightweight synchronous boot snapshot so initial load never flashes wrong theme
  try {
    localStorage.setItem(
      'vt_theme_boot',
      JSON.stringify({
        theme: prefs.theme,
        appearance,
        pattern: def.surfacePattern,
        anim: prefs.reducedMotion ? 'off' : prefs.animationIntensity,
        fontScale: prefs.largeText ? 1.12 * scale : scale,
        vars,
      }),
    );
  } catch {
    // ignore quota errors
  }

  // Lazy-load theme display fonts and selected Indian language script font
  ensureGoogleFontLink('vt-theme-font', def.fonts.googleFontsQuery);
  ensureGoogleFontLink('vt-indic-font', INDIC_FONT_MAP[prefs.locale]);

  audioManager.configure({
    sfxEnabled: prefs.sfxEnabled,
    voiceEnabled: prefs.voiceEnabled,
    voiceRate: prefs.voiceRate ?? 0.95,
    volume: prefs.volume,
    locale: prefs.locale,
  });
}

let preferenceTimer: ReturnType<typeof setTimeout> | undefined;

function keepPreferences(prefs: UserPreferences) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
  applyPrefsToDom(prefs);
  void saveLocalPreferences(prefs);
}

export const useAppStore = create<AppState>((set, get) => ({
  session: null,
  token: typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null,
  sessionChecked: false,
  preferences: readSyncPreferences(),
  socket: null,
  connectionStatus: 'disconnected',
  room: null,
  jaldiState: null,
  genericGameState: null,
  lastResult: null,
  reactions: [],
  toasts: [],
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  gameFullscreen: false,
  installPrompt: null,
  celebrationTick: 0,

  async hydrate() {
    const syncPrefs = readSyncPreferences();
    set({ preferences: syncPrefs });
    applyPrefsToDom(syncPrefs);
    const saved = await loadLocalPreferences();
    if (saved && typeof localStorage !== 'undefined' && !localStorage.getItem(PREFS_KEY)) {
      const merged = completePreferences(saved);
      set({ preferences: merged });
      applyPrefsToDom(merged);
    }

    const token = typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    if (!token) {
      // Gently warm up remote backend on first visit (never blocks UI or errors on static-only preview)
      if (import.meta.env.VITE_API_URL) {
        void apiClient.getHealth().catch(() => {});
      }
      set({ session: null, sessionChecked: true });
      return;
    }
    apiClient.setToken(token);
    try {
      const session = await apiClient.getSession();
      set({ session, token, sessionChecked: true });
      get().connectSocket();
    } catch (err) {
      // Only the server can end a session. Without a connection it is still good.
      if (err instanceof ApiClientError && err.status === 401) get().dropSession();
      set({ sessionChecked: true });
    }
  },

  adoptSession({ session, token }) {
    localStorage.setItem(TOKEN_KEY, token);
    apiClient.setToken(token);
    // The old connection still speaks for whoever was here before
    get().socket?.disconnect();
    set({ session, token, sessionChecked: true, socket: null });
    if (session.preferences) {
      const own = completePreferences(session.preferences);
      set({ preferences: own });
      keepPreferences(own);
    }
    get().connectSocket();
  },

  dropSession() {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
    apiClient.setToken(null);
    get().socket?.disconnect();
    set({ session: null, token: null, socket: null, room: null, jaldiState: null, genericGameState: null, connectionStatus: 'disconnected' });
  },

  setPreferences(patch) {
    const next = { ...get().preferences, ...patch };
    set({ preferences: next });
    keepPreferences(next);
    if (get().session) {
      // A slider sends many changes: only where it comes to rest matters
      clearTimeout(preferenceTimer);
      preferenceTimer = setTimeout(() => void apiClient.updateProfile({ preferences: next }).catch(() => {}), 600);
    }
  },

  async ensureGuestSession(nickname, avatarId) {
    const prefs = get().preferences;
    const { session, token } = await apiClient.createGuestSession({
      nickname,
      avatarId,
      preferences: prefs,
    });
    get().adoptSession({ session, token });
    return session;
  },

  async logout() {
    clearTimeout(preferenceTimer);
    await apiClient.logout().catch(() => {});
    get().dropSession();
  },

  connectSocket() {
    const existing = get().socket;
    if (existing) return existing;
    const sock = createVinodamSocket(SOCKET_URL, get().token);
    set({ socket: sock, connectionStatus: 'connecting' });

    sock.on('connect', () => {
      set({ connectionStatus: 'connected' });
      const activeRoom = get().room;
      if (activeRoom) {
        sock.emit('room:reconnect', { roomCode: activeRoom.roomCode }, (res) => {
          if (res.ok) {
            set({ room: res.data.room });
            if (res.data.game && 'drawnNumbers' in res.data.game) {
              set({ jaldiState: res.data.game as JaldiGameStateDto });
            } else if (res.data.game) {
              get().setGenericGameState(res.data.game as GenericGameStateDto);
            }
          }
        });
      }
    });
    sock.on('disconnect', () => set({ connectionStatus: 'disconnected' }));
    sock.on('room:update', (room) => {
      if (room.status === 'CLOSED') {
        if (get().room?.roomCode === room.roomCode) get().pushToast('This room has been closed.', 'warning');
        set({ room: null, genericGameState: null, jaldiState: null });
        return;
      }
      set({ room });
    });
    sock.on('game:state', (st) => {
      if ('drawnNumbers' in st) set({ jaldiState: st as JaldiGameStateDto });
      else get().setGenericGameState(st as GenericGameStateDto);
    });
    sock.on('jaldi:number-called', (payload) => {
      const cur = get().jaldiState;
      if (cur && cur.gameId === payload.gameId) {
        audioManager.announceNumber(payload.number, cur.voiceLocale);
      }
    });
    sock.on('jaldi:winner', () => {
      audioManager.playSfx('winner');
      get().triggerCelebration();
    });
    sock.on('game:complete', (res) => {
      audioManager.playSfx('complete');
      get().triggerCelebration();
      set((s) => ({
        lastResult: res,
        jaldiState:
          s.jaldiState && s.jaldiState.gameId === res.gameId
            ? { ...s.jaldiState, status: res.status }
            : s.jaldiState,
      }));
      get().pushToast('🎉 Game Over! Opening results...', 'success');
    });
    sock.on('game:cancel', (payload) => {
      get().pushToast(`Game cancelled. Refunded ${payload.refundedCoins} coin(s).`, 'info');
    });
    sock.on('room:reaction', (r) => {
      set((s) => ({ reactions: [...s.reactions.slice(-5), r] }));
      setTimeout(() => {
        set((s) => ({ reactions: s.reactions.filter((x) => x.timestamp !== r.timestamp || x.playerId !== r.playerId) }));
      }, 2800);
    });
    sock.on('coin:balance', ({ accounts }) => {
      set((s) => {
        if (!s.room) return s;
        const map = new Map(accounts.map((a) => [a.playerId, a]));
        return {
          room: {
            ...s.room,
            players: s.room.players.map((p) => {
              const acc = map.get(p.playerId);
              return acc ? { ...p, coinBalance: acc.balance, reservedCoins: acc.reserved } : p;
            }),
          },
        };
      });
    });

    return sock;
  },

  setRoom: (room) => set({ room }),
  setJaldiState: (jaldiState) => set({ jaldiState }),
  setGenericGameState: (genericGameState) => set((s) => ({ genericGameState: newerGame(s.genericGameState, genericGameState) })),
  setLastResult: (lastResult) => set({ lastResult }),

  pushToast(message, tone = 'info') {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => get().dismissToast(id), 4500);
  },
  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  setInstallPrompt: (installPrompt) => set({ installPrompt }),
  setOnline: (online) => set({ online }),
  setGameFullscreen: (gameFullscreen) => set({ gameFullscreen }),
  triggerCelebration: () => set((s) => ({ celebrationTick: s.celebrationTick + 1 })),
}));
