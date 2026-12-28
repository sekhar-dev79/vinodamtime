import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, CloudOff, Download, Trash2, WifiOff } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import {
  clearAllLocalOfflineData,
  listLocalGameHistory,
  listPreparedOfflineGames,
  markGamePreparedOffline,
  type LocalGameHistoryRecord,
} from '@vinodam/storage';
import { Avatar, AvatarPicker, Badge, Button, Card, Input } from '@vinodam/ui';
import { GuestOnboardingCard } from '../components/GuestOnboardingCard';
import { ThemeStudioPanel } from '../components/ThemeStudioPanel';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

export const OfflinePage: React.FC = () => {
  const [prepared, setPrepared] = useState<string[]>([]);
  const online = useAppStore((s) => s.online);
  const pushToast = useAppStore((s) => s.pushToast);

  useEffect(() => {
    void listPreparedOfflineGames().then((items) => setPrepared(items.map((x) => x.gameId)));
  }, []);

  const offlineGames = GAME_CATALOG.filter((g) => g.status === 'available' && g.offlineCapable);
  const onlineOnlyGames = GAME_CATALOG.filter((g) => g.status === 'available' && !g.offlineCapable);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Offline Games Hub</h1>
          <p className="text-sm text-[var(--vt-fg-muted)]">
            Only supported single-device & solo games work offline. Live multiplayer rooms always need internet.
          </p>
        </div>
        <Badge tone={online ? 'success' : 'warning'}>{online ? 'Online' : 'Offline Mode'}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {offlineGames.map((g) => {
          const isSaved = prepared.includes(g.id);
          return (
            <Card key={g.id} className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <h2 className="font-display text-lg font-bold">{g.name}</h2>
                <Badge tone="success"><WifiOff className="h-3 w-3" /> Ready</Badge>
              </div>
              <p className="text-sm text-[var(--vt-fg-muted)] flex-1">{g.shortDescription}</p>
              <div className="flex gap-2">
                <Link to={`/solo/${g.id}`} className="flex-1">
                  <Button size="sm" className="w-full">Play</Button>
                </Link>
                <Button
                  size="sm"
                  variant={isSaved ? 'secondary' : 'outline'}
                  onClick={async () => {
                    await markGamePreparedOffline(g.id);
                    setPrepared((p) => (p.includes(g.id) ? p : [...p, g.id]));
                    pushToast(`${g.name} saved for quick offline access.`, 'success');
                  }}
                >
                  {isSaved ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Download className="h-4 w-4" />}
                  {isSaved ? 'Cached' : 'Save'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {onlineOnlyGames.length > 0 && (
        <Card className="p-4 text-sm text-[var(--vt-fg-muted)]">
          Online-only games require an active internet connection.
        </Card>
      )}
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const session = useAppStore((s) => s.session);
  const logout = useAppStore((s) => s.logout);
  const pushToast = useAppStore((s) => s.pushToast);
  const [nickname, setNickname] = useState(session?.nickname ?? '');
  const [avatarId, setAvatarId] = useState(session?.avatarId ?? 'sakura-idol');

  useEffect(() => {
    if (session) {
      setNickname(session.nickname);
      setAvatarId(session.avatarId);
    }
  }, [session]);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <GuestOnboardingCard title="Create Your Guest Profile" submitLabel="Save Profile" onComplete={() => {}} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8 space-y-6">
      <Card className="p-6 flex items-center gap-4">
        <Avatar avatarId={session.avatarId} size="xl" />
        <div>
          <Badge tone="neutral">{session.isGuest ? 'Guest Player' : session.role}</Badge>
          <h1 className="font-display text-2xl font-extrabold mt-1">{session.nickname}</h1>
          <p className="text-xs font-mono text-[var(--vt-fg-muted)]">ID: {session.playerId}</p>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="font-display text-lg font-bold">Edit Profile</h2>
        <Input label="Display Nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} />
        <AvatarPicker value={avatarId} onChange={setAvatarId} />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              await apiClient.updateProfile({ nickname, avatarId });
              await useAppStore.getState().hydrate();
              pushToast('Profile updated!', 'success');
            }}
          >
            Save Changes
          </Button>
          <Link to="/history"><Button variant="outline">Game History</Button></Link>
          <Link to="/achievements"><Button variant="outline">Achievements</Button></Link>
          <Button variant="ghost" className="text-[#DC2626]" onClick={() => void logout()}>Sign Out Guest Session</Button>
        </div>
      </Card>

      <Card className="p-5 space-y-2 text-sm text-[var(--vt-fg-muted)]">
        <h3 className="font-bold text-[var(--vt-fg)]">Optional Registered Account</h3>
        <p>
          Google Sign-In and passwordless email sign-in are completely optional and never improve winning probabilities. Configure <code>GOOGLE_CLIENT_ID</code> or <code>SMTP_URL</code> on the server to enable account linking.
        </p>
      </Card>
    </div>
  );
};

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<LocalGameHistoryRecord[]>([]);
  useEffect(() => {
    void listLocalGameHistory().then(setItems);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8 space-y-4">
      <h1 className="font-display text-3xl font-extrabold">Local Game History</h1>
      <p className="text-sm text-[var(--vt-fg-muted)]">Stored locally on this device using IndexedDB. Offline scores are never merged into competitive online rooms.</p>
      {items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--vt-fg-muted)]">
          No local games recorded yet. Try a Solo game!
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <Card key={it.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold">{it.gameName}</p>
                <p className="text-xs text-[var(--vt-fg-muted)]">{new Date(it.playedAt).toLocaleString()} · {it.mode}</p>
              </div>
              <Badge tone="neutral">{it.outcome}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const AchievementsPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-4">
    <h1 className="font-display text-3xl font-extrabold">Achievements</h1>
    <p className="text-sm text-[var(--vt-fg-muted)]">Non-monetary celebration badges earned through family fun (account sync arrives with optional accounts).</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[
        { name: 'First Party Host', desc: 'Create your first private family room.' },
        { name: 'Fairness Detective', desc: 'Independently verify a SHA-256 game proof.' },
        { name: 'Jaldi Five Champion', desc: 'Win a Full House in Jaldi Five.' },
        { name: 'Offline Explorer', desc: 'Complete a solo game without internet.' },
        { name: 'Memory Master', desc: 'Match all pairs in 14 moves or fewer.' },
        { name: 'Speedy Reflexes', desc: 'Average under 300ms in Reaction Battle.' },
      ].map((b) => (
        <Card key={b.name} className="p-4 flex items-start gap-3">
          <Award className="h-7 w-7 text-amber-500 shrink-0" />
          <div>
            <p className="font-bold">{b.name}</p>
            <p className="text-xs text-[var(--vt-fg-muted)]">{b.desc}</p>
          </div>
        </Card>
      ))}
    </div>
  </div>
);

export const SettingsPage: React.FC = () => {
  const pushToast = useAppStore((s) => s.pushToast);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold">Themes, Languages &amp; Accessibility</h1>
        <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
          26 distinct gaming themes (each with custom Light &amp; Dark palettes), 11 Indian languages, custom colors, typography, and voice controls.
        </p>
      </div>

      <Card className="p-5 sm:p-6 space-y-6">
        <ThemeStudioPanel />

        <div className="border-t border-[var(--vt-border)] pt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--vt-fg-muted)]">
            Preferences save locally on this device and sync to your session.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await clearAllLocalOfflineData();
              try { localStorage.removeItem('vt_theme_boot'); } catch { /* ignore */ }
              pushToast('Cleared local offline cache and history.', 'info');
            }}
          >
            <Trash2 className="h-4 w-4" /> Clear Local Offline Data
          </Button>
        </div>
      </Card>
    </div>
  );
};

export const OfflineStatusPage: React.FC = () => (
  <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
    <CloudOff className="h-14 w-14 mx-auto text-amber-600" />
    <h1 className="font-display text-3xl font-extrabold">You&apos;re Currently Offline</h1>
    <p className="text-sm text-[var(--vt-fg-muted)]">
      Live multiplayer rooms require internet connectivity. You can still play cached Solo & Same-Device games anytime.
    </p>
    <Link to="/offline"><Button>Open Offline Games</Button></Link>
  </div>
);
