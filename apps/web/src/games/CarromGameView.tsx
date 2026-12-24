import React, { useEffect, useRef, useState } from 'react';
import { Palette, Volume2, VolumeX, Zap } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  CARROM_BOARD_SIZE,
  CARROM_COIN_RADIUS,
  CARROM_POCKET_RADIUS,
  CARROM_POCKETS,
  CARROM_STRIKER_RADIUS,
  predictCarromAim,
  simulateCarromShot,
  type CarromAction,
  type CarromCoinKind,
  type CarromSpeedMode,
  type CarromState,
} from '@vinodam/game-carrom';
import { Badge, Button, cn } from '@vinodam/ui';

type BoardSkinId = 'classic-teak' | 'walnut' | 'royal-rosewood' | 'emerald-club' | 'cyber-slate';
type StrikerSkinId = 'ocean-pearl' | 'ivory-gold' | 'ruby-star' | 'jade-disc' | 'obsidian-pro';
type CoinSkinId = 'turned-wood' | 'royal-engraved' | 'festival';

interface BoardSkin {
  id: BoardSkinId;
  label: string;
  frameOuter: string;
  frameInner: string;
  surface: string;
  surfaceInner: string;
  grainColor: string;
  lineColor: string;
  accentColor: string;
  pocketRim: string;
  pocketBg: string;
  baselineCircle: string;
}

const BOARD_SKINS: ReadonlyArray<BoardSkin> = [
  {
    id: 'classic-teak',
    label: 'Classic Teak',
    frameOuter: '#4A2511',
    frameInner: '#733B1D',
    surface: '#F4D8A8',
    surfaceInner: '#F9E5C1',
    grainColor: 'rgba(138, 78, 28, 0.08)',
    lineColor: '#5C2610',
    accentColor: '#B91C1C',
    pocketRim: '#A16207',
    pocketBg: '#0F172A',
    baselineCircle: '#DC2626',
  },
  {
    id: 'walnut',
    label: 'Tournament Walnut',
    frameOuter: '#261710',
    frameInner: '#472B1F',
    surface: '#F2E5CE',
    surfaceInner: '#FBF4E8',
    grainColor: 'rgba(92, 61, 46, 0.06)',
    lineColor: '#2B1810',
    accentColor: '#991B1B',
    pocketRim: '#78716C',
    pocketBg: '#09090B',
    baselineCircle: '#B91C1C',
  },
  {
    id: 'royal-rosewood',
    label: 'Royal Rosewood',
    frameOuter: '#3B0F1A',
    frameInner: '#6D1A2B',
    surface: '#F6E8CC',
    surfaceInner: '#FCF5E5',
    grainColor: 'rgba(109, 26, 43, 0.06)',
    lineColor: '#4A121F',
    accentColor: '#B45309',
    pocketRim: '#D4AF37',
    pocketBg: '#12080A',
    baselineCircle: '#B45309',
  },
  {
    id: 'emerald-club',
    label: 'Emerald Club',
    frameOuter: '#0E3325',
    frameInner: '#18543D',
    surface: '#EFE5CE',
    surfaceInner: '#F7F1E2',
    grainColor: 'rgba(20, 83, 45, 0.055)',
    lineColor: '#14532D',
    accentColor: '#D97706',
    pocketRim: '#CA8A04',
    pocketBg: '#051B14',
    baselineCircle: '#DC2626',
  },
  {
    id: 'cyber-slate',
    label: 'Cyber Slate',
    frameOuter: '#0F172A',
    frameInner: '#1E293B',
    surface: '#243045',
    surfaceInner: '#2D3B54',
    grainColor: 'rgba(56, 189, 248, 0.055)',
    lineColor: '#38BDF8',
    accentColor: '#F59E0B',
    pocketRim: '#0EA5E9',
    pocketBg: '#020617',
    baselineCircle: '#F43F5E',
  },
];

const STRIKER_SKINS: ReadonlyArray<{
  id: StrikerSkinId;
  label: string;
  outer: string;
  mid: string;
  core: string;
  ring: string;
  emblem: string;
}> = [
  { id: 'ocean-pearl', label: 'Ocean Pearl', outer: '#075985', mid: '#0284C7', core: '#E0F2FE', ring: '#FFFFFF', emblem: '#0369A1' },
  { id: 'ivory-gold', label: 'Ivory Gold', outer: '#B45309', mid: '#FDE68A', core: '#FFFBEB', ring: '#D97706', emblem: '#92400E' },
  { id: 'ruby-star', label: 'Ruby Star', outer: '#7F1D1D', mid: '#DC2626', core: '#FEE2E2', ring: '#FDE047', emblem: '#991B1B' },
  { id: 'jade-disc', label: 'Jade Disc', outer: '#064E3B', mid: '#10B981', core: '#D1FAE5', ring: '#F0FDF4', emblem: '#065F46' },
  { id: 'obsidian-pro', label: 'Obsidian Pro', outer: '#020617', mid: '#334155', core: '#0F172A', ring: '#22D3EE', emblem: '#67E8F9' },
];

const COIN_SKINS: ReadonlyArray<{
  id: CoinSkinId;
  label: string;
  white: [string, string, string];
  black: [string, string, string];
  queen: [string, string, string];
}> = [
  {
    id: 'turned-wood',
    label: 'Turned Wood',
    white: ['#FFFBEB', '#EADBC2', '#9A7B56'],
    black: ['#475569', '#1E293B', '#090D16'],
    queen: ['#FB7185', '#BE123C', '#881337'],
  },
  {
    id: 'royal-engraved',
    label: 'Royal Ivory',
    white: ['#FFFFFF', '#FDE68A', '#B45309'],
    black: ['#334155', '#0F172A', '#D4AF37'],
    queen: ['#F43F5E', '#9F1239', '#FACC15'],
  },
  {
    id: 'festival',
    label: 'Festival',
    white: ['#FEF08A', '#F59E0B', '#9A3412'],
    black: ['#818CF8', '#312E81', '#1E1B4B'],
    queen: ['#F472B6', '#BE185D', '#FDE047'],
  },
];

const SPEED_OPTIONS: ReadonlyArray<{ id: CarromSpeedMode; label: string }> = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
  { id: 'turbo', label: 'Turbo' },
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const PREF_KEY = 'vt_carrom_style_v1';

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<{
      board: BoardSkinId;
      striker: StrikerSkinId;
      coins: CoinSkinId;
      speed: CarromSpeedMode;
    }>;
  } catch {
    return null;
  }
}

export interface CarromGameViewProps {
  state: CarromState;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: CarromAction) => void;
}

export const CarromGameView: React.FC<CarromGameViewProps> = ({ state, playerName, canAct, onAction }) => {
  const saved = useRef(loadPrefs()).current;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  const [boardSkinId, setBoardSkinId] = useState<BoardSkinId>(saved?.board ?? 'classic-teak');
  const [strikerSkinId, setStrikerSkinId] = useState<StrikerSkinId>(saved?.striker ?? 'ocean-pearl');
  const [coinSkinId, setCoinSkinId] = useState<CoinSkinId>(saved?.coins ?? 'turned-wood');
  const [speedMode, setSpeedMode] = useState<CarromSpeedMode>(saved?.speed ?? 'fast');
  const [showCustom, setShowCustom] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);

  const [baselineX, setBaselineX] = useState(50);
  const [hoverStriker, setHoverStriker] = useState(false);
  const [gesture, setGesture] = useState<'idle' | 'sliding' | 'aiming'>('idle');
  const [pullVec, setPullVec] = useState<{ dx: number; dy: number } | null>(null);
  const [animFrame, setAnimFrame] = useState<{
    striker: [number, number, boolean];
    coins: Array<[number, number, boolean]>;
  } | null>(null);

  const lastShotRef = useRef<number>(state.shotsCount);
  const prevCoinsRef = useRef(state.coins);

  const boardSkin = BOARD_SKINS.find((b) => b.id === boardSkinId) ?? BOARD_SKINS[0]!;
  const strikerSkin = STRIKER_SKINS.find((s) => s.id === strikerSkinId) ?? STRIKER_SKINS[0]!;
  const coinSkin = COIN_SKINS.find((c) => c.id === coinSkinId) ?? COIN_SKINS[0]!;

  const side = state.sides[state.currentTurnPlayerId] ?? 'white';
  const baselineY = side === 'white' ? 84.5 : 15.5;
  const forwardSign = side === 'white' ? -1 : 1; // white shoots upward (-y), black downward (+y)

  useEffect(() => {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({ board: boardSkinId, striker: strikerSkinId, coins: coinSkinId, speed: speedMode }),
      );
    } catch {
      // ignore
    }
  }, [boardSkinId, strikerSkinId, coinSkinId, speedMode]);

  // Spawn pocket / impact burst particles
  const spawnBurst = (bx: number, by: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 12 + Math.random() * 26;
      particlesRef.current.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color,
      });
    }
  };

  // Real wall-clock requestAnimationFrame playback synced with exact collision SFX!
  useEffect(() => {
    const startCoins = prevCoinsRef.current;
    prevCoinsRef.current = state.coins;
    if (!state.lastShotSummary || state.shotsCount === lastShotRef.current) return undefined;
    lastShotRef.current = state.shotsCount;

    const prevSide = state.sides[state.lastShotSummary.shooterId] ?? 'white';
    const shotSpeed = state.lastShotSummary.speedMode ?? speedMode;
    const sim = simulateCarromShot(
      startCoins,
      prevSide,
      {
        type: 'shoot',
        baselineX: state.lastShotSummary.baselineX,
        angleRad: state.lastShotSummary.angleRad,
        power: state.lastShotSummary.power,
        speedMode: shotSpeed,
      },
      true,
    );

    if (sim.frames.length === 0) return undefined;

    const playbackSpeed = shotSpeed === 'turbo' ? 1.5 : shotSpeed === 'fast' ? 1.25 : shotSpeed === 'slow' ? 0.8 : 1.0;
    const startMs = performance.now();
    let lastPlayedFrame = -1;
    let lastHitAudioMs = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startMs) / 1000;
      const frameIdx = Math.floor(elapsedSec * 90 * playbackSpeed);

      if (frameIdx > lastPlayedFrame) {
        const upTo = Math.min(frameIdx, sim.frames.length - 1);
        for (let k = lastPlayedFrame + 1; k <= upTo; k++) {
          const evs = sim.frames[k]?.events ?? [];
          for (const ev of evs) {
            if (!sfxMuted) {
              if (ev.kind === 'pocket') {
                audioManager.playCarromPocket();
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#FACC15', 14);
              } else if (ev.kind === 'foul') {
                audioManager.playSfx('error');
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#F87171', 14);
              } else if (ev.kind === 'hit' && now - lastHitAudioMs > 38) {
                audioManager.playCarromHit(ev.intensity);
                lastHitAudioMs = now;
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#FFFFFF', 4);
              } else if (ev.kind === 'wall' && now - lastHitAudioMs > 45) {
                audioManager.playCarromWall(ev.intensity);
                lastHitAudioMs = now;
              }
            }
          }
        }
        lastPlayedFrame = upTo;
      }

      // Advance particles
      particlesRef.current = particlesRef.current
        .map((p) => ({ ...p, x: p.x + p.vx * 0.016, y: p.y + p.vy * 0.016, life: p.life - 0.04 }))
        .filter((p) => p.life > 0);

      if (frameIdx >= sim.frames.length) {
        setAnimFrame(null);
        if (particlesRef.current.length > 0) {
          rafRef.current = requestAnimationFrame(tick);
        }
        return;
      }
      setAnimFrame(sim.frames[frameIdx]!);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [state.shotsCount, state.lastShotSummary, state.sides, state.coins, speedMode, sfxMuted]);

  // Compute slingshot launch vector (pull BACK → aim shoots in exact OPPOSITE direction!)
  const pullDist = pullVec ? Math.hypot(pullVec.dx, pullVec.dy) : 0;
  const pullActive = gesture === 'aiming' && pullVec !== null && pullDist >= 3.2;
  const aimAngleRad = pullVec ? Math.atan2(-pullVec.dy, -pullVec.dx) : Math.atan2(forwardSign, 0);
  const aimPower = Math.min(1, Math.max(0.18, (pullDist - 2.5) / 26));

  // Render full realistic Carrom board, coins, striker, pull-back band, ghost impact & particles!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const S = canvas.width;
    const scale = (v: number) => (v / CARROM_BOARD_SIZE) * S;
    const pad = scale(4.4);

    ctx.clearRect(0, 0, S, S);

    // 1. Layered outer wooden frame with subtle bevel
    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, boardSkin.frameInner);
    frameGrad.addColorStop(0.5, boardSkin.frameOuter);
    frameGrad.addColorStop(1, boardSkin.frameInner);
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, S, S);

    // 2. Smooth powdered plywood surface with radial light sheen
    const surfGrad = ctx.createRadialGradient(S * 0.5, S * 0.45, S * 0.08, S * 0.5, S * 0.5, S * 0.65);
    surfGrad.addColorStop(0, boardSkin.surfaceInner);
    surfGrad.addColorStop(1, boardSkin.surface);
    ctx.fillStyle = surfGrad;
    ctx.fillRect(pad, pad, S - pad * 2, S - pad * 2);

    // Subtle procedural wood-grain streaks
    ctx.fillStyle = boardSkin.grainColor;
    for (let g = 0; g < 18; g++) {
      const y = pad + ((S - pad * 2) * g) / 18;
      ctx.fillRect(pad, y, S - pad * 2, Math.max(1.5, S * 0.004));
    }

    // Inner bevel shadow along rails
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = scale(0.9);
    ctx.strokeRect(pad, pad, S - pad * 2, S - pad * 2);

    // 3. Corner pockets with metallic rims & deep shadows
    for (const [px, py] of CARROM_POCKETS) {
      const cx = scale(px);
      const cy = scale(py);
      const pr = scale(CARROM_POCKET_RADIUS);
      ctx.beginPath();
      ctx.arc(cx, cy, pr + scale(0.6), 0, Math.PI * 2);
      ctx.fillStyle = boardSkin.pocketRim;
      ctx.fill();

      const pg = ctx.createRadialGradient(cx, cy, pr * 0.2, cx, cy, pr);
      pg.addColorStop(0, '#000000');
      pg.addColorStop(1, boardSkin.pocketBg);
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
    }

    // 4. Ornate center rose/compass & diagonal arrows
    const mid = S / 2;
    ctx.strokeStyle = boardSkin.lineColor;
    ctx.lineWidth = Math.max(1.2, S * 0.003);
    ctx.beginPath();
    ctx.arc(mid, mid, scale(12.2), 0, Math.PI * 2);
    ctx.stroke();

    // Decorative 8-point star compass petals
    ctx.save();
    ctx.translate(mid, mid);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -scale(11.6));
      ctx.lineTo(scale(2.1), -scale(4.0));
      ctx.lineTo(0, -scale(2.0));
      ctx.lineTo(-scale(2.1), -scale(4.0));
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? boardSkin.accentColor : boardSkin.lineColor;
      ctx.globalAlpha = 0.72;
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Red center Queen circle
    ctx.beginPath();
    ctx.arc(mid, mid, scale(3.5), 0, Math.PI * 2);
    ctx.fillStyle = boardSkin.accentColor;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = boardSkin.accentColor;
    ctx.lineWidth = Math.max(1.5, S * 0.004);
    ctx.stroke();

    // Diagonal corner arrows
    const arrows: Array<[number, number, number, number]> = [
      [14, 14, 38, 38],
      [86, 14, 62, 38],
      [14, 86, 38, 62],
      [86, 86, 62, 62],
    ];
    ctx.strokeStyle = boardSkin.lineColor;
    ctx.lineWidth = Math.max(1.1, S * 0.0026);
    for (const [x1, y1, x2, y2] of arrows) {
      ctx.beginPath();
      ctx.moveTo(scale(x1), scale(y1));
      ctx.lineTo(scale(x2), scale(y2));
      ctx.stroke();
      // Decorative crescent arc near arrow tip
      const ang = Math.atan2(y1 - y2, x1 - x2);
      ctx.beginPath();
      ctx.arc(scale(x1 * 0.32 + x2 * 0.68), scale(y1 * 0.32 + y2 * 0.68), scale(4.5), ang - 1.1, ang + 1.1);
      ctx.stroke();
    }

    // 5. All 4 Baselines with red end-circles (active player's baseline subtly glows!)
    const drawBaseline = (x1: number, y1: number, x2: number, y2: number, horizontal: boolean, active: boolean) => {
      ctx.save();
      if (active) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        if (horizontal) ctx.fillRect(scale(x1), scale(y1 - 2.6), scale(x2 - x1), scale(5.2));
      }
      ctx.strokeStyle = active ? boardSkin.accentColor : boardSkin.lineColor;
      ctx.lineWidth = active ? Math.max(2, S * 0.004) : Math.max(1.2, S * 0.0028);
      if (horizontal) {
        ctx.strokeRect(scale(x1), scale(y1 - 2.3), scale(x2 - x1), scale(4.6));
      } else {
        ctx.strokeRect(scale(x1 - 2.3), scale(y1), scale(4.6), scale(y2 - y1));
      }
      // Red end circles
      const ends = horizontal ? [[x1, y1], [x2, y2]] : [[x1, y1], [x2, y2]];
      for (const [ex, ey] of ends) {
        ctx.beginPath();
        ctx.arc(scale(ex!), scale(ey!), scale(2.25), 0, Math.PI * 2);
        ctx.fillStyle = boardSkin.baselineCircle;
        ctx.fill();
        ctx.strokeStyle = boardSkin.lineColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    };
    drawBaseline(18, 84.5, 82, 84.5, true, canAct && !state.winnerPlayerId && side === 'white' && !animFrame);
    drawBaseline(18, 15.5, 82, 15.5, true, canAct && !state.winnerPlayerId && side === 'black' && !animFrame);
    drawBaseline(15.5, 18, 15.5, 82, false, false);
    drawBaseline(84.5, 18, 84.5, 82, false, false);

    // Helper: draw realistic turned-wood Carrom coin with lathe rings, shadow & specular highlight!
    const drawRealisticCoin = (cx: number, cy: number, kind: CarromCoinKind) => {
      const r = scale(CARROM_COIN_RADIUS);
      const pal = kind === 'white' ? coinSkin.white : kind === 'black' ? coinSkin.black : coinSkin.queen;

      // Grounded drop shadow
      ctx.beginPath();
      ctx.arc(cx + scale(0.45), cy + scale(0.65), r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.fill();

      // Main turned disc radial gradient
      const cg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      cg.addColorStop(0, pal[0]);
      cg.addColorStop(0.68, pal[1]);
      cg.addColorStop(1, pal[2]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();

      // Outer beveled rim
      ctx.lineWidth = Math.max(1.2, r * 0.12);
      ctx.strokeStyle = pal[2];
      ctx.stroke();

      // Inner turned lathe grooves (authentic Indian carrom coin look!)
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = kind === 'black' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
      ctx.strokeStyle = kind === 'queen' ? 'rgba(254, 240, 138, 0.85)' : kind === 'black' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Queen crown dot
      if (kind === 'queen') {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
      }
      // Subtle gloss arc
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.28, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
    };

    // 6. Coins
    state.coins.forEach((c, idx) => {
      const f = animFrame?.coins[idx];
      const pocketed = f ? f[2] : c.pocketed;
      if (pocketed) return;
      drawRealisticCoin(scale(f ? f[0] : c.x), scale(f ? f[1] : c.y), c.kind);
    });

    // 7. Pull-back Slingshot Guide & Pro Ghost Impact Preview!
    const hideStriker = Boolean(animFrame?.striker[2]);
    const sx = scale(animFrame ? animFrame.striker[0] : baselineX);
    const sy = scale(animFrame ? animFrame.striker[1] : baselineY);

    if (canAct && !animFrame && !state.winnerPlayerId) {
      // Active / hover glow ring underneath striker
      if (hoverStriker || gesture !== 'idle') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, scale(CARROM_STRIKER_RADIUS + 2.4), 0, Math.PI * 2);
        const powerColor = aimPower > 0.78 ? '#EF4444' : aimPower > 0.45 ? '#F59E0B' : '#10B981';
        ctx.strokeStyle = pullActive ? powerColor : '#38BDF8';
        ctx.lineWidth = pullActive ? 3.5 : 2.5;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
        ctx.restore();
      }

      // Draw Slingshot Pull-back Band + Trajectory when pulling back!
      if (pullActive && pullVec) {
        const anchorX = sx + scale(pullVec.dx * 0.65);
        const anchorY = sy + scale(pullVec.dy * 0.65);
        const bandColor = aimPower > 0.78 ? '#DC2626' : aimPower > 0.45 ? '#D97706' : '#059669';

        // Stretched elastic pull-back band behind striker
        ctx.save();
        ctx.strokeStyle = bandColor;
        ctx.lineWidth = scale(0.9 + aimPower * 1.1);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(anchorX, anchorY);
        ctx.stroke();

        // Pull knob circle
        ctx.beginPath();
        ctx.arc(anchorX, anchorY, scale(2.0), 0, Math.PI * 2);
        ctx.fillStyle = bandColor;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Opposite-direction ray-cast aim preview!
        const preview = predictCarromAim(state.coins, side, baselineX, aimAngleRad);
        const hx = scale(preview.hitX);
        const hy = scale(preview.hitY);

        // Main aim line
        ctx.strokeStyle = bandColor;
        ctx.lineWidth = Math.max(2, S * 0.005);
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost striker ring at exact predicted impact point
        ctx.beginPath();
        ctx.arc(hx, hy, scale(CARROM_STRIKER_RADIUS), 0, Math.PI * 2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
        ctx.stroke();

        // Predicted hit coin trajectory vector!
        if (preview.hitKind === 'coin' && preview.deflectDir) {
          const dLen = scale(14 + aimPower * 12);
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + preview.deflectDir[0] * dLen, hy + preview.deflectDir[1] * dLen);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.restore();
      } else if (gesture === 'sliding') {
        // Subtle forward line showing striker aim readiness even as you slide left/right
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + forwardSign * scale(24));
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Realistic Layered Striker Disc
    if (!hideStriker) {
      const sr = scale(CARROM_STRIKER_RADIUS);
      // Drop shadow
      ctx.beginPath();
      ctx.arc(sx + scale(0.55), sy + scale(0.75), sr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fill();

      // Main acrylic radial gradient
      const sg = ctx.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, sr * 0.12, sx, sy, sr);
      sg.addColorStop(0, strikerSkin.core);
      sg.addColorStop(0.55, strikerSkin.mid);
      sg.addColorStop(1, strikerSkin.outer);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = sg;
      ctx.fill();

      // Outer contrast ring
      ctx.lineWidth = Math.max(2, sr * 0.13);
      ctx.strokeStyle = strikerSkin.ring;
      ctx.stroke();

      // Center decorative ring & star emblem
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = strikerSkin.emblem;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = strikerSkin.emblem;
      ctx.fill();

      // Top glass specular reflection
      ctx.beginPath();
      ctx.ellipse(sx - sr * 0.25, sy - sr * 0.3, sr * 0.34, sr * 0.18, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fill();
    }

    // 9. Sparkle Burst Particles
    for (const p of particlesRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(scale(p.x), scale(p.y), scale(0.9 * p.life + 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [
    state.coins,
    state.winnerPlayerId,
    baselineX,
    baselineY,
    forwardSign,
    side,
    canAct,
    animFrame,
    hoverStriker,
    gesture,
    pullActive,
    pullVec,
    aimAngleRad,
    aimPower,
    boardSkin,
    strikerSkin,
    coinSkin,
  ]);

  const toBoardPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CARROM_BOARD_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CARROM_BOARD_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canAct || animFrame || state.winnerPlayerId) return;
    audioManager.unlock();
    const pt = toBoardPoint(e);
    const distToStriker = Math.hypot(pt.x - baselineX, pt.y - baselineY);
    const nearBaseline = Math.abs(pt.y - baselineY) <= 10.5 && pt.x >= 14 && pt.x <= 86;

    if (distToStriker <= 9.0) {
      // Grabbed the striker directly -> activates striker & ready for slide OR pull-back aim!
      e.currentTarget.setPointerCapture(e.pointerId);
      setGesture('sliding');
      setPullVec({ dx: 0, dy: 0 });
      return;
    }

    if (nearBaseline) {
      // Tapping anywhere along the baseline instantly moves the striker there & lets you drag horizontally!
      e.currentTarget.setPointerCapture(e.pointerId);
      const nextX = Math.max(18, Math.min(82, pt.x));
      setBaselineX(nextX);
      setGesture('sliding');
      setPullVec({ dx: 0, dy: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toBoardPoint(e);
    if (gesture === 'idle') {
      const over = Math.hypot(pt.x - baselineX, pt.y - baselineY) <= 8.5;
      setHoverStriker(over);
      return;
    }

    // Check whether user is sliding horizontally along baseline or pulling back into slingshot aim!
    const pullY = (pt.y - baselineY) * -forwardSign; // positive = pulled BACK behind striker!
    const dx = pt.x - baselineX;
    const dy = pt.y - baselineY;

    if (gesture === 'sliding') {
      if (pullY > 3.8) {
        // Transition seamlessly into pull-back slingshot aiming!
        setGesture('aiming');
        setPullVec({ dx, dy });
      } else {
        // Slide striker smoothly left <-> right along the baseline!
        setBaselineX(Math.max(18, Math.min(82, pt.x)));
      }
      return;
    }

    if (gesture === 'aiming') {
      if (pullY < 1.2 && Math.abs(dy) < 2.5) {
        // Returned to baseline -> switch smoothly back to sliding/cancel!
        setGesture('sliding');
        setPullVec({ dx: 0, dy: 0 });
      } else {
        setPullVec({ dx, dy });
      }
    }
  };

  const handlePointerUp = () => {
    if (gesture === 'aiming' && pullVec && Math.hypot(pullVec.dx, pullVec.dy) >= 3.2) {
      onAction({
        type: 'shoot',
        baselineX,
        angleRad: Math.atan2(-pullVec.dy, -pullVec.dx),
        power: Math.min(1, Math.max(0.18, (Math.hypot(pullVec.dx, pullVec.dy) - 2.5) / 26)),
        speedMode,
      });
    }
    setGesture('idle');
    setPullVec(null);
  };

  const toggleMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    audioManager.configure({ sfxEnabled: !next });
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Compact Header Status + Speed + Customization Toggle */}
      <div className="w-full max-w-[440px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-extrabold truncate">
            {state.winnerPlayerId ? `🏆 ${playerName(state.winnerPlayerId)} Wins!` : `${playerName(state.currentTurnPlayerId)} (${side})`}
          </span>
          <span className="block text-[10px] font-semibold text-[var(--vt-fg-muted)] truncate">
            {pullActive ? `Power ${Math.round(aimPower * 100)}% — Release to shoot!` : state.lastEvent}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label={sfxMuted ? 'Unmute sounds' : 'Mute sounds'}
            onClick={toggleMute}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)]"
          >
            {sfxMuted ? <VolumeX className="h-4 w-4 text-[var(--vt-fg-muted)]" /> : <Volume2 className="h-4 w-4 text-[var(--vt-primary)]" />}
          </button>
          <button
            type="button"
            aria-label="Board and striker styles"
            onClick={() => setShowCustom((v) => !v)}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold',
              showCustom
                ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                : 'border-[var(--vt-border)] bg-[var(--vt-surface)]',
            )}
          >
            <Palette className="h-3.5 w-3.5" /> Style
          </button>
        </div>
      </div>

      {/* Collapsible Board / Striker / Coin Skin Studio */}
      {showCustom && (
        <div className="w-full max-w-[440px] rounded-2xl border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] p-3 space-y-2.5 text-xs">
          <div>
            <span className="block font-bold text-[var(--vt-fg-muted)] mb-1">Board Finish</span>
            <div className="flex flex-wrap gap-1.5">
              {BOARD_SKINS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBoardSkinId(b.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold',
                    boardSkinId === b.id ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15' : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
                  )}
                >
                  <span className="h-3 w-3 rounded-full border border-black/25" style={{ backgroundColor: b.frameOuter }} />
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block font-bold text-[var(--vt-fg-muted)] mb-1">Striker Design</span>
            <div className="flex flex-wrap gap-1.5">
              {STRIKER_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStrikerSkinId(s.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold',
                    strikerSkinId === s.id ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15' : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
                  )}
                >
                  <span className="h-3 w-3 rounded-full border border-black/25" style={{ backgroundColor: s.mid }} />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block font-bold text-[var(--vt-fg-muted)] mb-1">Coin Set</span>
            <div className="flex flex-wrap gap-1.5">
              {COIN_SKINS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCoinSkinId(c.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold',
                    coinSkinId === c.id ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15' : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
                  )}
                >
                  <span className="h-3 w-3 rounded-full border border-black/25" style={{ backgroundColor: c.queen[1] }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* High-DPI Realistic Carrom Canvas — Direct On-Board Control! */}
      <canvas
        ref={canvasRef}
        width={640}
        height={640}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { setGesture('idle'); setPullVec(null); }}
        onPointerLeave={() => { if (gesture === 'idle') setHoverStriker(false); }}
        className={cn(
          'w-full max-w-[440px] aspect-square rounded-2xl shadow-xl touch-none select-none',
          gesture !== 'idle' ? 'cursor-grabbing' : hoverStriker ? 'cursor-grab' : 'cursor-default',
        )}
        aria-label="Realistic Carrom board — slide striker along baseline, pull back to aim opposite, release to shoot"
      />

      {/* Compact Speed Selector + Quick Break + Instructions */}
      <div className="w-full max-w-[440px] rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-amber-500 mr-0.5" />
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpeedMode(sp.id)}
                className={cn(
                  'rounded-lg px-2 py-1 text-[11px] font-bold transition-all',
                  speedMode === sp.id
                    ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] shadow-sm'
                    : 'bg-[var(--vt-bg)] text-[var(--vt-fg-muted)] hover:text-[var(--vt-fg)]',
                )}
              >
                {sp.label}
              </button>
            ))}
          </div>
          {canAct && !state.winnerPlayerId && (
            <Button
              size="sm"
              variant="accent"
              onClick={() =>
                onAction({
                  type: 'shoot',
                  baselineX,
                  angleRad: Math.atan2(50 - baselineY, 50 - baselineX),
                  power: 0.92,
                  speedMode,
                })
              }
            >
              Break!
            </Button>
          )}
        </div>
        <p className="text-[11px] text-[var(--vt-fg-muted)] leading-snug">
          <strong>Slide</strong> striker left/right directly on the line · <strong>Pull back</strong> to aim opposite · <strong>Release</strong> to shoot!
        </p>
      </div>

      {/* Player Scoreboard */}
      <div className="grid grid-cols-2 gap-2 w-full max-w-[440px]">
        {state.playerOrder.map((pid) => {
          const isTurn = state.currentTurnPlayerId === pid && !state.winnerPlayerId;
          return (
            <div
              key={pid}
              className={cn(
                'flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all',
                isTurn
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/10 ring-1 ring-[var(--vt-primary)]/30'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
              )}
            >
              <span className="font-bold truncate">
                {playerName(pid)} <span className="text-[10px] opacity-70">({state.sides[pid]})</span>
              </span>
              <Badge tone={isTurn ? 'primary' : 'neutral'} className="tabular-nums">
                {state.scores[pid] ?? 0}
              </Badge>
            </div>
          );
        })}
      </div>
    </div>
  );
};
