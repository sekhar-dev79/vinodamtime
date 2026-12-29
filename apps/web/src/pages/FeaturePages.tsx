import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CloudOff, Download, WifiOff } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import { listPreparedOfflineGames, markGamePreparedOffline } from '@vinodam/storage';
import { Badge, Button, Card } from '@vinodam/ui';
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
          <h1 className="vt-heading text-3xl font-extrabold">Games without internet</h1>
          <p className="text-sm text-[var(--vt-fg-muted)]">
            These all run on your own device. Rooms with friends need a connection.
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
                <h2 className="vt-heading text-lg font-bold">{g.name}</h2>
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

export const OfflineStatusPage: React.FC = () => (
  <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
    <CloudOff className="h-14 w-14 mx-auto text-amber-600" />
    <h1 className="vt-heading text-3xl font-extrabold">You&apos;re Currently Offline</h1>
    <p className="text-sm text-[var(--vt-fg-muted)]">
      Live multiplayer rooms require internet connectivity. You can still play cached Solo & Same-Device games anytime.
    </p>
    <Link to="/offline"><Button>Open Offline Games</Button></Link>
  </div>
);
