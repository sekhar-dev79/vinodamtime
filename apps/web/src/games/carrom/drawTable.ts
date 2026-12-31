import {
  boardToSeat, CARROM_BASELINE_Y, CARROM_COIN_RADIUS, CARROM_FRAME, CARROM_POCKET_RADIUS, CARROM_POCKETS, CARROM_STRIKER_RADIUS, predictCarromAim, seatToBoard,
  type CarromDisc, type CarromSeat,
} from '@vinodam/game-carrom';
import type { DiscSprite } from './paint';

export interface Sprites {
  board: HTMLCanvasElement;
  white: DiscSprite;
  black: DiscSprite;
  queen: DiscSprite;
  striker: DiscSprite;
}

export interface Puff {
  x: number;
  y: number;
  born: number;
  strength: number;
}

/** A disc tipping into a pocket */
export interface Drop {
  sprite: keyof Omit<Sprites, 'board'>;
  from: [number, number];
  to: [number, number];
  /** How far it had turned */
  angle?: number;
  born: number;
}

/** Where the striker just was, for the streak behind a moving one */
export interface TrailPoint {
  x: number;
  y: number;
  born: number;
}

export interface TableScene {
  /** Coins in board coordinates; `scale` grows a coin that is being put back */
  coins: ReadonlyArray<{ kind: CarromDisc['kind']; x: number; y: number; hidden: boolean; angle?: number; scale?: number }>;
  striker: { x: number; y: number; angle?: number } | null;
  /** Turn of the board in radians: the viewer's side is always at the bottom */
  turn: number;
  puffs: ReadonlyArray<Puff>;
  drops: ReadonlyArray<Drop>;
  trail: ReadonlyArray<TrailPoint>;
  /** Red, green and blue of the streak, as in "255, 200, 80" */
  trailColor: string;
  aim: { seat: CarromSeat; baselineX: number; angleRad: number; power: number; coins: ReadonlyArray<CarromDisc>; guide: 'full' | 'short' | 'off' } | null;
  /** The striker may be placed or aimed now */
  ready: boolean;
  now: number;
}

export const DROP_MS = 230;
export const PUFF_MS = 420;
export const TRAIL_MS = 170;
const powerColor = (p: number) => (p > 0.75 ? '#FF5A4E' : p > 0.42 ? '#FFB020' : '#4ADE80');

export function drawTable(ctx: CanvasRenderingContext2D, S: number, sprites: Sprites, scene: TableScene): void {
  const u = S / 100;
  const cos = Math.cos(scene.turn);
  const sin = Math.sin(scene.turn);
  const at = (x: number, y: number): [number, number] => {
    const dx = x - 50;
    const dy = y - 50;
    return [(50 + dx * cos - dy * sin) * u, (50 + dx * sin + dy * cos) * u];
  };
  const stamp = (sprite: DiscSprite, x: number, y: number, scale = 1, angle = 0) => {
    const size = sprite.body.width * scale;
    ctx.drawImage(sprite.body, x - size / 2, y - size / 2, size, size);
    const c = Math.cos(angle + scene.turn);
    const s = Math.sin(angle + scene.turn);
    ctx.setTransform(c, s, -s, c, x, y);
    ctx.drawImage(sprite.marks, -size / 2, -size / 2, size, size);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  const shadow = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.ellipse(x + r * 0.2, y + r * 0.42, r * 1.02, r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(scene.turn);
  ctx.drawImage(sprites.board, -S / 2, -S / 2);
  ctx.restore();

  for (const d of scene.drops) {
    const t = Math.min(1, (scene.now - d.born) / DROP_MS);
    const [fx, fy] = at(...d.from);
    const [px, py] = at(...d.to);
    ctx.globalAlpha = 1 - t * 0.75;
    stamp(sprites[d.sprite], fx + (px - fx) * Math.min(1, t * 1.6), fy + (py - fy) * Math.min(1, t * 1.6), 1 - t * 0.45, d.angle);
    ctx.globalAlpha = 1;
  }

  // A streak that thins out behind the striker; a slow one leaves next to nothing
  ctx.fillStyle = `rgba(${scene.trailColor}, 0.13)`;
  for (let i = 1; i < scene.trail.length; i++) {
    const a = scene.trail[i - 1]!;
    const b = scene.trail[i]!;
    if (b.born - a.born > 90) continue;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.6);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const life = 1 - (scene.now - a.born - (b.born - a.born) * t) / TRAIL_MS;
      if (life <= 0) continue;
      ctx.beginPath();
      ctx.arc(...at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), CARROM_STRIKER_RADIUS * 0.92 * life * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(20, 8, 0, 0.34)';
  for (const c of scene.coins) {
    if (!c.hidden) shadow(...at(c.x, c.y), CARROM_COIN_RADIUS * u);
  }
  if (scene.striker) shadow(...at(scene.striker.x, scene.striker.y), CARROM_STRIKER_RADIUS * u);
  for (const c of scene.coins) {
    if (!c.hidden) stamp(sprites[c.kind], ...at(c.x, c.y), c.scale ?? 1, c.angle);
  }

  const { aim } = scene;
  if (aim) drawAim(ctx, u, at, aim);

  if (scene.striker) {
    const [x, y] = at(scene.striker.x, scene.striker.y);
    if (scene.ready && !aim) {
      const pulse = 0.5 + 0.5 * Math.sin(scene.now / 260);
      ctx.beginPath();
      ctx.arc(x, y, (CARROM_STRIKER_RADIUS + 1 + pulse * 1.1) * u, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.85 - pulse * 0.45})`;
      ctx.lineWidth = 0.55 * u;
      ctx.stroke();
    }
    stamp(sprites.striker, x, y, 1, scene.striker.angle);
  }

  for (const p of scene.puffs) {
    const t = (scene.now - p.born) / PUFF_MS;
    if (t >= 1) continue;
    const [x, y] = at(p.x, p.y);
    ctx.beginPath();
    ctx.arc(x, y, (0.6 + t * 4.4 * p.strength) * u, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - t) * p.strength})`;
    ctx.lineWidth = 0.5 * u * (1 - t);
    ctx.stroke();
  }
}

function drawAim(ctx: CanvasRenderingContext2D, u: number, at: (x: number, y: number) => [number, number], aim: NonNullable<TableScene['aim']>) {
  const { seat, baselineX, angleRad, power, coins, guide } = aim;
  const p = (x: number, y: number) => at(...seatToBoard(seat, x, y));
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const start: [number, number] = [baselineX, CARROM_BASELINE_Y];
  const color = powerColor(power);
  const line = (a: [number, number], b: [number, number], stroke: string, width: number, dash: number[] = []) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width * u;
    ctx.setLineDash(dash.map((d) => d * u));
    ctx.stroke();
    ctx.setLineDash([]);
  };
  ctx.lineCap = 'round';

  // Power ring around the striker, and the pull behind it like a drawn bow
  const [sx, sy] = p(...start);
  ctx.beginPath();
  ctx.arc(sx, sy, 7.2 * u, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  const [ax, ay] = p(start[0] - dx, start[1] - dy);
  const behind = Math.atan2(ay - sy, ax - sx);
  ctx.beginPath();
  ctx.arc(sx, sy, 7.2 * u, behind - Math.PI * power, behind + Math.PI * power);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  // Beads on the pulled side, an arrow on the side the striker will go
  for (let i = 0; i < 4; i++) {
    const [bx, by] = p(start[0] - dx * (9.6 + i * (1.2 + power * 1.8)), start[1] - dy * (9.6 + i * (1.2 + power * 1.8)));
    ctx.beginPath();
    ctx.arc(bx, by, (0.75 - i * 0.12) * u, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.95 - i * 0.2;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const hit = predictCarromAim(coins, seat, baselineX, angleRad);
  const scratch = hit.hitKind === 'pocket';
  const [gx, gy] = p(hit.hitX, hit.hitY);
  if (guide !== 'off') {
    line([sx, sy], [gx, gy], 'rgba(0,0,0,0.42)', 1.15);
    line([sx, sy], [gx, gy], scratch ? '#FF6B5E' : 'rgba(255,255,255,0.96)', 0.5);
  }
  // Close to its target the arrow draws in, so it never covers what will be hit
  const gap = guide === 'off' ? Infinity : Math.hypot(hit.hitX - start[0], hit.hitY - start[1]);
  const tip = Math.min(9.5 + power * 9, gap - CARROM_STRIKER_RADIUS - 2.8);
  if (tip > CARROM_STRIKER_RADIUS) {
    const wing = 1.9;
    ctx.beginPath();
    ctx.moveTo(...p(start[0] + dx * (tip + 2.6), start[1] + dy * (tip + 2.6)));
    ctx.lineTo(...p(start[0] + dx * tip - dy * wing, start[1] + dy * tip + dx * wing));
    ctx.lineTo(...p(start[0] + dx * (tip + 0.7), start[1] + dy * (tip + 0.7)));
    ctx.lineTo(...p(start[0] + dx * tip + dy * wing, start[1] + dy * tip - dx * wing));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 0.35 * u;
    ctx.stroke();
    ctx.fill();
  }
  if (guide === 'off') return;

  ctx.beginPath();
  ctx.arc(gx, gy, CARROM_STRIKER_RADIUS * u, 0, Math.PI * 2);
  ctx.fillStyle = scratch ? 'rgba(255,80,66,0.35)' : 'rgba(255,255,255,0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 0.95 * u;
  ctx.stroke();
  ctx.strokeStyle = scratch ? '#FF6B5E' : '#fff';
  ctx.lineWidth = 0.45 * u;
  ctx.stroke();

  if (hit.hitKind === 'coin' && hit.deflectDir) {
    const target = coins.find((c) => c.id === hit.coinId)!;
    const [cx, cy] = boardToSeat(seat, target.x, target.y);
    const [nx, ny] = hit.deflectDir;
    // The coin stops at the cushion, and so does its line
    const edge = CARROM_FRAME + CARROM_COIN_RADIUS;
    const room = (from: number, step: number) => (step > 1e-6 ? (100 - edge - from) / step : step < -1e-6 ? (edge - from) / step : Infinity);
    const reach = Math.max(0, Math.min(guide === 'short' ? 9 : 10 + 26 * (hit.fullness ?? 0), room(cx, nx), room(cy, ny)));
    // Would it drop? Light the pocket up when the line runs into one
    const pocket = guide === 'full' ? CARROM_POCKETS.find(([px, py]) => {
      const along = (px - cx) * nx + (py - cy) * ny;
      return along > 0 && Math.abs((px - cx) * ny - (py - cy) * nx) < CARROM_POCKET_RADIUS * 0.8;
    }) : undefined;
    const tint = pocket ? '#4ADE80' : '#FFE27A';
    line(p(cx, cy), p(cx + nx * reach, cy + ny * reach), 'rgba(0,0,0,0.4)', 1.1);
    line(p(cx, cy), p(cx + nx * reach, cy + ny * reach), tint, 0.55);
    if (pocket) {
      const [px, py] = p(...pocket);
      ctx.beginPath();
      ctx.arc(px, py, (CARROM_POCKET_RADIUS + 1) * u, 0, Math.PI * 2);
      ctx.strokeStyle = tint;
      ctx.lineWidth = 0.7 * u;
      ctx.stroke();
    }
    if (guide === 'full') {
      // Where the heavier striker carries on to
      const [rx, ry] = hit.carryDir ?? [0, 0];
      line([gx, gy], p(hit.hitX + rx * 12, hit.hitY + ry * 12), 'rgba(255,255,255,0.6)', 0.35, [1.2, 1.2]);
    }
  } else if (guide === 'full' && hit.rebound) {
    // Off the cushion and on to the next thing in the way
    const end = p(hit.rebound.x, hit.rebound.y);
    line([gx, gy], end, 'rgba(0,0,0,0.3)', 0.8);
    line([gx, gy], end, hit.rebound.into === 'pocket' ? '#FF6B5E' : 'rgba(255,255,255,0.8)', 0.4, [1.4, 1.4]);
    if (hit.rebound.into === 'coin') {
      ctx.beginPath();
      ctx.arc(...end, CARROM_STRIKER_RADIUS * u, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 0.35 * u;
      ctx.stroke();
    }
  }
}
