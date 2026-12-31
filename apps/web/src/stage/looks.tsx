import React, { useState } from 'react';
import { Palette, Volume2, VolumeX } from 'lucide-react';
import { create } from 'zustand';
import type { GameId } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { MusicIcon } from '../components/MusicIcon';
import { Swatches } from '../components/Swatches';
import { useAppStore } from '../state/useAppStore';
import type { GameMood } from './moods';
import { useStagePrefs } from './useStagePrefs';

/** Colours for the world around a board. The puzzle boards take their own colour from it too. */
export const BACKDROPS = [
  { id: 'own', label: 'Made for this game' },
  { id: 'ocean', label: 'Ocean', edge: '#031627', mid: '#0A3F66', glow: '#1B7FB4' },
  { id: 'forest', label: 'Forest', edge: '#04160D', mid: '#0F4329', glow: '#2B8A52' },
  { id: 'grape', label: 'Grape', edge: '#160726', mid: '#3F1A6B', glow: '#7A3DB8' },
  { id: 'rose', label: 'Rose', edge: '#22060F', mid: '#661835', glow: '#B63A63' },
  { id: 'sunset', label: 'Sunset', edge: '#230A05', mid: '#6E2A12', glow: '#C65A25' },
  { id: 'cocoa', label: 'Cocoa', edge: '#140C06', mid: '#432A18', glow: '#86582F' },
  { id: 'slate', label: 'Slate', edge: '#0B0E14', mid: '#29313F', glow: '#566275' },
  { id: 'night', label: 'Night', edge: '#020308', mid: '#0C1020', glow: '#232B4A' },
  { id: 'blocks', label: 'Block builder', edge: '#12200B', mid: '#3B5A24', glow: '#7DB84C', pattern: 'blocks' },
  { id: 'cave', label: 'Crystal cave', edge: '#0A0C11', mid: '#262D39', glow: '#2C7F8C', pattern: 'blocks' },
  { id: 'arcade', label: 'Retro arcade', edge: '#0A0420', mid: '#33136B', glow: '#8A2BE0', pattern: 'pixels' },
  { id: 'screen', label: 'Green screen', edge: '#010A05', mid: '#07361C', glow: '#13803F', pattern: 'pixels' },
] as const;
export type BackdropId = (typeof BACKDROPS)[number]['id'];

const KEY = 'vt_backdrops_v1';
interface Looks {
  chosen: Partial<Record<GameId, BackdropId>>;
  choose: (game: GameId, id: BackdropId) => void;
}
export const useLooks = create<Looks>((set, get) => ({
  chosen: (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Looks['chosen']; } catch { return {}; } })(),
  choose: (game, id) => {
    const chosen = { ...get().chosen, [game]: id };
    set({ chosen });
    try { localStorage.setItem(KEY, JSON.stringify(chosen)); } catch { /* storage may be closed */ }
  },
}));

export function withBackdrop(mood: GameMood, id: BackdropId | undefined): GameMood {
  const b = BACKDROPS.find((x) => x.id === id);
  return b && 'edge' in b ? { ...mood, edge: b.edge, mid: b.mid, glow: b.glow, ...('pattern' in b ? { pattern: b.pattern } : {}) } : mood;
}

export const BackdropPicker: React.FC<{ gameId: GameId; mood: GameMood; noun: string }> = ({ gameId, mood, noun }) => {
  const id = useLooks((s) => s.chosen[gameId]) ?? 'own';
  const choose = useLooks((s) => s.choose);
  return <Swatches label={noun} options={BACKDROPS.map((b) => ({ id: b.id, label: b.label, swatch: 'glow' in b ? b.glow : mood.glow }))} value={id} onChange={(v) => choose(gameId, v)} />;
};

/** The palette in the header: everything about how the game looks and sounds, changed while the board stays in view */
export function useLooksMenu() {
  const [open, setOpen] = useState(false);
  return {
    open,
    toggle: () => setOpen((o) => !o),
    /** For the board area: a touch on the board puts the menu away. The menu's own colours belong to the board too as far as
     *  React is concerned, so the touch has to be looked up on the page, or picking one would shut the menu first. */
    touched: (e: React.PointerEvent<HTMLElement>) => { if (open && e.currentTarget.contains(e.target as Node)) setOpen(false); },
  };
}
export const LooksIcon = <Palette className="h-5 w-5" />;

export const LooksMenu: React.FC<{ open: boolean; slot: (el: HTMLElement | null) => void; children: React.ReactNode }> = ({ open, slot, children }) => {
  const sfxEnabled = useAppStore((s) => s.preferences.sfxEnabled);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const { music, setStagePrefs } = useStagePrefs();
  const row = 'mt-2 flex h-11 w-full items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-bold hover:bg-white/20';
  return (
    // Always there, so a board can hand over its options before anyone opens it
    <div className={cn('vt-online-menu', !open && 'hidden')} role="group" aria-label="Colours and sound">
      <div ref={slot} className="space-y-3 empty:hidden" />
      <div className="mt-3 first:mt-0">{children}</div>
      <button type="button" aria-pressed={sfxEnabled} onClick={() => setPreferences({ sfxEnabled: !sfxEnabled })} className={cn(row, 'mt-3')}>
        {sfxEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />} {sfxEnabled ? 'Game sounds are on' : 'Game sounds are off'}
      </button>
      <button type="button" aria-pressed={music} onClick={() => setStagePrefs({ music: !music })} className={row}>
        <MusicIcon on={music} /> {music ? 'Music is on' : 'Music is off'}
      </button>
    </div>
  );
};
