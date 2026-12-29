import {
  boardToSeat, CARROM_BASELINE_Y, CARROM_COIN_RADIUS, CARROM_POCKET_RADIUS, CARROM_POCKETS, CARROM_STRIKER_RADIUS, predictCarromAim, seatToBoard,
  type CarromDisc, type CarromSeat,
} from '@vinodam/game-carrom';

export interface Sprites {
  board: HTMLCanvasElement;
  white: HTMLCanvasElement;
  black: HTMLCanvasElement;
  queen: HTMLCanvasElement;
  striker: HTMLCanvasElement;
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
  born: number;
}

export interface TableScene {
  /** Coins in board coordinates; `scale` grows a coin that is being put back */
  coins: ReadonlyArray<{ kind: CarromDisc['kind']; x: number; y: number; hidden: boolean; scale?: number }>;
  striker: { x: number; y: number } | null;
  /** Turn of the board in radians: the viewer's side is always at the bottom */
  turn: number;
  puffs: ReadonlyArray<Puff>;
  drops: ReadonlyArray<Drop>;
  aim: { seat: CarromSeat; baselineX: number; angleRad: number; power: number; coins: ReadonlyArray<CarromDisc>; guide: 'full' | 'short' | 'off' } | null;
  /** The striker may be placed or aimed now */
  ready: boolean;
  now: number;
}

export const DROP_MS = 230;
export const PUFF_MS = 420;
export const powerColor = (p: number) => (p > 0.75 ? '#FF5A4E' : p > 0.42 ? '#FFB020' : '#4ADE80');

export function drawTable(ctx: CanvasRenderingContext2D, S: number, sprites: Sprites, scene: TableScene): void {
  const u = S / 100;
  const cos = Math.cos(scene.turn);
  const sin = Math.sin(scene.turn);
  const at = (x: number, y: number): [number, number] => {
    const dx = x - 50;
    const dy = y - 50;
    return [(50 + dx * cos - dy * sin) * u, (50 + dx * sin + dy * cos) * u];
  };
  const stamp = (sprite: HTMLCanvasElement, x: number, y: number, scale = 1) => {
    const size = sprite.width * scale;
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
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
    stamp(sprites[d.sprite], fx + (px - fx) * Math.min(1, t * 1.6), fy + (py - fy) * Math.min(1, t * 1.6), 1 - t * 0.45);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = 'rgba(20, 8, 0, 0.34)';
  for (const c of scene.coins) {
    if (!c.hidden) shadow(...at(c.x, c.y), CARROM_COIN_RADIUS * u);
  }
  if (scene.striker) shadow(...at(scene.striker.x, scene.striker.y), CARROM_STRIKER_RADIUS * u);
  for (const c of scene.coins) {
    if (!c.hidden) stamp(sprites[c.kind], ...at(c.x, c.y), c.scale ?? 1);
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
    stamp(sprites.striker, x, y);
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
  line([sx, sy], p(start[0] - dx * (4 + power * 13), start[1] - dy * (4 + power * 13)), color, 1.1);

  if (guide === 'off') {
    line([sx, sy], p(start[0] + dx * 12, start[1] + dy * 12), 'rgba(255,255,255,0.9)', 0.55);
    return;
  }
  const hit = predictCarromAim(coins, seat, baselineX, angleRad);
  line([sx, sy], p(hit.hitX, hit.hitY), 'rgba(0,0,0,0.4)', 1.1);
  line([sx, sy], p(hit.hitX, hit.hitY), 'rgba(255,255,255,0.95)', 0.5);
  const [gx, gy] = p(hit.hitX, hit.hitY);
  ctx.beginPath();
  ctx.arc(gx, gy, CARROM_STRIKER_RADIUS * u, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 0.45 * u;
  ctx.stroke();

  if (hit.hitKind === 'coin' && hit.deflectDir) {
    const target = coins.find((c) => c.id === hit.coinId)!;
    const [cx, cy] = boardToSeat(seat, target.x, target.y);
    const [nx, ny] = hit.deflectDir;
    const reach = guide === 'short' ? 9 : 10 + 26 * (hit.fullness ?? 0);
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
      const along = dx * nx + dy * ny;
      const lost = 1.9 / 3.7; // (1 + bounce) / (1 + striker mass)
      const rx = dx - nx * along * lost;
      const ry = dy - ny * along * lost;
      line([gx, gy], p(hit.hitX + rx * 12, hit.hitY + ry * 12), 'rgba(255,255,255,0.6)', 0.35, [1.2, 1.2]);
    }
  } else if (guide === 'full') {
    const flipX = hit.hitX < 8 || hit.hitX > 92;
    const flipY = hit.hitY < 8 || hit.hitY > 92;
    line([gx, gy], p(hit.hitX + (flipX ? -dx : dx) * 18, hit.hitY + (flipY ? -dy : dy) * 18), 'rgba(255,255,255,0.6)', 0.4, [1.4, 1.4]);
  }
}
