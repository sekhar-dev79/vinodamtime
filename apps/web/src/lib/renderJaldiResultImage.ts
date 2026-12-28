import type { GameResultDto } from '@vinodam/shared-types';

const POSTER_WIDTH = 1080;
const SCALE = 1.5; // 1620px crisp output PNG while keeping file size fast to share on mobile
const PAD = 48;
const INNER_W = POSTER_WIDTH - PAD * 2;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  font = '800 20px system-ui, -apple-system, sans-serif',
  padX = 16,
  height = 38,
): number {
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + padX * 2);
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, height, height / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + height / 2 + 1);
  return w;
}

function drawCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = '#FFFDF9'): void {
  ctx.save();
  ctx.shadowColor = 'rgba(10, 12, 30, 0.28)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 28);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 28);
  ctx.stroke();
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function getJaldiResultNet(p: GameResultDto['playerSummaries'][number]): number {
  return p.netCoins ?? p.wonCoins + p.refundedCoins - p.entryPaid;
}

export async function renderJaldiResultBlob(result: GameResultDto): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 900)),
    ]);
  }

  const paymentMode = result.paymentMode ?? 'prepaid';
  const isFree = result.entryCoins <= 0 || result.totalPool <= 0;
  const isPostpaid = !isFree && paymentMode === 'postpaid';
  const transfers = result.settlementTransfers ?? [];
  const durationSec = Math.max(0, Math.round(result.durationMs / 1000));
  const durationStr =
    durationSec >= 60 ? `${Math.floor(durationSec / 60)}m ${durationSec % 60}s` : `${durationSec}s`;

  // Compute exact dynamic height so nothing clips regardless of player/winner counts
  const headerH = 300;
  const kpiH = 128;

  const winnerRows = Math.max(1, Math.ceil(result.winners.length / 2));
  const winnersCardH = result.winners.length > 0 ? 84 + winnerRows * 92 + 24 : 136;

  const playerRowH = 56;
  const playersCardH = 126 + Math.max(1, result.playerSummaries.length) * playerRowH + 28;

  let settlementCardH = 0;
  if (!isFree) {
    if (isPostpaid) {
      settlementCardH =
        transfers.length > 0 ? 96 + transfers.length * 64 + 30 : 142;
    } else {
      settlementCardH = 124;
    }
  }

  const ballsPerRow = 15;
  const ballRows = result.calledNumbers.length > 0 ? Math.ceil(result.calledNumbers.length / ballsPerRow) : 1;
  const numbersCardH = 82 + ballRows * 52 + 28;
  const footerH = 108;

  const gap = 26;
  const totalHeight =
    PAD +
    headerH +
    gap +
    kpiH +
    gap +
    winnersCardH +
    gap +
    playersCardH +
    (settlementCardH > 0 ? gap + settlementCardH : 0) +
    gap +
    numbersCardH +
    gap +
    footerH +
    PAD;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(POSTER_WIDTH * SCALE);
  canvas.height = Math.round(totalHeight * SCALE);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image renderer.');
  }
  ctx.scale(SCALE, SCALE);

  // Rich festive royal backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, POSTER_WIDTH, totalHeight);
  bgGrad.addColorStop(0, '#131936');
  bgGrad.addColorStop(0.5, '#25184B');
  bgGrad.addColorStop(1, '#10213A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, POSTER_WIDTH, totalHeight);

  // Decorative soft radial glow at top
  const glow = ctx.createRadialGradient(POSTER_WIDTH / 2, 120, 40, POSTER_WIDTH / 2, 120, 560);
  glow.addColorStop(0, 'rgba(255, 204, 77, 0.25)');
  glow.addColorStop(0.6, 'rgba(139, 92, 246, 0.14)');
  glow.addColorStop(1, 'rgba(19, 25, 54, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, POSTER_WIDTH, 700);

  // Subtle celebratory confetti dots in header margins
  const confettiColors = ['#FACC15', '#34D399', '#F472B6', '#38BDF8', '#FB923C', '#C084FC'];
  for (let i = 0; i < 36; i++) {
    const cx = 36 + ((i * 297) % (POSTER_WIDTH - 72));
    const cy = 24 + ((i * 83) % 270);
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = confettiColors[i % confettiColors.length]!;
    ctx.translate(cx, cy);
    ctx.rotate((i * 0.7) % Math.PI);
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }

  let y = PAD;

  // --- HEADER ---
  ctx.save();
  const badgeGrad = ctx.createLinearGradient(POSTER_WIDTH / 2 - 42, y, POSTER_WIDTH / 2 + 42, y + 84);
  badgeGrad.addColorStop(0, '#FDE047');
  badgeGrad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = badgeGrad;
  ctx.beginPath();
  ctx.arc(POSTER_WIDTH / 2, y + 40, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#422006';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏆', POSTER_WIDTH / 2, y + 42);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('VINODAMTIME · వినోదం టైమ్', POSTER_WIDTH / 2, y + 96);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 48px system-ui, -apple-system, sans-serif';
  ctx.fillText('Jaldi Five Results', POSTER_WIDTH / 2, y + 132);

  // Badges centered
  const statusLabel = result.status === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED';
  const modeLabel = isFree ? 'FREE FUN MODE' : isPostpaid ? 'POST-PAID · SETTLE AFTER' : 'PRE-PAID · UPFRONT POOL';
  ctx.font = '800 18px system-ui, -apple-system, sans-serif';
  const sW = Math.ceil(ctx.measureText(statusLabel).width + 32);
  const mW = Math.ceil(ctx.measureText(modeLabel).width + 32);
  const pillsStartX = (POSTER_WIDTH - (sW + 14 + mW)) / 2;
  drawPill(
    ctx,
    pillsStartX,
    y + 200,
    statusLabel,
    result.status === 'COMPLETED' ? '#10B981' : '#F59E0B',
    '#06281E',
    '800 18px system-ui, -apple-system, sans-serif',
    16,
    36,
  );
  drawPill(
    ctx,
    pillsStartX + sW + 14,
    y + 200,
    modeLabel,
    isFree ? '#64748B' : isPostpaid ? '#7C3AED' : '#0284C7',
    '#FFFFFF',
    '800 18px system-ui, -apple-system, sans-serif',
    16,
    36,
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `Room ${result.roomCode}  ·  ${formatDate(result.completedAt)}  ·  ${durationStr}  ·  ${result.calledNumbers.length}/90 called`,
    POSTER_WIDTH / 2,
    y + 252,
  );
  y += headerH + gap;

  // --- KPI ROW ---
  const kpiGap = 18;
  const kpiW = (INNER_W - kpiGap * 3) / 4;
  const kpis = [
    { label: 'PLAYERS / TKTS', value: `${result.totalPlayers} / ${result.totalTickets}`, color: '#1E293B' },
    { label: 'PER TICKET', value: isFree ? 'Free' : `${result.entryCoins} pts`, color: '#4F46E5' },
    { label: 'TOTAL POOL', value: isFree ? 'Fun' : `${result.totalPool} pts`, color: '#B45309' },
    { label: 'DISTRIBUTED', value: isFree ? `${result.winners.length} wins` : `${result.distributedCoins} pts`, color: '#047857' },
  ];
  kpis.forEach((k, idx) => {
    const kx = PAD + idx * (kpiW + kpiGap);
    drawCard(ctx, kx, y, kpiW, kpiH, '#FFFDF9');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#64748B';
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.label, kx + kpiW / 2, y + 26);
    ctx.fillStyle = k.color;
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(fitText(ctx, k.value, kpiW - 20), kx + kpiW / 2, y + 60);
  });
  y += kpiH + gap;

  // --- WINNERS BY PATTERN ---
  drawCard(ctx, PAD, y, INNER_W, winnersCardH, '#FFFDF9');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1E1B4B';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('🏆  Winners by Pattern', PAD + 32, y + 28);

  if (result.winners.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('No winning claims were recorded for this game.', PAD + 32, y + 82);
  } else {
    const colGap = 18;
    const cellW = (INNER_W - 64 - colGap) / 2;
    result.winners.forEach((w, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const wx = PAD + 32 + col * (cellW + colGap);
      const wy = y + 80 + row * 92;
      ctx.fillStyle = '#F8FAFC';
      roundRect(ctx, wx, wy, cellW, 76, 18);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      roundRect(ctx, wx, wy, cellW, 76, 18);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 21px system-ui, -apple-system, sans-serif';
      ctx.fillText(fitText(ctx, w.patternLabel, cellW - 140), wx + 20, wy + 14);
      ctx.fillStyle = '#475569';
      ctx.font = '600 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(fitText(ctx, `${w.playerNickname} · Draw #${w.drawIndex}`, cellW - 140), wx + 20, wy + 44);

      const prizeText = isFree ? 'WIN' : `+${w.rewardCoins} pts`;
      ctx.font = '800 19px system-ui, -apple-system, sans-serif';
      const pW = Math.ceil(ctx.measureText(prizeText).width + 26);
      drawPill(ctx, wx + cellW - pW - 16, wy + 20, prizeText, '#DCFCE7', '#065F46', '800 19px system-ui, -apple-system, sans-serif', 13, 36);
    });
  }
  y += winnersCardH + gap;

  // --- PLAYER RESULTS TABLE ---
  drawCard(ctx, PAD, y, INNER_W, playersCardH, '#FFFDF9');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1E1B4B';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('📊  Player Investment, Winnings & Net Result', PAD + 32, y + 28);

  const tx = PAD + 32;
  const tw = INNER_W - 64;
  const colPlayer = tx;
  const colTkts = tx + 335;
  const colPutIn = tx + 445;
  const colWon = tx + 585;
  const colRef = tx + 725;
  const colNet = tx + tw - 12;

  const hy = y + 80;
  ctx.fillStyle = '#EEF2FF';
  roundRect(ctx, tx, hy, tw, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#4338CA';
  ctx.font = '800 16px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('PLAYER', colPlayer + 14, hy + 21);
  ctx.textAlign = 'center';
  ctx.fillText('TKTS', colTkts, hy + 21);
  ctx.textAlign = 'right';
  ctx.fillText('PUT IN', colPutIn, hy + 21);
  ctx.fillText('WON', colWon, hy + 21);
  ctx.fillText('REFUND', colRef, hy + 21);
  ctx.fillText('NET (+/-)', colNet, hy + 21);

  const sortedPlayers = result.playerSummaries
    .slice()
    .sort((a, b) => getJaldiResultNet(b) - getJaldiResultNet(a));

  sortedPlayers.forEach((p, idx) => {
    const ry = hy + 46 + idx * playerRowH;
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      roundRect(ctx, tx, ry, tw, playerRowH - 4, 8);
      ctx.fill();
    }
    const midY = ry + playerRowH / 2 - 2;
    const net = getJaldiResultNet(p);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(fitText(ctx, p.nickname, 280), colPlayer + 14, midY);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '700 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(p.ticketCount), colTkts, midY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.fillText(p.entryPaid > 0 ? `-${p.entryPaid}` : '0', colPutIn, midY);
    ctx.fillStyle = '#047857';
    ctx.fillText(p.wonCoins > 0 ? `+${p.wonCoins}` : '0', colWon, midY);
    ctx.fillStyle = '#64748B';
    ctx.fillText(p.refundedCoins > 0 ? `+${p.refundedCoins}` : '0', colRef, midY);

    ctx.font = '900 21px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = net > 0 ? '#059669' : net < 0 ? '#DC2626' : '#475569';
    ctx.fillText(net > 0 ? `+${net}` : String(net), colNet, midY);
  });
  y += playersCardH + gap;

  // --- SETTLEMENT SECTION (Post-Paid "Who Gives to Whom" OR Pre-Paid confirmed) ---
  if (!isFree) {
    if (isPostpaid) {
      drawCard(ctx, PAD, y, INNER_W, settlementCardH, '#FFFBEB');
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      roundRect(ctx, PAD, y, INNER_W, settlementCardH, 28);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#78350F';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('🤝  Post-Paid Settlement — Who Gives to Whom', PAD + 32, y + 26);

      if (transfers.length === 0) {
        ctx.fillStyle = '#92400E';
        ctx.font = '700 21px system-ui, -apple-system, sans-serif';
        ctx.fillText(
          result.status === 'CANCELLED'
            ? 'Game was cancelled — nobody owes any points.'
            : 'Everyone broke even — no transfers needed!',
          PAD + 32,
          y + 80,
        );
      } else {
        transfers.forEach((tr, idx) => {
          const sy = y + 82 + idx * 64;
          ctx.fillStyle = '#FFFFFF';
          roundRect(ctx, PAD + 32, sy, INNER_W - 64, 52, 16);
          ctx.fill();
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.5;
          roundRect(ctx, PAD + 32, sy, INNER_W - 64, 52, 16);
          ctx.stroke();

          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.font = '800 21px system-ui, -apple-system, sans-serif';
          const fromText = fitText(ctx, tr.fromNickname, 300);
          ctx.fillStyle = '#B91C1C';
          ctx.fillText(fromText, PAD + 52, sy + 26);
          const fw = ctx.measureText(fromText).width;
          ctx.fillStyle = '#78350F';
          ctx.fillText('  →  ', PAD + 52 + fw, sy + 26);
          const aw = ctx.measureText('  →  ').width;
          ctx.fillStyle = '#047857';
          ctx.fillText(fitText(ctx, tr.toNickname, 300), PAD + 52 + fw + aw, sy + 26);

          const amtText = `${tr.amount} pts`;
          ctx.font = '900 20px system-ui, -apple-system, sans-serif';
          const amtW = Math.ceil(ctx.measureText(amtText).width + 28);
          drawPill(ctx, PAD + INNER_W - 48 - amtW, sy + 9, amtText, '#FEF3C7', '#92400E', '900 20px system-ui, -apple-system, sans-serif', 14, 34);
        });
      }
    } else {
      drawCard(ctx, PAD, y, INNER_W, settlementCardH, '#ECFDF5');
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2.5;
      roundRect(ctx, PAD, y, INNER_W, settlementCardH, 28);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#065F46';
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('✓  Pre-Paid Settlement Complete', PAD + 32, y + 26);
      ctx.fillStyle = '#047857';
      ctx.font = '600 19px system-ui, -apple-system, sans-serif';
      ctx.fillText('Exact ticket amounts were collected upfront into the pool and settled to winners.', PAD + 32, y + 68);
    }
    y += settlementCardH + gap;
  }

  // --- CALLED NUMBER SEQUENCE ---
  drawCard(ctx, PAD, y, INNER_W, numbersCardH, '#FFFDF9');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1E1B4B';
  ctx.font = '900 23px system-ui, -apple-system, sans-serif';
  ctx.fillText(`🔢  Called Numbers (${result.calledNumbers.length}/90)`, PAD + 32, y + 26);

  const bxStart = PAD + 32;
  const ballSize = 44;
  const ballGap = Math.floor((INNER_W - 64 - ballSize * ballsPerRow) / (ballsPerRow - 1));
  if (result.calledNumbers.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('No numbers were called for this game.', bxStart, y + 78);
  } else {
    result.calledNumbers.forEach((num, idx) => {
      const col = idx % ballsPerRow;
      const row = Math.floor(idx / ballsPerRow);
      const bx = bxStart + col * (ballSize + ballGap);
      const by = y + 74 + row * 52;
      const isLast = idx === result.calledNumbers.length - 1;
      ctx.fillStyle = isLast ? '#F59E0B' : '#EEF2FF';
      roundRect(ctx, bx, by, ballSize, ballSize, 12);
      ctx.fill();
      ctx.fillStyle = isLast ? '#422006' : '#1E293B';
      ctx.font = `${isLast ? '900' : '800'} 19px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), bx + ballSize / 2, by + ballSize / 2 + 1);
    });
  }
  y += numbersCardH + gap;

  // --- FOOTER ---
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  roundRect(ctx, PAD, y, INNER_W, footerH, 22);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#93C5FD';
  ctx.font = '700 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `SHA-256 Fairness Proof: ${result.fairness.masterCommitment.slice(0, 28)}…  ·  Game ${result.gameId}`,
    POSTER_WIDTH / 2,
    y + 24,
  );
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'vinodamtime.com  ·  Together is more fun  ·  Friendly entertainment points only',
    POSTER_WIDTH / 2,
    y + 58,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export PNG image.'));
      },
      'image/png',
      1.0,
    );
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadJaldiResultPng(result: GameResultDto): Promise<void> {
  const blob = await renderJaldiResultBlob(result);
  triggerDownload(blob, `vinodamtime-jaldi-five-${result.roomCode}-${result.gameId}.png`);
}

export async function shareJaldiResultImage(result: GameResultDto): Promise<'shared' | 'downloaded'> {
  const blob = await renderJaldiResultBlob(result);
  const filename = `vinodamtime-jaldi-five-${result.roomCode}.png`;
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({
        title: `VinodamTime Jaldi Five Results — Room ${result.roomCode}`,
        text: `Jaldi Five results for Room ${result.roomCode}! Verify fairness: ${window.location.origin}/fairness/${result.gameId}`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to PNG download on unsupported share error
    }
  }
  triggerDownload(blob, filename);
  return 'downloaded';
}
