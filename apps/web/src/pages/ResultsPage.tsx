import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, RotateCcw, Share2, ShieldCheck, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { emitWithAck } from '@vinodam/multiplayer';
import type { GameResultDto, RoomDto } from '@vinodam/shared-types';
import { Avatar, Badge, Button, Card, ErrorState } from '@vinodam/ui';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

export const ResultsPage: React.FC = () => {
  const { gameId = '' } = useParams();
  const navigate = useNavigate();
  const session = useAppStore((s) => s.session);
  const room = useAppStore((s) => s.room);
  const setRoom = useAppStore((s) => s.setRoom);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const pushToast = useAppStore((s) => s.pushToast);

  const [result, setResult] = useState<GameResultDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getGameResults(gameId)
      .then((res) => {
        setResult(res);
        triggerCelebration();
        audioManager.unlock();
        audioManager.playSfx(res.status === 'COMPLETED' ? 'winner' : 'complete');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Results not found.'));
  }, [gameId, triggerCelebration]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ErrorState title="Results Unavailable" message={error} />
      </div>
    );
  }
  if (!result) {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-center text-[var(--vt-fg-muted)]">Loading results...</div>;
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vinodamtime-${result.gameId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    const summary = `VinodamTime ${result.gameName} (${result.gameId}) — Winners: ${result.winners.map((w) => `${w.patternLabel}: ${w.playerNickname}`).join(', ') || 'None'}. Verify fairness: ${window.location.origin}/fairness/${result.gameId}`;
    if (navigator.share) {
      await navigator.share({ title: 'VinodamTime Results', text: summary }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(summary).catch(() => {});
      pushToast('Results summary copied!', 'success');
    }
  };

  const handlePlayAgain = async () => {
    if (!room || !session || room.hostPlayerId !== session.playerId) {
      navigate(`/rooms/${result.roomCode}`);
      return;
    }
    const sock = connectSocket();
    const updated = await emitWithAck<RoomDto>((cb) =>
      sock.emit('game:rematch', { roomCode: room.roomCode }, cb),
    );
    setRoom(updated);
    navigate(`/rooms/${room.roomCode}/configure`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <Card className="p-6 text-center space-y-3 border-2 border-[var(--vt-gold)]/50">
        <Trophy className="h-10 w-10 mx-auto text-amber-500" />
        <Badge tone={result.status === 'COMPLETED' ? 'success' : 'warning'}>{result.status}</Badge>
        <h1 className="font-display text-3xl font-extrabold">{result.gameName} Results</h1>
        <p className="text-xs font-mono text-[var(--vt-fg-muted)]">
          Game ID: {result.gameId} · Room {result.roomCode} · Duration {Math.round(result.durationMs / 1000)}s
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 text-center">
          <div className="rounded-xl bg-[var(--vt-bg)] p-3">
            <span className="text-xs text-[var(--vt-fg-muted)]">Players / Tickets</span>
            <p className="font-display text-xl font-bold">{result.totalPlayers} / {result.totalTickets}</p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-3">
            <span className="text-xs text-[var(--vt-fg-muted)]">Total Pool</span>
            <p className="font-display text-xl font-bold tabular-nums">{result.totalPool}c</p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-3">
            <span className="text-xs text-[var(--vt-fg-muted)]">Distributed</span>
            <p className="font-display text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{result.distributedCoins}c</p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-3">
            <span className="text-xs text-[var(--vt-fg-muted)]">Refunded</span>
            <p className="font-display text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{result.refundedCoins}c</p>
          </div>
        </div>
        <p className="text-xs text-[var(--vt-fg-muted)]">{result.unclaimedHandling}</p>

        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link to={`/fairness/${result.gameId}`}>
            <Button variant="accent"><ShieldCheck className="h-4 w-4" /> Verify Fairness</Button>
          </Link>
          <Button variant="primary" onClick={handlePlayAgain}><RotateCcw className="h-4 w-4" /> Play Again</Button>
          <Button variant="outline" onClick={handleShare}><Share2 className="h-4 w-4" /> Share</Button>
          <Button variant="outline" onClick={handleExport}><Download className="h-4 w-4" /> Export JSON</Button>
        </div>
      </Card>

      {/* Winners */}
      <Card className="p-5 space-y-3">
        <h2 className="font-display text-xl font-bold">Winners by Pattern</h2>
        {result.winners.length === 0 ? (
          <p className="text-sm text-[var(--vt-fg-muted)]">No winning claims were recorded.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {result.winners.map((w) => (
              <div key={w.claimId} className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3 flex items-center justify-between">
                <div>
                  <p className="font-bold">{w.patternLabel}</p>
                  <p className="text-xs text-[var(--vt-fg-muted)]">{w.playerNickname} · Draw #{w.drawIndex}</p>
                </div>
                <Badge tone="success">+{w.rewardCoins}c</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Player coin balances */}
      <Card className="p-5 overflow-x-auto">
        <h2 className="font-display text-xl font-bold mb-3">Player Balances Summary</h2>
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-left text-xs uppercase text-[var(--vt-fg-muted)] border-b border-[var(--vt-border)]">
            <tr>
              <th className="py-2">Player</th>
              <th className="py-2">Tickets</th>
              <th className="py-2 text-right">Start</th>
              <th className="py-2 text-right">Entry</th>
              <th className="py-2 text-right">Won</th>
              <th className="py-2 text-right">Refund</th>
              <th className="py-2 text-right">End</th>
            </tr>
          </thead>
          <tbody>
            {result.playerSummaries.map((p) => (
              <tr key={p.playerId} className="border-b border-[var(--vt-border)]/60">
                <td className="py-2.5 flex items-center gap-2 font-semibold">
                  <Avatar avatarId={p.avatarId} size="sm" />
                  {p.nickname}
                </td>
                <td className="py-2.5 tabular-nums">{p.ticketCount}</td>
                <td className="py-2.5 text-right tabular-nums">{p.startingBalance}</td>
                <td className="py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">-{p.entryPaid}</td>
                <td className="py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">+{p.wonCoins}</td>
                <td className="py-2.5 text-right tabular-nums">+{p.refundedCoins}</td>
                <td className="py-2.5 text-right font-bold tabular-nums">{p.endingBalance}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-[var(--vt-fg-muted)]">
          Duplicate draws prevented: {result.duplicateDraws} · Called numbers count: {result.calledNumbers.length}
        </p>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-lg font-bold mb-2">Called Number Sequence</h2>
        <div className="flex flex-wrap gap-1.5">
          {result.calledNumbers.map((n, idx) => (
            <span key={n} title={`Draw #${idx + 1}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] text-xs font-bold tabular-nums">
              {n}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
};
