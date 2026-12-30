import React from 'react';
import { Volume2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { SUPPORTED_LOCALES_META, TICKET_THEMES } from '@vinodam/config';
import type { AnimationIntensity, FontOverride, Locale, TicketTheme } from '@vinodam/shared-types';
import { Button, Select, Switch } from '@vinodam/ui';
import { useStagePrefs } from '../stage/useStagePrefs';
import { useAppStore } from '../state/useAppStore';

const Slider: React.FC<{
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onDone?: () => void;
}> = ({ label, value, shown, onChange, onDone, ...range }) => (
  <label className="block">
    <span className="flex justify-between text-sm font-semibold">
      <span>{label}</span>
      <span className="tabular-nums text-[var(--vt-fg-muted)]">{shown}</span>
    </span>
    <input
      type="range"
      {...range}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerUp={onDone}
      onKeyUp={onDone}
      className="mt-1.5 h-8 w-full accent-[var(--vt-primary)]"
    />
  </label>
);

export const SoundSettings: React.FC = () => {
  const prefs = useAppStore((s) => s.preferences);
  const set = useAppStore((s) => s.setPreferences);
  const { music, musicVolume, haptics, setStagePrefs } = useStagePrefs();
  return (
    <div className="space-y-4">
      <Switch label="Game sounds" description="Dice, coins, pieces, buttons and results" checked={prefs.sfxEnabled} onChange={(v) => set({ sfxEnabled: v })} />
      <Slider
        label="Game sound volume"
        shown={`${Math.round(prefs.volume * 100)}%`}
        value={prefs.volume}
        min={0}
        max={1}
        step={0.05}
        onChange={(volume) => set({ volume })}
        onDone={() => audioManager.playSfx('coin')}
      />
      <Switch label="Background music" description="Every game has its own tune" checked={music} onChange={(v) => setStagePrefs({ music: v })} />
      <Slider label="Music volume" shown={`${Math.round(musicVolume * 100)}%`} value={musicVolume} min={0} max={1} step={0.05} onChange={(v) => setStagePrefs({ musicVolume: v })} />
      <Switch label="Vibration" description="On phones that support it" checked={haptics} onChange={(v) => setStagePrefs({ haptics: v })} />
      <Switch label="Voice calls numbers" description="In Jaldi Five, in your language" checked={prefs.voiceEnabled} onChange={(v) => set({ voiceEnabled: v })} />
      {prefs.voiceEnabled && (
        <>
          <Slider label="Voice speed" shown={`${prefs.voiceRate.toFixed(2)}×`} value={prefs.voiceRate} min={0.7} max={1.3} step={0.05} onChange={(voiceRate) => set({ voiceRate })} />
          <Button size="sm" variant="outline" onClick={() => audioManager.testVoice(prefs.locale)}>
            <Volume2 className="h-4 w-4" /> Hear the voice
          </Button>
        </>
      )}
    </div>
  );
};

export const ReadingSettings: React.FC = () => {
  const prefs = useAppStore((s) => s.preferences);
  const set = useAppStore((s) => s.setPreferences);
  return (
    <div className="space-y-4">
      <Select label="Language" value={prefs.locale} onChange={(e) => set({ locale: e.target.value as Locale })}>
        {SUPPORTED_LOCALES_META.map((l) => (
          <option key={l.code} value={l.code}>{l.nativeLabel} ({l.label})</option>
        ))}
      </Select>
      <Select label="Lettering" value={prefs.fontOverride} onChange={(e) => set({ fontOverride: e.target.value as FontOverride })}>
        <option value="theme">From the theme</option>
        <option value="rounded">Rounded</option>
        <option value="sans">Plain</option>
        <option value="classic">Bookish</option>
        <option value="mono">Typewriter</option>
      </Select>
      <Slider label="Text size" shown={`${Math.round(prefs.fontScale * 100)}%`} value={prefs.fontScale} min={0.9} max={1.2} step={0.05} onChange={(fontScale) => set({ fontScale })} />
      <Switch label="Extra large text" checked={prefs.largeText} onChange={(v) => set({ largeText: v })} />
      <Switch
        label="High contrast"
        description="Black, white and yellow, for the easiest reading"
        checked={prefs.theme === 'high-contrast'}
        onChange={(v) => set({ theme: v ? 'high-contrast' : 'comic-pop', appearance: v ? 'dark' : 'light' })}
      />
    </div>
  );
};

export const MotionSettings: React.FC = () => {
  const prefs = useAppStore((s) => s.preferences);
  const set = useAppStore((s) => s.setPreferences);
  const celebrate = useAppStore((s) => s.triggerCelebration);
  return (
    <div className="space-y-4">
      <Select label="Animation" value={prefs.animationIntensity} onChange={(e) => set({ animationIntensity: e.target.value as AnimationIntensity })}>
        <option value="full">Full</option>
        <option value="subtle">Gentle</option>
        <option value="off">Off</option>
      </Select>
      <Switch
        label="Confetti when you win"
        checked={prefs.celebrationsEnabled}
        onChange={(v) => {
          set({ celebrationsEnabled: v });
          if (v) celebrate();
        }}
      />
      <Select label="Jaldi Five ticket paper" value={prefs.ticketTheme} onChange={(e) => set({ ticketTheme: e.target.value as TicketTheme })}>
        {TICKET_THEMES.map((t) => (
          <option key={t.id} value={t.id}>{t.label}</option>
        ))}
      </Select>
    </div>
  );
};
