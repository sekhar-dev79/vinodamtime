import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson,
  Handshake,
  Image as ImageIcon,
  RotateCcw,
  Share2,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { emitWithAck } from '@vinodam/multiplayer';
import type { GameResultDto, RoomDto } from '@vinodam/shared-types';
import { Avatar, Badge, Button, Card, cn, ErrorState } from '@vinodam/ui';
import { apiClient } from '../lib/env';
import {
  downloadJaldiResultPng,
  getJaldiResultNet,
  renderJaldiResultBlob,
  shareJaldiResultImage,
} from '../lib/renderJaldiResultImage';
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
  const [busyImage, setBusyImage] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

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

  const paymentMode = result.paymentMode ?? 'prepaid';
  const isFree = result.entryCoins <= 0 || result.totalPool <= 0;
  const isPostpaid = !isFree && paymentMode === 'postpaid';
  const transfers = result.settlementTransfers ?? [];
  const durationSec = Math.max(0, Math.round(result.durationMs / 1000));
  const durationLabel =
    durationSec >= 60 ? `${Math.floor(durationSec / 60)}m ${durationSec % 60}s` : `${durationSec}s`;
  const completedLabel = (() => {
    try {
      return new Date(result.completedAt).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return result.completedAt.slice(0, 16);
    }
  })();

  const sortedPlayers = result.playerSummaries
    .slice()
    .sort((a, b) => getJaldiResultNet(b) - getJaldiResultNet(a));

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vinodamtime-${result.gameId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareImage = async () => {
    setBusyImage(true);
    try {
      const outcome = await shareJaldiResultImage(result);
      pushToast(
        outcome === 'shared' ? 'Results poster shared!' : 'HD PNG poster downloaded — ready to share!',
        'success',
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to generate image.', 'error');
    } finally {
      setBusyImage(false);
    }
  };

  const handleDownloadImage = async () => {
    setBusyImage(true);
    try {
      await downloadJaldiResultPng(result);
      pushToast('HD results poster downloaded!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to generate image.', 'error');
    } finally {
      setBusyImage(false);
    }
  };

  const handlePreviewImage = async () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }
    setBusyImage(true);
    try {
      const blob = await renderJaldiResultBlob(result);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to preview image.', 'error');
    } finally {
      setBusyImage(false);
    }
  };

  const handleShareText = async () => {
    const settlementLine =
      isPostpaid && transfers.length > 0
        ? ` | Settle: ${transfers.map((t) => `${t.fromNickname}→${t.toNickname} ${t.amount}pts`).join(', ')}`
        : '';
    const summary = `VinodamTime ${result.gameName} (${isFree ? 'Free' : isPostpaid ? 'Post-Paid' : 'Pre-Paid'}) Room ${result.roomCode} — Winners: ${result.winners.map((w) => `${w.patternLabel}: ${w.playerNickname}`).join(', ') || 'None'}${settlementLine}. Verify fairness: ${window.location.origin}/fairness/${result.gameId}`;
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
    <div className="mx-auto max-w-4xl px-3 sm:px-4 py-5 sm:py-8 pb-24 space-y-4 sm:space-y-5 overflow-x-clip">
      {/* Hero Summary Card */}
      <Card className="p-4 sm:p-6 text-center space-y-3 border-2 border-[color-mix(in_srgb,var(--vt-accent)_50%,transparent)]">
        <Trophy className="h-10 w-10 mx-auto text-amber-500" />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge tone={result.status === 'COMPLETED' ? 'success' : 'warning'}>{result.status}</Badge>
          <Badge tone={isFree ? 'neutral' : isPostpaid ? 'primary' : 'success'}>
            {isFree ? 'FREE FUN MODE' : isPostpaid ? 'POST-PAID · Settle After' : 'PRE-PAID · Upfront Pool'}
          </Badge>
        </div>
        <h1 className="vt-heading text-2xl sm:text-3xl font-extrabold">{result.gameName} Results</h1>
        <p className="text-[11px] sm:text-xs font-mono text-[var(--vt-fg-muted)] break-all">
          Room {result.roomCode} · {completedLabel} · {durationLabel} · {result.calledNumbers.length}/90 called
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-center">
          <div className="rounded-xl bg-[var(--vt-bg)] p-2.5 sm:p-3 border border-[var(--vt-border)]">
            <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Players / Tkts</span>
            <p className="vt-heading text-lg sm:text-xl font-extrabold tabular-nums">{result.totalPlayers} / {result.totalTickets}</p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-2.5 sm:p-3 border border-[var(--vt-border)]">
            <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Per Ticket</span>
            <p className="vt-heading text-lg sm:text-xl font-extrabold tabular-nums text-[var(--vt-primary)]">
              {isFree ? 'Free' : `${result.entryCoins} pts`}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-2.5 sm:p-3 border border-[var(--vt-border)]">
            <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Total Pool</span>
            <p className="vt-heading text-lg sm:text-xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
              {isFree ? 'Fun' : `${result.totalPool} pts`}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--vt-bg)] p-2.5 sm:p-3 border border-[var(--vt-border)]">
            <span className="block text-[10px] sm:text-xs font-bold uppercase text-[var(--vt-fg-muted)]">Distributed</span>
            <p className="vt-heading text-lg sm:text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {isFree ? `${result.winners.length} wins` : `${result.distributedCoins} pts`}
            </p>
          </div>
        </div>
        <p className="text-[11px] sm:text-xs text-[var(--vt-fg-muted)]">
          {result.unclaimedHandling}
          {result.refundedCoins > 0 ? ` · Refunded/adjusted: ${result.refundedCoins} pts` : ''}
        </p>

        {/* Primary HD Poster Share Actions */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap justify-center gap-2 pt-2">
          <Button variant="primary" loading={busyImage} onClick={handleShareImage} className="w-full sm:w-auto">
            <Share2 className="h-4 w-4" /> Share Image
          </Button>
          <Button variant="accent" loading={busyImage} onClick={handleDownloadImage} className="w-full sm:w-auto">
            <Download className="h-4 w-4 shrink-0" /> Save HD PNG
          </Button>
          <Button variant="outline" loading={busyImage} onClick={handlePreviewImage} className="w-full sm:w-auto">
            {previewUrl ? <X className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
            {previewUrl ? 'Hide Poster' : 'Preview Poster'}
          </Button>
          <Button variant="primary" onClick={handlePlayAgain} className="w-full sm:w-auto">
            <RotateCcw className="h-4 w-4" /> Play Again
          </Button>
        </div>

        {/* Secondary links */}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Link to={`/fairness/${result.gameId}`}>
            <Button size="sm" variant="ghost"><ShieldCheck className="h-4 w-4" /> Verify Fairness</Button>
          </Link>
          <Button size="sm" variant="ghost" onClick={handleShareText}><Share2 className="h-4 w-4" /> Copy Summary</Button>
          <Button size="sm" variant="ghost" onClick={handleExportJson}><FileJson className="h-4 w-4" /> Export JSON</Button>
        </div>
      </Card>

      {/* Optional live poster preview */}
      {previewUrl && (
        <Card className="p-3 sm:p-4 space-y-2 border-2 border-[color-mix(in_srgb,var(--vt-primary)_40%,transparent)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--vt-fg-muted)]">
              High-Quality Shareable Poster Preview (1620px wide PNG)
            </p>
            <Button size="sm" variant="ghost" onClick={handlePreviewImage} aria-label="Close preview">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <img
            src={previewUrl}
            alt="VinodamTime Jaldi Five Results Poster"
            className="w-full max-w-xl mx-auto rounded-2xl border border-[var(--vt-border)] shadow-lg"
          />
        </Card>
      )}

      {/* Post-Paid Settlement Card: Who Gives to Whom! */}
      {!isFree && isPostpaid && (
        <Card className="p-4 sm:p-5 space-y-3 border-2 border-amber-500/60 bg-amber-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="vt-heading text-lg sm:text-xl font-extrabold flex items-center gap-2 text-amber-800 dark:text-amber-300">
              <Handshake className="h-5 w-5" />
              Post-Paid Settlement — Who Gives to Whom
            </h2>
            <Badge tone="warning">{transfers.length} transfer{transfers.length === 1 ? '' : 's'}</Badge>
          </div>
          {transfers.length === 0 ? (
            <p className="text-sm font-semibold text-[var(--vt-fg-muted)]">
              {result.status === 'CANCELLED'
                ? 'Game was cancelled — nobody owes any points.'
                : 'Everyone broke even — no transfers needed!'}
            </p>
          ) : (
            <ul className="space-y-2">
              {transfers.map((tr, idx) => (
                <li
                  key={`${tr.fromPlayerId}-${tr.toPlayerId}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-[var(--vt-surface)] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap text-sm sm:text-base font-extrabold">
                    <span className="text-rose-700 dark:text-rose-400 truncate max-w-[120px] sm:max-w-[200px]">{tr.fromNickname}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--vt-fg-muted)]" />
                    <span className="text-emerald-700 dark:text-emerald-400 truncate max-w-[120px] sm:max-w-[200px]">{tr.toNickname}</span>
                  </div>
                  <Badge tone="warning" className="tabular-nums text-sm shrink-0">{tr.amount} pts</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-[var(--vt-fg-muted)]">
            Minimal exact settlement calculated from each player&apos;s ticket total vs winnings. Friendly entertainment points only — VinodamTime does not process real-money payments.
          </p>
        </Card>
      )}

      {/* Pre-Paid Confirmation Strip */}
      {!isFree && !isPostpaid && (
        <Card className="p-3.5 sm:p-4 flex items-start gap-2.5 border border-emerald-500/50 bg-emerald-500/5">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-extrabold text-emerald-800 dark:text-emerald-300">Pre-Paid Settlement Complete</p>
            <p className="text-[var(--vt-fg-muted)]">
              Exact ticket amounts were collected upfront into the pool and automatically settled to winners.
            </p>
          </div>
        </Card>
      )}

      {/* Winners by Pattern */}
      <Card className="p-4 sm:p-5 space-y-3">
        <h2 className="vt-heading text-lg sm:text-xl font-extrabold">Winners by Pattern</h2>
        {result.winners.length === 0 ? (
          <p className="text-sm text-[var(--vt-fg-muted)]">No winning claims were recorded.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {result.winners.map((w) => (
              <div key={w.claimId} className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold truncate">{w.patternLabel}</p>
                  <p className="text-xs text-[var(--vt-fg-muted)] truncate">{w.playerNickname} · Draw #{w.drawIndex}</p>
                </div>
                <Badge tone="success" className="shrink-0 tabular-nums">
                  {isFree ? 'WIN' : `+${w.rewardCoins} pts`}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Player Investment / Won / Refund / Net Breakdown */}
      <Card className="p-4 sm:p-5 space-y-3">
        <h2 className="vt-heading text-lg sm:text-xl font-extrabold">
          Player Investment, Winnings &amp; Net (+/-)
        </h2>

        {/* Mobile-first compact stacked cards (zero horizontal overflow at 390px!) */}
        <ul className="space-y-2 sm:hidden">
          {sortedPlayers.map((p) => {
            const net = getJaldiResultNet(p);
            return (
              <li
                key={p.playerId}
                className="rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar avatarId={p.avatarId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold truncate">{p.nickname}</p>
                      <p className="text-[11px] text-[var(--vt-fg-muted)] tabular-nums">
                        {p.ticketCount} ticket{p.ticketCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-1 text-sm font-extrabold tabular-nums shrink-0',
                      net > 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : net < 0
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-[var(--vt-surface-muted)] text-[var(--vt-fg-muted)]',
                    )}
                  >
                    {net > 0 ? `+${net}` : net} pts
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-center text-[11px] pt-1 border-t border-[color-mix(in_srgb,var(--vt-border)_70%,transparent)] tabular-nums">
                  <div>
                    <span className="block text-[10px] uppercase text-[var(--vt-fg-muted)]">Put In</span>
                    <span className="font-bold text-amber-700 dark:text-amber-400">
                      {p.entryPaid > 0 ? `-${p.entryPaid}` : '0'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-[var(--vt-fg-muted)]">Won</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {p.wonCoins > 0 ? `+${p.wonCoins}` : '0'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-[var(--vt-fg-muted)]">Refund</span>
                    <span className="font-bold">
                      {p.refundedCoins > 0 ? `+${p.refundedCoins}` : '0'}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Tablet & Desktop full table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-[var(--vt-fg-muted)] border-b border-[var(--vt-border)]">
              <tr>
                <th className="py-2">Player</th>
                <th className="py-2 text-center">Tickets</th>
                <th className="py-2 text-right">Put In</th>
                <th className="py-2 text-right">Won</th>
                <th className="py-2 text-right">Refund</th>
                <th className="py-2 text-right">Net (+/-)</th>
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((p) => {
                const net = getJaldiResultNet(p);
                return (
                  <tr key={p.playerId} className="border-b border-[color-mix(in_srgb,var(--vt-border)_60%,transparent)]">
                    <td className="py-2.5 flex items-center gap-2 font-bold">
                      <Avatar avatarId={p.avatarId} size="sm" />
                      <span className="truncate">{p.nickname}</span>
                    </td>
                    <td className="py-2.5 text-center tabular-nums">{p.ticketCount}</td>
                    <td className="py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">
                      {p.entryPaid > 0 ? `-${p.entryPaid}` : '0'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                      {p.wonCoins > 0 ? `+${p.wonCoins}` : '0'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {p.refundedCoins > 0 ? `+${p.refundedCoins}` : '0'}
                    </td>
                    <td
                      className={cn(
                        'py-2.5 text-right font-extrabold tabular-nums',
                        net > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : net < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-[var(--vt-fg-muted)]',
                      )}
                    >
                      {net > 0 ? `+${net}` : net} pts
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] sm:text-xs text-[var(--vt-fg-muted)] tabular-nums">
          Game ID: <span className="font-mono">{result.gameId}</span> · Duplicate draws prevented: {result.duplicateDraws}
        </p>
      </Card>

      {/* Called Numbers Sequence */}
      <Card className="p-4 sm:p-5 space-y-2.5">
        <h2 className="vt-heading text-lg font-extrabold">
          Called Number Sequence ({result.calledNumbers.length}/90)
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {result.calledNumbers.map((n, idx) => (
            <span
              key={n}
              title={`Draw #${idx + 1}`}
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-extrabold tabular-nums',
                idx === result.calledNumbers.length - 1
                  ? 'border-amber-500 bg-amber-400 text-amber-950'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
              )}
            >
              {n}
            </span>
          ))}
        </div>
        <p className="text-[11px] font-mono text-[var(--vt-fg-muted)] break-all pt-1">
          Fairness SHA-256: {result.fairness.masterCommitment.slice(0, 32)}…
        </p>
      </Card>
    </div>
  );
};
