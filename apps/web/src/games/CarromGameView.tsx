import React, { useEffect, useRef, useState } from 'react';
import {
  CARROM_BOARD_SIZE,
  CARROM_COIN_RADIUS,
  CARROM_POCKET_RADIUS,
  CARROM_POCKETS,
  CARROM_STRIKER_RADIUS,
  simulateCarromShot,
  type CarromAction,
  type CarromState,
} from '@vinodam/game-carrom';
import { Badge, Button } from '@vinodam/ui';

export interface CarromGameViewProps {
  state: CarromState;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: CarromAction) => void;
}

export const CarromGameView: React.FC<CarromGameViewProps> = ({ state, playerName, canAct, onAction }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [baselineX, setBaselineX] = useState(50);
  const [aim, setAim] = useState<{ angleRad: number; power: number } | null>(null);
  const draggingRef = useRef(false);
  const [animFrame, setAnimFrame] = useState<{ striker: [number, number, boolean]; coins: Array<[number, number, boolean]> } | null>(null);
  const lastShotRef = useRef<number>(state.shotsCount);
  const prevCoinsRef = useRef(state.coins);

  const side = state.sides[state.currentTurnPlayerId] ?? 'white';
  const baselineY = side === 'white' ? 84.5 : 15.5;

  // Replay exact physics animation whenever shotsCount advances
  useEffect(() => {
    const startCoins = prevCoinsRef.current;
    prevCoinsRef.current = state.coins;
    if (!state.lastShotSummary || state.shotsCount === lastShotRef.current) return undefined;
    lastShotRef.current = state.shotsCount;
    const prevSide = state.sides[state.lastShotSummary.shooterId] ?? 'white';
    const preview = simulateCarromShot(startCoins, prevSide, {
      type: 'shoot',
      baselineX: state.lastShotSummary.baselineX,
      angleRad: state.lastShotSummary.angleRad,
      power: state.lastShotSummary.power,
    }, true);
    if (preview.frames.length === 0) return undefined;
    let i = 0;
    const timer = setInterval(() => {
      if (i >= preview.frames.length) {
        clearInterval(timer);
        setAnimFrame(null);
        return;
      }
      setAnimFrame(preview.frames[i]!);
      i++;
    }, 16);
    return () => clearInterval(timer);
  }, [state.shotsCount, state.lastShotSummary, state.sides, state.coins]);

  // Draw board, pockets, baselines, coins, striker, and aim line
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const S = canvas.width;
    const scale = (v: number) => (v / CARROM_BOARD_SIZE) * S;

    ctx.clearRect(0, 0, S, S);
    // Outer wooden frame
    ctx.fillStyle = '#5C3216';
    ctx.fillRect(0, 0, S, S);
    // Playing surface
    const pad = scale(4.2);
    ctx.fillStyle = '#F7DFB3';
    ctx.fillRect(pad, pad, S - pad * 2, S - pad * 2);

    // Subtle border lines & center circles
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = Math.max(1.5, S * 0.004);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, scale(12), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#BE123C';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, scale(3.5), 0, Math.PI * 2);
    ctx.stroke();

    // Baselines
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = Math.max(1.2, S * 0.003);
    ctx.strokeRect(scale(18), scale(82), scale(64), scale(5));
    ctx.strokeRect(scale(18), scale(13), scale(64), scale(5));

    // Corner Pockets
    for (const [px, py] of CARROM_POCKETS) {
      ctx.beginPath();
      ctx.arc(scale(px), scale(py), scale(CARROM_POCKET_RADIUS), 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
    }

    // Coins
    state.coins.forEach((c, idx) => {
      const f = animFrame?.coins[idx];
      const pocketed = f ? f[2] : c.pocketed;
      if (pocketed) return;
      const cx = scale(f ? f[0] : c.x);
      const cy = scale(f ? f[1] : c.y);
      ctx.beginPath();
      ctx.arc(cx, cy, scale(CARROM_COIN_RADIUS), 0, Math.PI * 2);
      ctx.fillStyle = c.kind === 'white' ? '#FFFDF5' : c.kind === 'black' ? '#1E293B' : '#BE123C';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = c.kind === 'white' ? '#64748B' : c.kind === 'black' ? '#020617' : '#FECDD3';
      ctx.stroke();
    });

    // Striker
    const hideStriker = Boolean(animFrame?.striker[2]);
    const sx = scale(animFrame ? animFrame.striker[0] : baselineX);
    const sy = scale(animFrame ? animFrame.striker[1] : baselineY);
    if (!hideStriker) {
      ctx.beginPath();
      ctx.arc(sx, sy, scale(CARROM_STRIKER_RADIUS), 0, Math.PI * 2);
      ctx.fillStyle = '#0284C7';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    // Aim trajectory guide line
    if (canAct && aim && !state.winnerPlayerId) {
      const len = scale(12 + aim.power * 28);
      ctx.save();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(aim.angleRad) * len, sy + Math.sin(aim.angleRad) * len);
      ctx.stroke();
      ctx.restore();
    }
  }, [state.coins, baselineX, baselineY, aim, canAct, state.winnerPlayerId, animFrame]);

  const toBoardPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CARROM_BOARD_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CARROM_BOARD_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canAct || state.winnerPlayerId) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    const pt = toBoardPoint(e);
    const dx = pt.x - baselineX;
    const dy = pt.y - baselineY;
    setAim({ angleRad: Math.atan2(dy, dx), power: Math.min(1, Math.max(0.2, Math.hypot(dx, dy) / 36)) });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || !canAct) return;
    const pt = toBoardPoint(e);
    const dx = pt.x - baselineX;
    const dy = pt.y - baselineY;
    setAim({ angleRad: Math.atan2(dy, dx), power: Math.min(1, Math.max(0.2, Math.hypot(dx, dy) / 36)) });
  };

  const handlePointerUp = () => {
    if (!draggingRef.current || !aim) {
      draggingRef.current = false;
      return;
    }
    draggingRef.current = false;
    onAction({ type: 'shoot', baselineX, angleRad: aim.angleRad, power: aim.power });
    setAim(null);
  };

  const shootQuick = () => {
    const targetY = side === 'white' ? 50 : 50;
    onAction({
      type: 'shoot',
      baselineX,
      angleRad: Math.atan2(targetY - baselineY, 50 - baselineX),
      power: 0.85,
    });
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="w-full max-w-[400px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <span className="text-xs sm:text-sm font-extrabold truncate">
          {state.winnerPlayerId ? `🏆 ${playerName(state.winnerPlayerId)} Wins!` : `${playerName(state.currentTurnPlayerId)} (${side})`}
        </span>
        <Badge tone={side === 'white' ? 'neutral' : 'primary'}>
          {state.queenPendingCoverBy ? 'Cover Queen!' : `Shots: ${state.shotsCount}`}
        </Badge>
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={420}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { draggingRef.current = false; setAim(null); }}
        className="w-full max-w-[400px] aspect-square rounded-2xl shadow-lg touch-none cursor-crosshair"
        aria-label="Carrom board canvas — drag to aim and release to shoot"
      />

      <div className="w-full max-w-[400px] space-y-2.5 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-3">
        <p className="text-xs font-semibold text-[var(--vt-fg-muted)]">{state.lastEvent}</p>
        <div className="flex items-center gap-3">
          <label htmlFor="carrom-baseline" className="text-xs font-bold shrink-0">Striker</label>
          <input
            id="carrom-baseline"
            type="range"
            min={18}
            max={82}
            value={baselineX}
            disabled={!canAct || Boolean(state.winnerPlayerId)}
            onChange={(e) => setBaselineX(Number(e.target.value))}
            className="flex-1 accent-[var(--vt-primary)]"
          />
          {canAct && !state.winnerPlayerId && (
            <Button size="sm" variant="primary" onClick={shootQuick}>Quick Break</Button>
          )}
        </div>
        <p className="text-[11px] text-[var(--vt-fg-muted)]">Tip: Tap &amp; drag directly on the board to aim your shot and release to strike!</p>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full max-w-[400px]">
        {state.playerOrder.map((pid) => (
          <div key={pid} className="flex items-center justify-between rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2 text-xs">
            <span className="font-bold truncate">{playerName(pid)} ({state.sides[pid]})</span>
            <span className="font-extrabold text-[var(--vt-primary)] tabular-nums">{state.scores[pid] ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
