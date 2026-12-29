import { create } from 'zustand';

interface StagePrefs {
  music: boolean;
  haptics: boolean;
  autoFullscreen: boolean;
}

interface StagePrefsStore extends StagePrefs {
  setStagePrefs: (patch: Partial<StagePrefs>) => void;
}

const KEY = 'vt_stage_prefs_v1';

function load(): StagePrefs {
  // Phones gain the most from hiding browser bars; on desktop it is one click (or F) away
  const touch = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const defaults: StagePrefs = { music: true, haptics: true, autoFullscreen: touch };
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<StagePrefs>) };
  } catch {
    return defaults;
  }
}

/** Device-local "game feel" preferences (music, vibration, full screen) */
export const useStagePrefs = create<StagePrefsStore>((set, get) => ({
  ...load(),
  setStagePrefs(patch) {
    set(patch);
    const { music, haptics, autoFullscreen } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ music, haptics, autoFullscreen }));
    } catch {
      // ignore storage errors
    }
  },
}));
