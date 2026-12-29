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
import { Button, cn } from '@vinodam/ui';
import { StageOptions, useOptionalStage } from '../stage/GameStage';
import { useAppStore } from '../state/useAppStore';

type BoardSkinId =
  | 'classic-teak'
  | 'walnut'
  | 'royal-rosewood'
  | 'emerald-club'
  | 'cyber-slate'
  | 'midnight-neon'
  | 'marble-gold'
  | 'sandstone-ivory'
  | 'bamboo-zen'
  | 'sunset-mahogany'
  | 'lotus-mandala'
  | 'jaipur-heritage'
  | 'carbon-pro'
  | 'galaxy-nebula'
  | 'artdeco-gold'
  | 'royal-peacock';
type StrikerSkinId = 'ocean-pearl' | 'ivory-gold' | 'ruby-star' | 'jade-disc' | 'obsidian-pro';
type CoinSkinId = 'turned-wood' | 'royal-engraved' | 'festival' | 'cyan-frost' | 'gold-pearl';

interface BoardSkin {
  id: BoardSkinId;
  label: string;
  isDark?: boolean;
  backdrop: string;
  frameOuter: string;
  frameInner: string;
  cornerCap: string;
  cornerCapHighlight: string;
  surface: string;
  surfaceInner: string;
  grainColor: string;
  lineColor: string;
  accentColor: string;
  pocketBg: string;
  baselineCircle: string;
  marble?: boolean;
  pattern?: 'lotus' | 'jaipur' | 'carbon' | 'galaxy' | 'artdeco' | 'peacock';
}

const BOARD_SKINS: ReadonlyArray<BoardSkin> = [
  {
    id: 'classic-teak',
    label: 'Classic Teak',
    backdrop: 'radial-gradient(circle at 50% 35%, #0F766E 0%, #064E3B 75%, #042F2E 100%)',
    frameOuter: '#4A2511',
    frameInner: '#854D27',
    cornerCap: '#CA8A04',
    cornerCapHighlight: '#FEF08A',
    surface: '#E6BD80',
    surfaceInner: '#F6DCA9',
    grainColor: 'rgba(130, 74, 24, 0.085)',
    lineColor: '#5C2610',
    accentColor: '#DC2626',
    pocketBg: '#090D16',
    baselineCircle: '#16A34A',
  },
  {
    id: 'walnut',
    label: 'Tournament Walnut',
    backdrop: 'radial-gradient(circle at 50% 35%, #7F1D1D 0%, #450A0A 75%, #2B0606 100%)',
    frameOuter: '#26140D',
    frameInner: '#593322',
    cornerCap: '#D97706',
    cornerCapHighlight: '#FDE68A',
    surface: '#D9A773',
    surfaceInner: '#EBC89E',
    grainColor: 'rgba(72, 36, 18, 0.085)',
    lineColor: '#3B1C0E',
    accentColor: '#B91C1C',
    pocketBg: '#070709',
    baselineCircle: '#B45309',
  },
  {
    id: 'royal-rosewood',
    label: 'Royal Rosewood',
    backdrop: 'radial-gradient(circle at 50% 35%, #581C87 0%, #3B0764 78%, #1E0533 100%)',
    frameOuter: '#3B0F1A',
    frameInner: '#781D32',
    cornerCap: '#D4AF37',
    cornerCapHighlight: '#FEF9C3',
    surface: '#EFD8B1',
    surfaceInner: '#FAF0DA',
    grainColor: 'rgba(109, 26, 43, 0.065)',
    lineColor: '#4A121F',
    accentColor: '#B45309',
    pocketBg: '#0F070A',
    baselineCircle: '#B91C1C',
  },
  {
    id: 'emerald-club',
    label: 'Emerald Club',
    backdrop: 'radial-gradient(circle at 50% 35%, #1E3A8A 0%, #0F172A 80%, #020617 100%)',
    frameOuter: '#0E3325',
    frameInner: '#1B6648',
    cornerCap: '#EAB308',
    cornerCapHighlight: '#FEF08A',
    surface: '#EFE3CA',
    surfaceInner: '#FAF3E3',
    grainColor: 'rgba(20, 83, 45, 0.055)',
    lineColor: '#14532D',
    accentColor: '#DC2626',
    pocketBg: '#04120D',
    baselineCircle: '#DC2626',
  },
  {
    id: 'marble-gold',
    label: 'Marble Gold',
    backdrop: 'radial-gradient(circle at 50% 35%, #334155 0%, #0F172A 80%, #020617 100%)',
    frameOuter: '#713F12',
    frameInner: '#CA8A04',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEFCE8',
    surface: '#E2E8F0',
    surfaceInner: '#FFFFFF',
    grainColor: 'rgba(100, 116, 139, 0.11)',
    lineColor: '#92400E',
    accentColor: '#B45309',
    pocketBg: '#020617',
    baselineCircle: '#D97706',
    marble: true,
  },
  {
    id: 'bamboo-zen',
    label: 'Bamboo Zen',
    backdrop: 'radial-gradient(circle at 50% 35%, #3F6212 0%, #1A2E05 80%, #0D1903 100%)',
    frameOuter: '#14532D',
    frameInner: '#16A34A',
    cornerCap: '#B45309',
    cornerCapHighlight: '#FDE68A',
    surface: '#E3D598',
    surfaceInner: '#F4ECC2',
    grainColor: 'rgba(77, 124, 15, 0.08)',
    lineColor: '#365314',
    accentColor: '#C2410C',
    pocketBg: '#0A1A0F',
    baselineCircle: '#EA580C',
  },
  {
    id: 'sunset-mahogany',
    label: 'Sunset Mahogany',
    backdrop: 'radial-gradient(circle at 50% 35%, #9A3412 0%, #431407 80%, #1C0702 100%)',
    frameOuter: '#431407',
    frameInner: '#9A3412',
    cornerCap: '#EA580C',
    cornerCapHighlight: '#FED7AA',
    surface: '#EBC3A4',
    surfaceInner: '#FCE1CC',
    grainColor: 'rgba(154, 52, 18, 0.075)',
    lineColor: '#7C2D12',
    accentColor: '#BE123C',
    pocketBg: '#120704',
    baselineCircle: '#BE123C',
  },
  {
    id: 'cyber-slate',
    label: 'Cyber Slate',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #1E293B 0%, #090D16 80%, #020617 100%)',
    frameOuter: '#0F172A',
    frameInner: '#334155',
    cornerCap: '#0EA5E9',
    cornerCapHighlight: '#BAE6FD',
    surface: '#1F2C40',
    surfaceInner: '#2C3D57',
    grainColor: 'rgba(56, 189, 248, 0.06)',
    lineColor: '#38BDF8',
    accentColor: '#F59E0B',
    pocketBg: '#020617',
    baselineCircle: '#F43F5E',
  },
  {
    id: 'midnight-neon',
    label: 'Midnight Neon',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #312E81 0%, #0F0A24 78%, #020617 100%)',
    frameOuter: '#1E1B4B',
    frameInner: '#4338CA',
    cornerCap: '#EC4899',
    cornerCapHighlight: '#FBCFE8',
    surface: '#13162D',
    surfaceInner: '#1E2245',
    grainColor: 'rgba(167, 139, 250, 0.08)',
    lineColor: '#A78BFA',
    accentColor: '#22D3EE',
    pocketBg: '#020617',
    baselineCircle: '#EC4899',
  },
  {
    id: 'sandstone-ivory',
    label: 'Sandstone Ivory',
    backdrop: 'radial-gradient(circle at 50% 35%, #78716C 0%, #292524 80%, #1C1917 100%)',
    frameOuter: '#57534E',
    frameInner: '#A8A29E',
    cornerCap: '#D97706',
    cornerCapHighlight: '#FEF3C7',
    surface: '#EFE9DD',
    surfaceInner: '#FFFDF8',
    grainColor: 'rgba(120, 113, 108, 0.09)',
    lineColor: '#57534E',
    accentColor: '#B45309',
    pocketBg: '#1C1917',
    baselineCircle: '#0F766E',
    marble: true,
  },
  {
    id: 'lotus-mandala',
    label: 'Lotus Mandala',
    backdrop: 'radial-gradient(circle at 50% 35%, #065F46 0%, #022C22 80%, #011913 100%)',
    frameOuter: '#064E3B',
    frameInner: '#B45309',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEF9C3',
    surface: '#F6E8CC',
    surfaceInner: '#FFF8E7',
    grainColor: 'rgba(180, 83, 9, 0.07)',
    lineColor: '#0F766E',
    accentColor: '#BE185D',
    pocketBg: '#041E17',
    baselineCircle: '#D97706',
    pattern: 'lotus',
  },
  {
    id: 'jaipur-heritage',
    label: 'Jaipur Heritage',
    backdrop: 'radial-gradient(circle at 50% 35%, #9A3412 0%, #431407 80%, #200902 100%)',
    frameOuter: '#7C2D12',
    frameInner: '#D97706',
    cornerCap: '#F59E0B',
    cornerCapHighlight: '#FEF3C7',
    surface: '#FDE8CD',
    surfaceInner: '#FFF5E6',
    grainColor: 'rgba(194, 65, 12, 0.07)',
    lineColor: '#9A3412',
    accentColor: '#0F766E',
    pocketBg: '#270A03',
    baselineCircle: '#BE185D',
    pattern: 'jaipur',
  },
  {
    id: 'carbon-pro',
    label: 'Carbon Pro',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #27272A 0%, #09090B 82%, #000000 100%)',
    frameOuter: '#09090B',
    frameInner: '#3F3F46',
    cornerCap: '#F97316',
    cornerCapHighlight: '#FED7AA',
    surface: '#18181B',
    surfaceInner: '#27272A',
    grainColor: 'rgba(255, 255, 255, 0.055)',
    lineColor: '#FB923C',
    accentColor: '#22D3EE',
    pocketBg: '#000000',
    baselineCircle: '#F97316',
    pattern: 'carbon',
  },
  {
    id: 'galaxy-nebula',
    label: 'Galaxy Nebula',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #4C1D95 0%, #0F0A24 78%, #020617 100%)',
    frameOuter: '#1E1B4B',
    frameInner: '#6D28D9',
    cornerCap: '#38BDF8',
    cornerCapHighlight: '#E0F2FE',
    surface: '#121033',
    surfaceInner: '#261854',
    grainColor: 'rgba(196, 181, 253, 0.14)',
    lineColor: '#67E8F9',
    accentColor: '#F472B6',
    pocketBg: '#020617',
    baselineCircle: '#C084FC',
    pattern: 'galaxy',
  },
  {
    id: 'artdeco-gold',
    label: 'Art Deco Gold',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #292524 0%, #0C0A09 82%, #000000 100%)',
    frameOuter: '#1C1917',
    frameInner: '#CA8A04',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEF9C3',
    surface: '#141416',
    surfaceInner: '#232328',
    grainColor: 'rgba(250, 204, 21, 0.09)',
    lineColor: '#EAB308',
    accentColor: '#38BDF8',
    pocketBg: '#000000',
    baselineCircle: '#FACC15',
    pattern: 'artdeco',
  },
  {
    id: 'royal-peacock',
    label: 'Royal Peacock',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #115E59 0%, #042F2E 80%, #021C1B 100%)',
    frameOuter: '#042F2E',
    frameInner: '#D4AF37',
    cornerCap: '#2DD4BF',
    cornerCapHighlight: '#CCFBF1',
    surface: '#0B3B3A',
    surfaceInner: '#135756',
    grainColor: 'rgba(94, 234, 212, 0.08)',
    lineColor: '#FDE047',
    accentColor: '#2DD4BF',
    pocketBg: '#021514',
    baselineCircle: '#F59E0B',
    pattern: 'peacock',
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
  white: [string, string, string, string];
  black: [string, string, string, string];
  queen: [string, string, string, string];
}> = [
  {
    id: 'turned-wood',
    label: 'Turned Wood',
    white: ['#FFFDF5', '#EAD6B5', '#A9845B', '#7C5D3A'],
    black: ['#4B5563', '#1E293B', '#0B0F19', '#020617'],
    queen: ['#FB7185', '#DC2626', '#991B1B', '#450A0A'],
  },
  {
    id: 'royal-engraved',
    label: 'Royal Ivory',
    white: ['#FFFFFF', '#FDE68A', '#B45309', '#78350F'],
    black: ['#334155', '#0F172A', '#CA8A04', '#020617'],
    queen: ['#F43F5E', '#BE123C', '#FACC15', '#4C0519'],
  },
  {
    id: 'festival',
    label: 'Festival',
    white: ['#FEF9C3', '#F59E0B', '#B45309', '#78350F'],
    black: ['#818CF8', '#312E81', '#1E1B4B', '#0F0D29'],
    queen: ['#F472B6', '#DB2777', '#FDE047', '#500724'],
  },
  {
    id: 'cyan-frost',
    label: 'Cyan Frost',
    white: ['#FFFFFF', '#E0F2FE', '#38BDF8', '#0284C7'],
    black: ['#94A3B8', '#334155', '#22D3EE', '#0F172A'],
    queen: ['#FDA4AF', '#F43F5E', '#FFE4E6', '#881337'],
  },
  {
    id: 'gold-pearl',
    label: 'Gold Pearl',
    white: ['#FFFBEB', '#FEF08A', '#D97706', '#92400E'],
    black: ['#9CA3AF', '#374151', '#FACC15', '#111827'],
    queen: ['#FDBA74', '#EA580C', '#FEF08A', '#7C2D12'],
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

interface PocketDropAnim {
  wx: number;
  wy: number;
  px: number;
  py: number;
  kind: CarromCoinKind | 'striker';
  progress: number;
}

interface ScorePopup {
  wx: number;
  wy: number;
  text: string;
  color: string;
  life: number;
}

const PREF_KEY = 'vt_carrom_style_v3';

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

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export interface CarromGameViewProps {
  state: CarromState;
  playerName: (id: string) => string;
  canAct: boolean;
  /** Which side sits at the BOTTOM of THIS player's screen ('white' or 'black'). Opposite side plays at the TOP! */
  mySide?: 'white' | 'black';
  /** When playing vs Bot, pass the planned shot so the Bot visibly slides, aims & pulls back before firing! */
  pendingBotShot?: CarromAction | null;
  onBotShotReady?: (shot: CarromAction) => void;
  onAnimatingChange?: (busy: boolean) => void;
  onAction: (action: CarromAction) => void;
}

export const CarromGameView: React.FC<CarromGameViewProps> = ({
  state,
  playerName,
  canAct,
  mySide = 'white',
  pendingBotShot = null,
  onBotShotReady,
  onAnimatingChange,
  onAction,
}) => {
  const saved = useRef(loadPrefs()).current;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const animFrameRef = useRef<{ striker: [number, number, boolean]; coins: Array<[number, number, boolean]> } | null>(null);
  const botVisualRef = useRef<{ phase: 'sliding' | 'aiming'; vx: number; angleRad: number; power: number } | null>(null);
  const renderCanvasRef = useRef<() => void>(() => {});
  const particlesRef = useRef<Particle[]>([]);
  const pocketDropsRef = useRef<PocketDropAnim[]>([]);
  const popupsRef = useRef<ScorePopup[]>([]);
  const rafRef = useRef<number | null>(null);

  const onStage = useOptionalStage() !== null;
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [boardSkinId, setBoardSkinId] = useState<BoardSkinId>(saved?.board ?? 'classic-teak');
  const [strikerSkinId, setStrikerSkinId] = useState<StrikerSkinId>(saved?.striker ?? 'ocean-pearl');
  const [coinSkinId, setCoinSkinId] = useState<CoinSkinId>(saved?.coins ?? 'turned-wood');
  const [speedMode, setSpeedMode] = useState<CarromSpeedMode>(saved?.speed ?? 'fast');
  const [showCustom, setShowCustom] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);

  // Close Style panel automatically when entering Full Screen game mode
  useEffect(() => {
    if (gameFullscreen && showCustom) setShowCustom(false);
  }, [gameFullscreen, showCustom]);

  // Screen-space horizontal striker position (always 24.5..75.5 along whichever baseline is active!)
  const [viewBaselineX, setViewBaselineX] = useState(50);
  const [hoverStriker, setHoverStriker] = useState(false);
  const [gesture, setGesture] = useState<'idle' | 'sliding' | 'aiming'>('idle');
  const [pullVec, setPullVec] = useState<{ dx: number; dy: number } | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [botPhaseLabel, setBotPhaseLabel] = useState<'sliding' | 'aiming' | null>(null);

  const lastShotRef = useRef<number>(state.shotsCount);
  const prevCoinsRef = useRef(state.coins);
  const onAnimatingRef = useRef(onAnimatingChange);
  const onBotShotReadyRef = useRef(onBotShotReady);
  onAnimatingRef.current = onAnimatingChange;
  onBotShotReadyRef.current = onBotShotReady;

  const boardSkin = BOARD_SKINS.find((b) => b.id === boardSkinId) ?? BOARD_SKINS[0]!;
  const strikerSkin = STRIKER_SKINS.find((s) => s.id === strikerSkinId) ?? STRIKER_SKINS[0]!;
  const coinSkin = COIN_SKINS.find((c) => c.id === coinSkinId) ?? COIN_SKINS[0]!;

  // 180° Perspective Flip: `mySide` ALWAYS sits at the BOTTOM of THIS player's screen!
  const flip180 = mySide === 'black';
  const toViewX = (wx: number) => (flip180 ? 100 - wx : wx);
  const toViewY = (wy: number) => (flip180 ? 100 - wy : wy);
  const toWorldX = (vx: number) => (flip180 ? 100 - vx : vx);
  const toWorldAngle = (va: number) => (flip180 ? va + Math.PI : va);
  const toViewAngle = (wa: number) => (flip180 ? wa + Math.PI : wa);

  const turnSide = state.sides[state.currentTurnPlayerId] ?? 'white';
  const turnWorldBaselineY = turnSide === 'white' ? 84.5 : 15.5;
  const activeViewBaselineY = toViewY(turnWorldBaselineY);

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

  // Reset striker position gently to center whenever the turn switches
  useEffect(() => {
    setViewBaselineX(50);
    setGesture('idle');
    setPullVec(null);
  }, [state.currentTurnPlayerId]);

  const spawnBurst = (wx: number, wy: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 12 + Math.random() * 26;
      particlesRef.current.push({ x: wx, y: wy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1, color });
    }
  };

  // --- REALISTIC 3-PHASE BOT CHOREOGRAPHY (zero per-frame React re-renders!) ---
  useEffect(() => {
    if (!pendingBotShot || isAnimating) {
      botVisualRef.current = null;
      setBotPhaseLabel(null);
      renderCanvasRef.current();
      return undefined;
    }
    onAnimatingRef.current?.(true);

    const startVx = 50;
    const targetVx = Math.max(24.5, Math.min(75.5, toViewX(pendingBotShot.baselineX)));
    const targetViewAngle = toViewAngle(pendingBotShot.angleRad);
    const startViewAngle = Math.atan2(turnSide === (flip180 ? 'black' : 'white') ? -1 : 1, 0);
    let deltaAngle = targetViewAngle - startViewAngle;
    while (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
    while (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;

    const startMs = performance.now();
    let botRaf = 0;
    let fired = false;
    let lastLabel: 'sliding' | 'aiming' | null = null;

    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    const step = (now: number) => {
      const elapsed = now - startMs;
      if (elapsed < 650) {
        const t = easeInOut(Math.min(1, elapsed / 650));
        botVisualRef.current = {
          phase: 'sliding',
          vx: startVx + (targetVx - startVx) * t,
          angleRad: startViewAngle,
          power: 0,
        };
        if (lastLabel !== 'sliding') {
          lastLabel = 'sliding';
          setBotPhaseLabel('sliding');
        }
        renderCanvasRef.current();
      } else if (elapsed < 1520) {
        const t = easeInOut(Math.min(1, (elapsed - 650) / 870));
        botVisualRef.current = {
          phase: 'aiming',
          vx: targetVx,
          angleRad: startViewAngle + deltaAngle * t,
          power: Math.max(0.18, pendingBotShot.power * t),
        };
        if (lastLabel !== 'aiming') {
          lastLabel = 'aiming';
          setBotPhaseLabel('aiming');
        }
        renderCanvasRef.current();
      } else if (elapsed < 1780) {
        botVisualRef.current = {
          phase: 'aiming',
          vx: targetVx,
          angleRad: targetViewAngle,
          power: pendingBotShot.power,
        };
        renderCanvasRef.current();
      } else {
        if (!fired) {
          fired = true;
          botVisualRef.current = null;
          setBotPhaseLabel(null);
          renderCanvasRef.current();
          onBotShotReadyRef.current?.(pendingBotShot);
        }
        return;
      }
      botRaf = requestAnimationFrame(step);
    };

    botRaf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(botRaf);
      botVisualRef.current = null;
      setBotPhaseLabel(null);
    };
  }, [pendingBotShot, isAnimating, flip180, turnSide]);

  // --- Physics Shot Replay (zero per-frame React re-renders — locked 60/120fps!) ---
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

    setIsAnimating(true);
    onAnimatingRef.current?.(true);
    const playbackSpeed = shotSpeed === 'turbo' ? 1.45 : shotSpeed === 'fast' ? 1.2 : shotSpeed === 'slow' ? 0.78 : 1.0;
    const startMs = performance.now();
    let lastPlayedFrame = -1;
    let lastHitAudioMs = 0;
    let cancelled = false;
    const droppedKeys = new Set<string>();
    const findNearestPocket = (wx: number, wy: number) => {
      let best = CARROM_POCKETS[0]!;
      let bestD = Infinity;
      for (const pk of CARROM_POCKETS) {
        const d = Math.hypot(wx - pk[0], wy - pk[1]);
        if (d < bestD) { bestD = d; best = pk; }
      }
      return best;
    };
    const isFreestyle = state.gameStyle === 'freestyle';

    const tick = (now: number) => {
      if (cancelled) return;
      const frameIdx = Math.floor(((now - startMs) / 1000) * 90 * playbackSpeed);
      if (frameIdx > lastPlayedFrame) {
        const upTo = Math.min(frameIdx, sim.frames.length - 1);
        for (let k = lastPlayedFrame + 1; k <= upTo; k++) {
          const curFr = sim.frames[k];
          const prevFr = k > 0 ? sim.frames[k - 1] : null;
          // Detect exact newly-pocketed coins to spawn unmistakable spiral drop + floating score popup!
          if (curFr && prevFr) {
            curFr.coins.forEach((fc, ci) => {
              const pc = prevFr.coins[ci];
              const dKey = `c-${ci}`;
              if (fc[2] && pc && !pc[2] && !droppedKeys.has(dKey)) {
                droppedKeys.add(dKey);
                const coinMeta = startCoins[ci];
                const [px, py] = findNearestPocket(pc[0], pc[1]);
                if (coinMeta) {
                  pocketDropsRef.current.push({ wx: pc[0], wy: pc[1], px, py, kind: coinMeta.kind, progress: 0 });
                  const label =
                    coinMeta.kind === 'queen'
                      ? isFreestyle ? '👑 +50' : '👑 QUEEN'
                      : isFreestyle
                        ? coinMeta.kind === 'white' ? '+20' : '+10'
                        : '+1';
                  const popColor = coinMeta.kind === 'queen' ? '#FDE047' : coinMeta.kind === 'white' ? '#FFFFFF' : '#7DD3FC';
                  popupsRef.current.push({ wx: px, wy: py, text: label, color: popColor, life: 1 });
                }
              }
            });
            if (curFr.striker[2] && !prevFr.striker[2] && !droppedKeys.has('striker')) {
              droppedKeys.add('striker');
              const [px, py] = findNearestPocket(prevFr.striker[0], prevFr.striker[1]);
              pocketDropsRef.current.push({ wx: prevFr.striker[0], wy: prevFr.striker[1], px, py, kind: 'striker', progress: 0 });
              popupsRef.current.push({ wx: px, wy: py, text: isFreestyle ? 'FOUL -10' : 'FOUL!', color: '#F87171', life: 1 });
            }
          }

          for (const ev of curFr?.events ?? []) {
            if (!sfxMuted) {
              if (ev.kind === 'pocket') {
                audioManager.playCarromPocket();
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#FACC15', 14);
              } else if (ev.kind === 'foul') {
                audioManager.playCarromFoul();
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#F87171', 14);
              } else if (ev.kind === 'hit' && now - lastHitAudioMs > 38) {
                audioManager.playCarromHit(ev.intensity);
                lastHitAudioMs = now;
                if (ev.x !== undefined && ev.y !== undefined) spawnBurst(ev.x, ev.y, '#FFFFFF', 4);
              } else if (ev.kind === 'wall' && now - lastHitAudioMs > 42) {
                audioManager.playCarromWall(ev.intensity);
                lastHitAudioMs = now;
              }
            }
          }
        }
        lastPlayedFrame = upTo;
      }

      particlesRef.current = particlesRef.current
        .map((p) => ({ ...p, x: p.x + p.vx * 0.016, y: p.y + p.vy * 0.016, life: p.life - 0.042 }))
        .filter((p) => p.life > 0);
      pocketDropsRef.current = pocketDropsRef.current
        .map((d) => ({ ...d, progress: d.progress + 0.055 }))
        .filter((d) => d.progress < 1);
      popupsRef.current = popupsRef.current
        .map((pp) => ({ ...pp, life: pp.life - 0.02 }))
        .filter((pp) => pp.life > 0);

      if (frameIdx >= sim.frames.length) {
        animFrameRef.current = null;
        renderCanvasRef.current();
        if (particlesRef.current.length > 0 || pocketDropsRef.current.length > 0 || popupsRef.current.length > 0) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          if (!sfxMuted && state.lastShotSummary?.pocketedKinds.includes('queen') && !state.lastShotSummary.foul) {
            audioManager.playCarromQueen();
          }
          setIsAnimating(false);
          onAnimatingRef.current?.(false);
        }
        return;
      }
      animFrameRef.current = sim.frames[frameIdx]!;
      renderCanvasRef.current();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      animFrameRef.current = null;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      setIsAnimating(false);
      onAnimatingRef.current?.(false);
    };
  }, [state.shotsCount, state.lastShotSummary, state.sides, state.coins, speedMode, sfxMuted]);

  // Human 360° Slingshot aim (ZERO directional restriction!)
  const pullDist = pullVec ? Math.hypot(pullVec.dx, pullVec.dy) : 0;
  const pullActive = gesture === 'aiming' && pullVec !== null && pullDist >= 3.2;
  const aimViewAngleRad = pullVec ? Math.atan2(-pullVec.dy, -pullVec.dx) : Math.atan2(-1, 0);
  const aimPower = Math.min(1, Math.max(0.18, (pullDist - 2.4) / 25));

  // Canvas Renderer with cached static board layer (zero per-frame grain/rosette redraws!)
  const drawBoardNow = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const S = canvas.width;
    const scale = (v: number) => (v / CARROM_BOARD_SIZE) * S;
    const pad = scale(4.4);
    const outerR = scale(5.6);
    const cacheKey = `${boardSkin.id}:${flip180}:${S}`;

    if (!boardCacheRef.current || boardCacheRef.current.key !== cacheKey) {
      const off = document.createElement('canvas');
      off.width = S;
      off.height = S;
      const octx = off.getContext('2d');
      if (octx) {
        const frameGrad = octx.createLinearGradient(0, 0, S, S);
        frameGrad.addColorStop(0, boardSkin.frameInner);
        frameGrad.addColorStop(0.5, boardSkin.frameOuter);
        frameGrad.addColorStop(1, boardSkin.frameInner);
        drawRoundedRect(octx, 0, 0, S, S, outerR);
        octx.fillStyle = frameGrad;
        octx.fill();

        const capSize = scale(12.6);
        octx.save();
        drawRoundedRect(octx, 0, 0, S, S, outerR);
        octx.clip();
        const capGrad = (x: number, y: number) => {
          const g = octx.createLinearGradient(x, y, x + capSize, y + capSize);
          g.addColorStop(0, boardSkin.cornerCapHighlight);
          g.addColorStop(0.52, boardSkin.cornerCap);
          g.addColorStop(1, '#451A03');
          return g;
        };
        for (const [cx, cy] of [[0, 0], [S - capSize, 0], [0, S - capSize], [S - capSize, S - capSize]] as Array<[number, number]>) {
          octx.fillStyle = capGrad(cx, cy);
          octx.fillRect(cx, cy, capSize, capSize);
        }
        octx.restore();

        const innerR = scale(2.8);
        drawRoundedRect(octx, pad, pad, S - pad * 2, S - pad * 2, innerR);
        const surfGrad = octx.createRadialGradient(S * 0.5, S * 0.42, S * 0.06, S * 0.5, S * 0.5, S * 0.68);
        surfGrad.addColorStop(0, boardSkin.surfaceInner);
        surfGrad.addColorStop(1, boardSkin.surface);
        octx.fillStyle = surfGrad;
        octx.fill();

        octx.save();
        drawRoundedRect(octx, pad, pad, S - pad * 2, S - pad * 2, innerR);
        octx.clip();
        if (boardSkin.pattern === 'carbon') {
          octx.strokeStyle = 'rgba(255,255,255,0.06)';
          octx.lineWidth = scale(0.9);
          for (let d = -S; d < S * 2; d += scale(2.8)) {
            octx.beginPath();
            octx.moveTo(d, 0);
            octx.lineTo(d + S, S);
            octx.stroke();
          }
          octx.strokeStyle = 'rgba(0,0,0,0.34)';
          for (let d = -S; d < S * 2; d += scale(2.8)) {
            octx.beginPath();
            octx.moveTo(d + S, 0);
            octx.lineTo(d, S);
            octx.stroke();
          }
        } else if (boardSkin.pattern === 'galaxy') {
          for (let i = 0; i < 95; i++) {
            const sx = pad + (((i * 97) % 100) / 100) * (S - pad * 2);
            const sy = pad + (((i * 53 + 17) % 100) / 100) * (S - pad * 2);
            const sr = scale(0.18 + (i % 3) * 0.14);
            octx.fillStyle = i % 5 === 0 ? '#67E8F9' : i % 7 === 0 ? '#F9A8D4' : '#FFFFFF';
            octx.globalAlpha = 0.28 + (i % 4) * 0.16;
            octx.beginPath();
            octx.arc(sx, sy, sr, 0, Math.PI * 2);
            octx.fill();
          }
          octx.globalAlpha = 1;
        } else if (boardSkin.pattern === 'artdeco') {
          octx.save();
          octx.translate(S / 2, S / 2);
          octx.strokeStyle = 'rgba(234, 179, 8, 0.16)';
          octx.lineWidth = scale(0.42);
          for (let r = 0; r < 24; r++) {
            octx.rotate(Math.PI / 12);
            octx.beginPath();
            octx.moveTo(scale(16), 0);
            octx.lineTo(scale(48), 0);
            octx.stroke();
          }
          octx.restore();
        } else if (boardSkin.pattern === 'lotus' || boardSkin.pattern === 'peacock') {
          octx.save();
          octx.translate(S / 2, S / 2);
          const count = boardSkin.pattern === 'lotus' ? 16 : 12;
          for (let i = 0; i < count; i++) {
            octx.rotate((Math.PI * 2) / count);
            octx.beginPath();
            octx.ellipse(0, -scale(19), scale(2.8), scale(6.4), 0, 0, Math.PI * 2);
            octx.fillStyle = boardSkin.pattern === 'lotus' ? 'rgba(190, 24, 93, 0.14)' : 'rgba(45, 212, 191, 0.14)';
            octx.fill();
            octx.strokeStyle = boardSkin.lineColor;
            octx.globalAlpha = 0.36;
            octx.lineWidth = 1.2;
            octx.stroke();
          }
          octx.restore();
          octx.globalAlpha = 1;
        } else if (boardSkin.pattern === 'jaipur') {
          octx.strokeStyle = 'rgba(154, 52, 18, 0.22)';
          octx.lineWidth = scale(0.45);
          for (let i = 10; i <= 90; i += 8) {
            octx.strokeRect(scale(i - 1.2), pad + scale(1.2), scale(2.4), scale(2.4));
            octx.strokeRect(scale(i - 1.2), S - pad - scale(3.6), scale(2.4), scale(2.4));
          }
        } else if (boardSkin.marble) {
          octx.strokeStyle = boardSkin.grainColor;
          octx.lineWidth = scale(0.45);
          for (let v = 0; v < 10; v++) {
            octx.beginPath();
            const sy = pad + ((S - pad * 2) * v) / 10;
            octx.moveTo(pad, sy);
            octx.bezierCurveTo(S * 0.35, sy + scale(v % 2 === 0 ? 7 : -6), S * 0.65, sy - scale(v % 2 === 0 ? 5 : -8), S - pad, sy + scale(3));
            octx.stroke();
          }
        } else {
          octx.fillStyle = boardSkin.grainColor;
          for (let g = 0; g < 24; g++) {
            const y = pad + ((S - pad * 2) * g) / 24;
            octx.fillRect(pad, y, S - pad * 2, Math.max(1.2, S * 0.003));
          }
        }
        octx.restore();

        drawRoundedRect(octx, pad, pad, S - pad * 2, S - pad * 2, innerR);
        octx.strokeStyle = 'rgba(0,0,0,0.34)';
        octx.lineWidth = scale(1.1);
        octx.stroke();

        for (const [px, py] of CARROM_POCKETS) {
          const cx = scale(toViewX(px));
          const cy = scale(toViewY(py));
          const pr = scale(CARROM_POCKET_RADIUS);
          const pg = octx.createRadialGradient(cx, cy, pr * 0.15, cx, cy, pr);
          pg.addColorStop(0, '#000000');
          pg.addColorStop(0.85, boardSkin.pocketBg);
          pg.addColorStop(1, 'rgba(0,0,0,0.55)');
          octx.beginPath();
          octx.arc(cx, cy, pr, 0, Math.PI * 2);
          octx.fillStyle = pg;
          octx.fill();
          octx.strokeStyle = boardSkin.cornerCap;
          octx.lineWidth = scale(0.45);
          octx.stroke();
        }

        const mid = S / 2;
        octx.strokeStyle = boardSkin.lineColor;
        octx.lineWidth = Math.max(1.2, S * 0.0026);
        octx.globalAlpha = 0.72;
        octx.beginPath();
        octx.arc(mid, mid, scale(15.2), 0, Math.PI * 2);
        octx.stroke();
        octx.beginPath();
        octx.arc(mid, mid, scale(13.6), 0, Math.PI * 2);
        octx.stroke();

        octx.save();
        octx.translate(mid, mid);
        octx.globalAlpha = 0.25;
        for (let i = 0; i < 12; i++) {
          octx.rotate(Math.PI / 6);
          octx.beginPath();
          octx.ellipse(0, -scale(8.5), scale(1.9), scale(4.2), 0, 0, Math.PI * 2);
          octx.strokeStyle = boardSkin.lineColor;
          octx.lineWidth = 1.1;
          octx.stroke();
        }
        octx.restore();
        octx.globalAlpha = 1;

        octx.beginPath();
        octx.arc(mid, mid, scale(3.15), 0, Math.PI * 2);
        octx.fillStyle = boardSkin.accentColor;
        octx.globalAlpha = 0.24;
        octx.fill();
        octx.globalAlpha = 1;
        octx.strokeStyle = boardSkin.accentColor;
        octx.lineWidth = Math.max(1.4, S * 0.003);
        octx.stroke();

        octx.strokeStyle = boardSkin.lineColor;
        octx.lineWidth = Math.max(1, S * 0.0022);
        octx.globalAlpha = 0.45;
        for (const [x1, y1, x2, y2] of [[14, 14, 34, 34], [86, 14, 66, 34], [14, 86, 34, 66], [86, 86, 66, 66]] as Array<[number, number, number, number]>) {
          octx.beginPath();
          octx.moveTo(scale(x1), scale(y1));
          octx.lineTo(scale(x2), scale(y2));
          octx.stroke();
        }
        octx.globalAlpha = 1;
      }
      boardCacheRef.current = { key: cacheKey, canvas: off };
    }

    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(boardCacheRef.current.canvas, 0, 0);

    const animFrame = animFrameRef.current;
    const botVisual = botVisualRef.current;

    // 6. Clean non-overlapping capsule baselines (active turn baseline glows!)
    const drawCapsuleBaseline = (isHoriz: boolean, fixed: number, from: number, to: number, active: boolean) => {
      const halfW = 2.4;
      ctx.save();
      if (isHoriz) {
        const x = scale(from);
        const y = scale(fixed - halfW);
        const w = scale(to - from);
        const h = scale(halfW * 2);
        drawRoundedRect(ctx, x, y, w, h, h / 2);
        if (active) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.fill();
        }
        ctx.strokeStyle = active ? boardSkin.accentColor : boardSkin.lineColor;
        ctx.lineWidth = active ? scale(0.55) : scale(0.32);
        ctx.stroke();
        for (const cx of [from + halfW, to - halfW]) {
          ctx.beginPath();
          ctx.arc(scale(cx), scale(fixed), scale(2.0), 0, Math.PI * 2);
          ctx.fillStyle = active ? boardSkin.accentColor : boardSkin.baselineCircle;
          ctx.fill();
          ctx.strokeStyle = boardSkin.lineColor;
          ctx.lineWidth = scale(0.28);
          ctx.stroke();
        }
      } else {
        const x = scale(fixed - halfW);
        const y = scale(from);
        const w = scale(halfW * 2);
        const h = scale(to - from);
        drawRoundedRect(ctx, x, y, w, h, w / 2);
        ctx.strokeStyle = boardSkin.lineColor;
        ctx.lineWidth = scale(0.32);
        ctx.stroke();
        for (const cy of [from + halfW, to - halfW]) {
          ctx.beginPath();
          ctx.arc(scale(fixed), scale(cy), scale(2.0), 0, Math.PI * 2);
          ctx.fillStyle = boardSkin.baselineCircle;
          ctx.fill();
          ctx.strokeStyle = boardSkin.lineColor;
          ctx.lineWidth = scale(0.28);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const bottomActive = !state.winnerPlayerId && !animFrame && activeViewBaselineY > 50;
    const topActive = !state.winnerPlayerId && !animFrame && activeViewBaselineY < 50;
    drawCapsuleBaseline(true, 84.5, 22, 78, bottomActive);
    drawCapsuleBaseline(true, 15.5, 22, 78, topActive);
    drawCapsuleBaseline(false, 15.5, 22, 78, false);
    drawCapsuleBaseline(false, 84.5, 22, 78, false);

    // 7. Realistic 3D extruded turned-wood coins — AUTOMATIC contrast lift on dark boards!
    const drawRealisticCoin = (wx: number, wy: number, kind: CarromCoinKind) => {
      const cx = scale(toViewX(wx));
      const cy = scale(toViewY(wy));
      const r = scale(CARROM_COIN_RADIUS);
      const isDarkBoard = Boolean(boardSkin.isDark);
      const pal: [string, string, string, string] =
        kind === 'white'
          ? isDarkBoard
            ? ['#FFFFFF', '#FEF3C7', '#F59E0B', '#B45309']
            : coinSkin.white
          : kind === 'black'
            ? isDarkBoard
              ? ['#94A3B8', '#475569', '#38BDF8', '#020617']
              : coinSkin.black
            : coinSkin.queen;

      ctx.beginPath();
      ctx.ellipse(cx + scale(0.45), cy + scale(0.95), r * 1.02, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fillStyle = isDarkBoard ? 'rgba(0, 0, 0, 0.56)' : 'rgba(0, 0, 0, 0.32)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy + scale(0.55), r, 0, Math.PI * 2);
      ctx.fillStyle = pal[3];
      ctx.fill();

      const cg = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.08, cx, cy, r);
      cg.addColorStop(0, pal[0]!);
      cg.addColorStop(0.66, pal[1]!);
      cg.addColorStop(1, pal[2]!);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();
      // Luminous rim on dark boards so dark coins NEVER vanish into dark surfaces!
      ctx.strokeStyle = isDarkBoard && kind === 'black' ? '#7DD3FC' : isDarkBoard && kind === 'white' ? '#FEF08A' : pal[3]!;
      ctx.lineWidth = Math.max(isDarkBoard ? 1.8 : 0.8, r * (isDarkBoard ? 0.14 : 0.08));
      ctx.stroke();

      for (const ratio of [0.76, 0.56, 0.34]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
        ctx.strokeStyle =
          kind === 'queen' && ratio < 0.6
            ? 'rgba(254, 240, 138, 0.9)'
            : kind === 'black'
              ? isDarkBoard
                ? 'rgba(186,230,253,0.7)'
                : 'rgba(255,255,255,0.22)'
              : 'rgba(0,0,0,0.24)';
        ctx.lineWidth = Math.max(0.8, r * (isDarkBoard && kind === 'black' ? 0.08 : 0.055));
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.ellipse(cx - r * 0.28, cy - r * 0.32, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fill();
    };

    state.coins.forEach((c, idx) => {
      const f = animFrame?.coins[idx];
      if (f ? f[2] : c.pocketed) return;
      drawRealisticCoin(f ? f[0] : c.x, f ? f[1] : c.y, c.kind);
    });

    // Pro-level Aim Overlay: Ghost striker, target coin glow, FULL pocket-aligned deflection ray,
    // corner pocket bullseye highlight, striker follow-through vector & wall bank reflection!
    const drawAimOverlay = (sxV: number, syV: number, viewAngle: number, power: number, showPullAnchor: boolean) => {
      const sx = scale(sxV);
      const sy = scale(syV);
      const haloR = scale(12 + power * 4.5);
      const arrowColor = power > 0.78 ? '#EF4444' : power > 0.45 ? '#F59E0B' : '#10B981';

      ctx.save();
      // Power arc gauge sweeping smoothly around striker
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, haloR, viewAngle - Math.PI * power, viewAngle + Math.PI * power);
      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Pull-back anchor band
      if (showPullAnchor && pullVec) {
        const ax = sx + scale(pullVec.dx * 0.65);
        const ay = sy + scale(pullVec.dy * 0.65);
        ctx.strokeStyle = arrowColor;
        ctx.lineWidth = scale(0.9 + power * 1.1);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax, ay, scale(2.0), 0, Math.PI * 2);
        ctx.fillStyle = arrowColor;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        const backLen = scale(6 + power * 12);
        const ax = sx - Math.cos(viewAngle) * backLen;
        const ay = sy - Math.sin(viewAngle) * backLen;
        ctx.strokeStyle = arrowColor;
        ctx.lineWidth = scale(0.9 + power * 1.0);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax, ay, scale(1.7), 0, Math.PI * 2);
        ctx.fillStyle = arrowColor;
        ctx.fill();
      }

      // Bold gradient power arrow
      const arrowLen = scale(11 + power * 15);
      const px = sx + Math.cos(viewAngle) * arrowLen;
      const py = sy + Math.sin(viewAngle) * arrowLen;
      const pGrad = ctx.createLinearGradient(sx, sy, px, py);
      pGrad.addColorStop(0, '#FACC15');
      pGrad.addColorStop(0.55, '#F97316');
      pGrad.addColorStop(1, '#DC2626');
      ctx.strokeStyle = pGrad;
      ctx.lineWidth = scale(1.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Ray-cast precision guide (canonical world coords projected cleanly into view space)
      const preview = predictCarromAim(state.coins, turnSide, toWorldX(sxV), toWorldAngle(viewAngle));
      const hx = scale(toViewX(preview.hitX));
      const hy = scale(toViewY(preview.hitY));

      // Main dotted trajectory ray
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost striker ring at exact impact point
      ctx.beginPath();
      ctx.arc(hx, hy, scale(CARROM_STRIKER_RADIUS), 0, Math.PI * 2);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.3;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.stroke();

      if (preview.hitKind === 'coin' && preview.deflectDir) {
        const hitCoin = state.coins.find((c) => c.id === preview.coinId);
        const ddx = flip180 ? -preview.deflectDir[0] : preview.deflectDir[0];
        const ddy = flip180 ? -preview.deflectDir[1] : preview.deflectDir[1];

        if (hitCoin) {
          const tcx = scale(toViewX(hitCoin.x));
          const tcy = scale(toViewY(hitCoin.y));
          // Highlight ring on targeted coin!
          ctx.beginPath();
          ctx.arc(tcx, tcy, scale(CARROM_COIN_RADIUS + 0.9), 0, Math.PI * 2);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.8;
          ctx.stroke();

          // Check if coin deflection ray aligns cleanly with ANY corner pocket!
          let pocketHit: { px: number; py: number; dist: number } | null = null;
          for (const [pkx, pky] of CARROM_POCKETS) {
            const pvx = toViewX(pkx);
            const pvy = toViewY(pky);
            const vx = pvx - toViewX(hitCoin.x);
            const vy = pvy - toViewY(hitCoin.y);
            const proj = vx * ddx + vy * ddy;
            if (proj > 0) {
              const perp = Math.abs(vx * ddy - vy * ddx);
              if (perp <= CARROM_POCKET_RADIUS + 0.9) {
                if (!pocketHit || proj < pocketHit.dist) pocketHit = { px: pvx, py: pvy, dist: proj };
              }
            }
          }

          const dLen = pocketHit ? scale(pocketHit.dist) : scale(24 + power * 18);
          ctx.beginPath();
          ctx.moveTo(tcx, tcy);
          ctx.lineTo(tcx + ddx * dLen, tcy + ddy * dLen);
          ctx.strokeStyle = pocketHit ? '#4ADE80' : '#FACC15';
          ctx.lineWidth = pocketHit ? 3.8 : 3.2;
          ctx.setLineDash(pocketHit ? [] : [6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Corner pocket emerald bullseye glow when shot is lined up!
          if (pocketHit) {
            const ppx = scale(pocketHit.px);
            const ppy = scale(pocketHit.py);
            ctx.beginPath();
            ctx.arc(ppx, ppy, scale(CARROM_POCKET_RADIUS + 2.2), 0, Math.PI * 2);
            ctx.strokeStyle = '#4ADE80';
            ctx.lineWidth = 4;
            ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
            ctx.fill();
            ctx.stroke();
          }

          // Subtle cyan striker follow-through tangent vector after hitting the coin
          const vdx = Math.cos(viewAngle);
          const vdy = Math.sin(viewAngle);
          const dot = vdx * ddx + vdy * ddy;
          const fx = vdx - dot * ddx;
          const fy = vdy - dot * ddy;
          const fLen = Math.hypot(fx, fy);
          if (fLen > 0.15) {
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + (fx / fLen) * scale(12), hy + (fy / fLen) * scale(12));
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
            ctx.lineWidth = 1.9;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      } else if (preview.hitKind === 'wall') {
        // Wall bank-shot reflection preview ray!
        const minBound = 4.4 + CARROM_STRIKER_RADIUS + 0.6;
        const maxBound = CARROM_BOARD_SIZE - minBound;
        const hitVx = toViewX(preview.hitX);
        const hitVy = toViewY(preview.hitY);
        let rdx = Math.cos(viewAngle);
        let rdy = Math.sin(viewAngle);
        if (hitVx <= minBound || hitVx >= maxBound) rdx = -rdx;
        if (hitVy <= minBound || hitVy >= maxBound) rdy = -rdy;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + rdx * scale(22), hy + rdy * scale(22));
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    // 8. Striker coordinates (animated shot > Bot choreography > human baseline position!)
    const hideStriker = Boolean(animFrame?.striker[2]);
    const strikerVx = animFrame ? toViewX(animFrame.striker[0]) : botVisual ? botVisual.vx : viewBaselineX;
    const strikerVy = animFrame ? toViewY(animFrame.striker[1]) : activeViewBaselineY;

    if (!animFrame && !state.winnerPlayerId) {
      if (botVisual && botVisual.phase === 'aiming') {
        drawAimOverlay(botVisual.vx, activeViewBaselineY, botVisual.angleRad, botVisual.power, false);
      } else if (canAct && pullActive) {
        drawAimOverlay(viewBaselineX, activeViewBaselineY, aimViewAngleRad, aimPower, true);
      } else if (canAct && (hoverStriker || gesture === 'sliding')) {
        const sx = scale(viewBaselineX);
        const sy = scale(activeViewBaselineY);
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, scale(8.5), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. Realistic 3D layered striker disc
    if (!hideStriker) {
      const sx = scale(strikerVx);
      const sy = scale(strikerVy);
      const sr = scale(CARROM_STRIKER_RADIUS);

      ctx.beginPath();
      ctx.ellipse(sx + scale(0.55), sy + scale(1.0), sr * 1.03, sr * 0.95, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy + scale(0.55), sr, 0, Math.PI * 2);
      ctx.fillStyle = strikerSkin.outer;
      ctx.fill();

      const sg = ctx.createRadialGradient(sx - sr * 0.32, sy - sr * 0.32, sr * 0.1, sx, sy, sr);
      sg.addColorStop(0, strikerSkin.core);
      sg.addColorStop(0.54, strikerSkin.mid);
      sg.addColorStop(1, strikerSkin.outer);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = sg;
      ctx.fill();

      ctx.lineWidth = Math.max(2, sr * 0.14);
      ctx.strokeStyle = boardSkin.isDark && strikerSkin.id === 'obsidian-pro' ? '#67E8F9' : strikerSkin.ring;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = strikerSkin.emblem;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = strikerSkin.emblem;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(sx - sr * 0.26, sy - sr * 0.32, sr * 0.36, sr * 0.17, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.46)';
      ctx.fill();
    }

    // 10. Unmistakable Pocket Drop spiral-shrink animation + Ripple rings!
    for (const d of pocketDropsRef.current) {
      const t = Math.min(1, d.progress);
      const ease = 1 - Math.pow(1 - t, 3);
      const vx = toViewX(d.wx + (d.px - d.wx) * ease);
      const vy = toViewY(d.wy + (d.py - d.wy) * ease);
      const cx = scale(vx);
      const cy = scale(vy);
      const ppx = scale(toViewX(d.px));
      const ppy = scale(toViewY(d.py));

      ctx.save();
      // Expanding ripple ring around corner pocket
      ctx.beginPath();
      ctx.arc(ppx, ppy, scale(CARROM_POCKET_RADIUS + t * 5.2), 0, Math.PI * 2);
      ctx.strokeStyle = d.kind === 'striker' ? '#F87171' : d.kind === 'queen' ? '#FDE047' : '#4ADE80';
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Disc shrinking into the dark pocket well
      const dr = scale((d.kind === 'striker' ? CARROM_STRIKER_RADIUS : CARROM_COIN_RADIUS) * (1 - ease * 0.72));
      ctx.globalAlpha = Math.max(0, 1 - ease * 0.85);
      ctx.beginPath();
      ctx.arc(cx, cy, dr, 0, Math.PI * 2);
      ctx.fillStyle =
        d.kind === 'queen' ? '#DC2626' : d.kind === 'white' ? '#FEF3C7' : d.kind === 'striker' ? '#38BDF8' : '#334155';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // 11. Sparkle particles
    for (const p of particlesRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(scale(toViewX(p.x)), scale(toViewY(p.y)), scale(0.9 * p.life + 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 12. Crisp floating score popups (+1 / +10 / +20 / +50 / FOUL)
    for (const pp of popupsRef.current) {
      const vx = toViewX(pp.wx);
      const vy = toViewY(pp.wy);
      const px = Math.max(scale(14), Math.min(S - scale(14), scale(vx)));
      const py = Math.max(scale(12), scale(vy) - (1 - pp.life) * scale(10));
      ctx.save();
      ctx.globalAlpha = Math.min(1, pp.life * 1.4);
      ctx.font = `900 ${Math.round(scale(4.6))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = scale(1.0);
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(pp.text, px, py);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, px, py);
      ctx.restore();
    }
  };

  renderCanvasRef.current = drawBoardNow;

  useEffect(() => {
    renderCanvasRef.current();
  }, [
    state.coins,
    state.winnerPlayerId,
    viewBaselineX,
    activeViewBaselineY,
    turnSide,
    flip180,
    canAct,
    isAnimating,
    botPhaseLabel,
    hoverStriker,
    gesture,
    pullActive,
    pullVec,
    aimViewAngleRad,
    aimPower,
    boardSkin,
    strikerSkin,
    coinSkin,
  ]);

  const toViewPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CARROM_BOARD_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CARROM_BOARD_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canAct || isAnimating || botPhaseLabel || state.winnerPlayerId) return;
    audioManager.unlock();
    const pt = toViewPoint(e);
    const distToStriker = Math.hypot(pt.x - viewBaselineX, pt.y - activeViewBaselineY);
    const nearBaseline = Math.abs(pt.y - activeViewBaselineY) <= 13.5 && pt.x >= 16 && pt.x <= 84;

    if (distToStriker <= 13.5) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setGesture('sliding');
      setPullVec({ dx: 0, dy: 0 });
      return;
    }
    if (nearBaseline) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setViewBaselineX(Math.max(24.5, Math.min(75.5, pt.x)));
      setGesture('sliding');
      setPullVec({ dx: 0, dy: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toViewPoint(e);
    if (gesture === 'idle') {
      setHoverStriker(Math.hypot(pt.x - viewBaselineX, pt.y - activeViewBaselineY) <= 11);
      return;
    }
    const dx = pt.x - viewBaselineX;
    const dy = pt.y - activeViewBaselineY;
    const pullMag = Math.hypot(dx, dy);

    if (gesture === 'sliding') {
      // Super fluid 360° aiming: pull away gently in ANY direction to aim opposite!
      if (Math.abs(dy) >= 3.2 || (pullMag >= 5.2 && Math.abs(dy) >= 1.8)) {
        setGesture('aiming');
        setPullVec({ dx, dy });
      } else {
        setViewBaselineX(Math.max(24.5, Math.min(75.5, pt.x)));
      }
      return;
    }
    if (gesture === 'aiming') {
      if (pullMag < 2.6) {
        setGesture('sliding');
        setPullVec({ dx: 0, dy: 0 });
      } else {
        setPullVec({ dx, dy });
      }
    }
  };

  const handlePointerUp = () => {
    if (gesture === 'aiming' && pullVec && Math.hypot(pullVec.dx, pullVec.dy) >= 3.2) {
      const viewAngle = Math.atan2(-pullVec.dy, -pullVec.dx);
      onAction({
        type: 'shoot',
        baselineX: toWorldX(viewBaselineX),
        angleRad: toWorldAngle(viewAngle),
        power: Math.min(1, Math.max(0.18, (Math.hypot(pullVec.dx, pullVec.dy) - 2.4) / 25)),
        speedMode,
      });
    }
    setGesture('idle');
    setPullVec(null);
  };

  // Show `mySide` player on the left (bottom baseline), opponent on the right (top baseline)!
  const myPlayer = state.playerOrder.find((p) => state.sides[p] === mySide) ?? state.playerOrder[0]!;
  const oppPlayer = state.playerOrder.find((p) => p !== myPlayer) ?? state.playerOrder[1] ?? myPlayer;
  const myCoinDot = mySide === 'white'
    ? 'from-[#FFFDF5] to-[#C8A26A] border-amber-200'
    : boardSkin.isDark
      ? 'from-[#94A3B8] to-[#334155] border-sky-300'
      : 'from-[#475569] to-[#020617] border-slate-400';
  const oppCoinDot = mySide === 'white'
    ? boardSkin.isDark
      ? 'from-[#94A3B8] to-[#334155] border-sky-300'
      : 'from-[#475569] to-[#020617] border-slate-400'
    : 'from-[#FFFDF5] to-[#C8A26A] border-amber-200';

  const stylePickers = (
    <>
      <div>
        <span className="block font-bold text-amber-200 mb-1">Board Finish ({BOARD_SKINS.length})</span>
        <div className="flex flex-wrap gap-1.5">
          {BOARD_SKINS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBoardSkinId(b.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold',
                boardSkinId === b.id ? 'border-amber-300 bg-amber-400/25' : 'border-white/20 bg-black/25',
              )}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: b.frameInner }} />
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block font-bold text-amber-200 mb-1">Striker Design ({STRIKER_SKINS.length})</span>
        <div className="flex flex-wrap gap-1.5">
          {STRIKER_SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStrikerSkinId(s.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold',
                strikerSkinId === s.id ? 'border-amber-300 bg-amber-400/25' : 'border-white/20 bg-black/25',
              )}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: s.mid }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block font-bold text-amber-200 mb-1">Coin Set ({COIN_SKINS.length})</span>
        <div className="flex flex-wrap gap-1.5">
          {COIN_SKINS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCoinSkinId(c.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold',
                coinSkinId === c.id ? 'border-amber-300 bg-amber-400/25' : 'border-white/20 bg-black/25',
              )}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: c.queen[1] }} />
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div
      className="vt-wings vt-wings-padded w-full max-w-[var(--vt-board,460px)] rounded-3xl p-2.5 sm:p-3.5 shadow-2xl space-y-2.5"
      style={{ background: boardSkin.backdrop }}
    >
      {/* Top Vs Score Header */}
      <div className="vt-wing-l vt-wing-stack flex items-center justify-between gap-2 text-white">
        <div
          className={cn(
            'flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 min-w-0 flex-1 transition-all',
            state.currentTurnPlayerId === myPlayer && !state.winnerPlayerId
              ? 'border-amber-400 bg-white/15 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
              : 'border-white/15 bg-black/25 opacity-80',
          )}
        >
          <span className={cn('h-6 w-6 rounded-full border-2 bg-gradient-to-br shrink-0 shadow', myCoinDot)} />
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold truncate leading-tight">{playerName(myPlayer)}</p>
            <p className="text-xs font-black text-amber-300 tabular-nums leading-tight">{state.scores[myPlayer] ?? 0}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!onStage && (
            <button
              type="button"
              aria-label={sfxMuted ? 'Unmute sounds' : 'Mute sounds'}
              onClick={() => {
                const next = !sfxMuted;
                setSfxMuted(next);
                audioManager.configure({ sfxEnabled: !next });
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/25 bg-black/30 text-white"
            >
              {sfxMuted ? <VolumeX className="h-4 w-4 opacity-70" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
            </button>
          )}
          {!gameFullscreen && (
            <button
              type="button"
              aria-label="Board and striker styles"
              onClick={() => setShowCustom((v) => !v)}
              className={cn(
                'inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-[10px] font-bold',
                showCustom ? 'border-amber-300 bg-amber-400 text-slate-950' : 'border-white/25 bg-black/30 text-white',
              )}
            >
              <Palette className="h-3.5 w-3.5" /> Style
            </button>
          )}
        </div>

        <div
          className={cn(
            'flex items-center justify-end gap-2 rounded-2xl border px-2.5 py-1.5 min-w-0 flex-1 text-right transition-all',
            state.currentTurnPlayerId === oppPlayer && !state.winnerPlayerId
              ? 'border-amber-400 bg-white/15 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
              : 'border-white/15 bg-black/25 opacity-80',
          )}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold truncate leading-tight">{playerName(oppPlayer)}</p>
            <p className="text-xs font-black text-amber-300 tabular-nums leading-tight">{state.scores[oppPlayer] ?? 0}</p>
          </div>
          <span className={cn('h-6 w-6 rounded-full border-2 bg-gradient-to-br shrink-0 shadow', oppCoinDot)} />
        </div>
      </div>

      {/* Style Badge + Free Style Race Progress */}
      <div className="vt-wing-l space-y-1.5">
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-white/95">
          <span className="rounded-full border border-white/25 bg-black/30 px-2.5 py-0.5 uppercase tracking-wide">
            {state.gameStyle === 'freestyle'
              ? `Free Style · W:20 B:10 Q:50 → ${state.targetScore ?? 120}`
              : state.gameStyle === 'disc-pool'
                ? 'Disc Pool · No Queen'
                : 'Classic Carrom'}
          </span>
        </div>
        {state.gameStyle === 'freestyle' && (
          <div className="grid grid-cols-2 gap-2 px-1">
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.min(100, ((state.scores[myPlayer] ?? 0) / (state.targetScore ?? 120)) * 100)}%` }}
              />
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden flex justify-end">
              <div
                className="h-full rounded-full bg-gradient-to-l from-sky-300 to-pink-400 transition-all duration-300"
                style={{ width: `${Math.min(100, ((state.scores[oppPlayer] ?? 0) / (state.targetScore ?? 120)) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <StageOptions
        inline={
          !gameFullscreen && showCustom ? (
            <div className="rounded-2xl border border-white/20 bg-black/75 p-3 space-y-2 text-[11px] text-white max-h-[260px] overflow-y-auto">
              {stylePickers}
            </div>
          ) : null
        }
      >
        <details className="rounded-2xl bg-black/25 px-4 py-3 text-sm text-white">
          <summary className="cursor-pointer font-bold">Board, striker and coins</summary>
          <div className="mt-3 space-y-3">{stylePickers}</div>
        </details>
      </StageOptions>

      {/* Full 360° Carrom Canvas */}
      <canvas
        ref={canvasRef}
        width={680}
        height={680}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { setGesture('idle'); setPullVec(null); }}
        onPointerLeave={() => { if (gesture === 'idle') setHoverStriker(false); }}
        className={cn(
          'vt-wing-board w-full aspect-square rounded-[22px] shadow-[0_18px_36px_rgba(0,0,0,0.58)] touch-none select-none',
          gesture !== 'idle' ? 'cursor-grabbing' : hoverStriker ? 'cursor-grab' : 'cursor-default',
        )}
        aria-label="Realistic Carrom board — slide striker along line, pull back in any 360° direction to aim opposite, release to shoot"
      />

      {/* Speed Selector + Break + Live Action Status */}
      <div className="vt-wing-r rounded-2xl border border-white/15 bg-black/30 px-2.5 py-2 space-y-1.5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpeedMode(sp.id)}
                className={cn(
                  'rounded-lg px-2 py-0.5 text-[10px] font-bold transition-all',
                  speedMode === sp.id ? 'bg-amber-400 text-slate-950 shadow' : 'bg-white/10 text-white/80 hover:bg-white/20',
                )}
              >
                {sp.label}
              </button>
            ))}
          </div>
          {canAct && !isAnimating && !botPhaseLabel && !state.winnerPlayerId && (
            <Button
              size="sm"
              variant="accent"
              onClick={() =>
                onAction({
                  type: 'shoot',
                  baselineX: toWorldX(viewBaselineX),
                  angleRad: toWorldAngle(Math.atan2(50 - activeViewBaselineY, 50 - viewBaselineX)),
                  power: 0.92,
                  speedMode,
                })
              }
            >
              Break!
            </Button>
          )}
        </div>
        <p className="text-xs text-white/85">
          {pullActive
            ? `⚡ 360° Aim · Power ${Math.round(aimPower * 100)}% — Release to shoot!`
            : botPhaseLabel
              ? botPhaseLabel === 'sliding'
                ? '🤖 Bot is positioning striker...'
                : '🎯 Bot is aiming shot...'
              : state.winnerPlayerId
                ? `🏆 ${playerName(state.winnerPlayerId)} Wins!`
                : !canAct && state.currentTurnPlayerId.startsWith('Bot')
                  ? '🤖 Bot is thinking...'
                  : state.lastEvent}
        </p>
      </div>
    </div>
  );
};
