import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { createVinodamSocket } from '@vinodam/multiplayer';
import type { SpectatorSnapshotDto } from '@vinodam/shared-types';
import { Badge, Card } from '@vinodam/ui';
import { TambolaBoard } from '../components/TambolaBoard';
import { NumberBall } from '../components/NumberBall';
import { FullscreenGameButton } from '../components/FullscreenGameButton';
import { apiClient, SOCKET_URL } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

/**
 * Read-only TV / Spectator display.
 * Receives public snapshots ONLY — ZERO session tokens, ZERO uncalled numbers.
 */
export const SpectatorPage: React.FC = () => {
  const { spectatorCode = '' } = useParams();
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [snap, setSnap] = useState<SpectatorSnapshotDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getSpectatorSnapshot(spectatorCode)
      .then((data) => active && setSnap(data))
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Spectator display unavailable.'));

    const sock = createVinodamSocket(SOCKET_URL, null);
    sock.auth = { spectator: true };
    sock.on('connect', () => {
      sock.emit('spectate:join', { spectatorCode }, (res) => {
        if (active && res.ok) setSnap(res.data);
      });
    });
    sock.on('spectate:update', (next) => {
      if (active) setSnap(next);
    });
    return () => {
      active = false;
      sock.disconnect();
    };
  }, [spectatorCode]);

  if (error) {
    return <div className="min-h-screen flex items-center justify-center p-6 text-lg font-semibold text-[#DC2626]">{error}</div>;
  }
  if (!snap) {
    return <div className="min-h-screen flex items-center justify-center p-6 text-lg text-[var(--vt-fg-muted)]">Loading TV display...</div>;
  }

  return (
    <div className={gameFullscreen ? 'min-h-[100dvh] bg-[var(--vt-bg)] p-3 sm:p-6 pt-12 space-y-5' : 'min-h-screen bg-[var(--vt-bg)] p-4 sm:p-8 space-y-6'}>
      {gameFullscreen && <FullscreenGameButton />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-display text-xl font-extrabold text-[var(--vt-primary)]">VinodamTime Live Board</span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">{snap.roomName}</h1>
          <p className="text-sm text-[var(--vt-fg-muted)]">
            Room <strong className="font-mono">{snap.roomCode}</strong> · {snap.playerCount} players · {snap.totalTickets} tickets
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!gameFullscreen && <FullscreenGameButton compact />}
          <Badge tone="primary" className="text-sm px-3 py-1">{snap.status}</Badge>
          <NumberBall value={snap.currentNumber} size="xl" pulse />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <TambolaBoard drawnNumbers={snap.drawnNumbers} currentNumber={snap.currentNumber} tvMode />
        </div>
        <div className="lg:col-span-3 space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" /> Winners
            </h2>
            {snap.winners.length === 0 ? (
              <p className="text-sm text-[var(--vt-fg-muted)]">Waiting for first winner...</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {snap.winners.map((w, idx) => (
                  <li key={idx} className="rounded-lg bg-[var(--vt-bg)] p-2.5">
                    <p className="font-bold">{w.patternLabel}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      {w.playerNickname} · {w.rewardCoins} coins (#{w.drawIndex})
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {snap.fairnessMasterCommitment && (
            <Card className="p-4">
              <p className="text-xs font-bold text-[var(--vt-fg-muted)]">SHA-256 Commitment</p>
              <p className="mt-1 font-mono text-[10px] break-all">{snap.fairnessMasterCommitment}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
