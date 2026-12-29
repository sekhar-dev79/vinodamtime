import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { clearAllLocalOfflineData } from '@vinodam/storage';
import { Button, Card } from '@vinodam/ui';
import { SectionTitle } from '../components/PlayerBits';
import { MotionSettings, ReadingSettings, SoundSettings } from '../components/SettingsPanels';
import { ThemeGallery } from '../components/ThemeGallery';
import { useAppStore } from '../state/useAppStore';
import { useProgress } from '../state/useProgress';

export const SettingsPage: React.FC = () => {
  const pushToast = useAppStore((s) => s.pushToast);
  const username = useProgress((s) => s.profile?.account.username);
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:py-8">
      <div>
        <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">Settings</h1>
        <p className="mt-1 font-semibold">{username ? 'These follow your account to every device.' : 'These are kept in this browser.'}</p>
      </div>
      <section>
        <SectionTitle>Theme</SectionTitle>
        <Card className="p-4 sm:p-5"><ThemeGallery /></Card>
      </section>
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        <section>
          <SectionTitle>Sound</SectionTitle>
          <Card className="p-5"><SoundSettings /></Card>
        </section>
        <section>
          <SectionTitle>Reading</SectionTitle>
          <Card className="p-5"><ReadingSettings /></Card>
        </section>
        <section>
          <SectionTitle>Motion and tickets</SectionTitle>
          <Card className="p-5"><MotionSettings /></Card>
        </section>
      </div>
      <section>
        <SectionTitle>On this device</SectionTitle>
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-prose text-sm font-semibold text-[var(--vt-fg-muted)]">
            Clears the list of games finished in this browser. {username ? 'Everything saved in your account stays.' : 'Your level, wins and badges stay.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/offline"><Button variant="outline">Games without internet</Button></Link>
            <Button variant="outline" onClick={() => void clearAllLocalOfflineData().then(() => pushToast('History on this device is cleared.', 'info'))}>
              <Trash2 className="h-4 w-4" /> Clear history
            </Button>
          </div>
        </Card>
      </section>
    </div>
  );
};
