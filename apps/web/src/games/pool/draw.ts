import { BALL_R, FOOT_Y, HEAD_Y, POCKETS, RAILS, TABLE_L, TABLE_W } from '@vinodam/game-pool';

export const POOL_CLOTHS = {
  blue: { label: 'Blue cloth', swatch: '#1C6FB3', isDark: true, cloth: ['#2B86CC', '#155A94'], cushion: '#0F4C80', wood: ['#7A431C', '#4B2509'], line: 'rgba(255,255,255,0.35)' },
  green: { label: 'Green cloth', swatch: '#177A4A', isDark: true, cloth: ['#23975D', '#0F6239'], cushion: '#0B4F2D', wood: ['#6B3A17', '#3F1F08'], line: 'rgba(255,255,255,0.35)' },
  wine: { label: 'Wine cloth', swatch: '#8B1E3F', isDark: true, cloth: ['#A32B50', '#6B1230'], cushion: '#520B23', wood: ['#2E2A2B', '#141112'], line: 'rgba(255,255,255,0.32)' },
  slate: { label: 'Grey cloth', swatch: '#59636F', isDark: true, cloth: ['#6B7683', '#434C57'], cushion: '#333B45', wood: ['#C49A62', '#8A6231'], line: 'rgba(255,255,255,0.35)' },
} as const;
export type PoolClothId = keyof typeof POOL_CLOTHS;

export const BALL_COLOR: Record<number, string> = { 1: '#F2B80C', 2: '#1F55C4', 3: '#DB2B2B', 4: '#6A2C91', 5: '#F07A1C', 6: '#12814A', 7: '#8C1D2C', 8: '#15171C' };
export const ballColor = (n: number): string => (n === 0 ? '#F8F6EE' : BALL_COLOR[n > 8 ? n - 8 : n]!);

/** Wood round the cloth, in table inches */
export const RIM = 5.2;

export type Turn3 = Float64Array;
export const upright = (n: number): Turn3 => {
  // Each ball starts turned a little its own way
  const m = Float64Array.from([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  return rotate(rotate(m, 0.5 * Math.sin(n * 7), 0.5 * Math.cos(n * 5), 0, 1), 0, 0, Math.sin(n * 3), 1);
};
/** Turns an orientation by a spin for `dt` seconds */
export function rotate(m: Turn3, wx: number, wy: number, wz: number, dt: number): Turn3 {
  const w = Math.hypot(wx, wy, wz);
  if (w < 1e-6) return m;
  const a = w * dt;
  const [x, y, z] = [wx / w, wy / w, wz / w];
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  const o = new Float64Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = r[i * 3]! * m[j]! + r[i * 3 + 1]! * m[3 + j]! + r[i * 3 + 2]! * m[6 + j]!;
  return o;
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const labels = new Map<number, Uint8ClampedArray>();
const LABEL = 48;
/** The number in its white circle, kept as a picture that is wrapped round the ball */
function label(n: number): Uint8ClampedArray {
  let l = labels.get(n);
  if (!l) {
    const c = document.createElement('canvas');
    c.width = c.height = LABEL;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, LABEL, LABEL);
    g.fillStyle = '#14161B';
    g.font = `900 ${n > 9 ? 26 : 32}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), LABEL / 2, LABEL / 2 + 2);
    l = g.getImageData(0, 0, LABEL, LABEL).data;
    labels.set(n, l);
  }
  return l;
}

const sprites = new Map<number, { c: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData; size: number }>();
/** Paints one ball pixel by pixel, so its stripe and number roll with it */
export function ballSprite(n: number, m: Turn3, px: number, land = false): HTMLCanvasElement {
  const size = Math.max(8, Math.ceil(px) + 2);
  let s = sprites.get(n);
  if (!s || s.size !== size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    s = { c, g, img: g.createImageData(size, size), size };
    sprites.set(n, s);
  }
  const { data } = s.img;
  const r = px / 2;
  const mid = (size - 1) / 2;
  const base = rgb(ballColor(n));
  const cream = rgb('#F8F6EE');
  const text = n > 0 ? label(n) : null;
  let k = 0;
  for (let py = 0; py < size; py++) {
    for (let pxx = 0; pxx < size; pxx++, k += 4) {
      const sx = (pxx - mid) / r;
      const sy = (py - mid) / r;
      const d2 = sx * sx + sy * sy;
      if (d2 > 1.12) { data[k + 3] = 0; continue; }
      const nz = Math.sqrt(Math.max(0, 1 - d2));
      // Screen to table: the table lies on its side on a wide screen
      const x = land ? sy : sx;
      const y = land ? -sx : sy;
      const bx = m[0]! * x + m[3]! * y + m[6]! * nz;
      const by = m[1]! * x + m[4]! * y + m[7]! * nz;
      const bz = m[2]! * x + m[5]! * y + m[8]! * nz;
      let col = base;
      if (n > 8 && Math.abs(by) > 0.56) col = cream;
      if (n === 0) {
        // Six small dots show how the white ball turns
        const a = Math.max(Math.abs(bx), Math.abs(by), Math.abs(bz));
        if (a > 0.978) col = [196, 52, 48];
      }
      let [cr, cg, cb] = col;
      if (text && Math.abs(bz) > 0.84) {
        const u = Math.round((bx / 0.543 / 2 + 0.5) * (LABEL - 1));
        const v = Math.round((((bz > 0 ? 1 : -1) * by) / 0.543 / 2 + 0.5) * (LABEL - 1));
        const at = (Math.max(0, Math.min(LABEL - 1, v)) * LABEL + Math.max(0, Math.min(LABEL - 1, u))) * 4;
        cr = text[at]!; cg = text[at + 1]!; cb = text[at + 2]!;
      }
      const light = Math.max(0, -0.42 * sx - 0.52 * sy + 0.74 * nz);
      const shade = 0.34 + 0.72 * light;
      const shine = Math.pow(Math.max(0, -0.36 * sx - 0.46 * sy + 0.81 * nz), 60) * 235;
      const rim = d2 > 0.72 ? 1 - (d2 - 0.72) * 0.9 : 1;
      data[k] = cr * shade * rim + shine;
      data[k + 1] = cg * shade * rim + shine;
      data[k + 2] = cb * shade * rim + shine;
      data[k + 3] = d2 <= 0.94 ? 255 : Math.max(0, 255 * (1.06 - d2) / 0.12);
    }
  }
  s.g.putImageData(s.img, 0, 0);
  return s.c;
}

/** Everything on the table that never moves, painted once in table units */
export function paintTable(g: CanvasRenderingContext2D, skin: PoolClothId): void {
  const p = POOL_CLOTHS[skin];
  const wood = g.createLinearGradient(0, -RIM, TABLE_W, TABLE_L + RIM);
  wood.addColorStop(0, p.wood[0]);
  wood.addColorStop(0.5, p.wood[1]);
  wood.addColorStop(1, p.wood[0]);
  g.fillStyle = wood;
  g.beginPath();
  g.roundRect(-RIM, -RIM, TABLE_W + 2 * RIM, TABLE_L + 2 * RIM, 4.2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 0.35;
  g.beginPath();
  g.roundRect(-RIM + 0.6, -RIM + 0.6, TABLE_W + 2 * RIM - 1.2, TABLE_L + 2 * RIM - 1.2, 3.7);
  g.stroke();

  // The cloth under the cushions, a shade darker
  g.fillStyle = p.cushion;
  g.fillRect(-1.9, -1.9, TABLE_W + 3.8, TABLE_L + 3.8);
  const cloth = g.createRadialGradient(TABLE_W / 2, TABLE_L * 0.42, 6, TABLE_W / 2, TABLE_L / 2, TABLE_L * 0.68);
  cloth.addColorStop(0, p.cloth[0]);
  cloth.addColorStop(1, p.cloth[1]);
  g.fillStyle = cloth;
  g.fillRect(0, 0, TABLE_W, TABLE_L);
  // Cushion noses catch the lamp
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 0.28;
  g.lineCap = 'round';
  for (const r of RAILS) {
    if (r.jaw) continue;
    g.beginPath();
    g.moveTo(r.x1, r.y1);
    g.lineTo(r.x2, r.y2);
    g.stroke();
  }
  const edge = g.createLinearGradient(0, 0, 1.6, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.34)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 1.6, TABLE_L);
  const edgeTop = g.createLinearGradient(0, 0, 0, 1.6);
  edgeTop.addColorStop(0, 'rgba(0,0,0,0.34)');
  edgeTop.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edgeTop;
  g.fillRect(0, 0, TABLE_W, 1.6);

  g.strokeStyle = p.line;
  g.lineWidth = 0.22;
  g.beginPath();
  g.moveTo(0, HEAD_Y);
  g.lineTo(TABLE_W, HEAD_Y);
  g.stroke();
  g.fillStyle = p.line;
  g.beginPath();
  g.arc(TABLE_W / 2, FOOT_Y, 0.45, 0, 7);
  g.fill();

  for (const [i, k] of POCKETS.entries()) {
    const side = i === 2 || i === 3;
    const r = side ? 3 : 3.5;
    const x = k.x + (side ? (k.x < 0 ? -0.2 : 0.2) : 0);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.arc(x, k.y, r + 0.7, 0, 7); g.fill();
    const hole = g.createRadialGradient(x, k.y + 0.6, 0.3, x, k.y, r);
    hole.addColorStop(0, '#000');
    hole.addColorStop(1, '#10131A');
    g.fillStyle = hole;
    g.beginPath(); g.arc(x, k.y, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(212,175,95,0.75)';
    g.lineWidth = 0.4;
    g.beginPath(); g.arc(x, k.y, r + 0.35, 0, 7); g.stroke();
  }
  // Sights on the wood
  g.fillStyle = '#F3E9CF';
  const sight = (x: number, y: number) => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-0.42, -0.42, 0.84, 0.84); g.restore(); };
  for (const q of [1, 2, 3, 5, 6, 7]) for (const x of [-3.7, TABLE_W + 3.7]) sight(x, (TABLE_L * q) / 8);
  for (const q of [1, 2, 3]) for (const y of [-3.7, TABLE_L + 3.7]) sight((TABLE_W * q) / 4, y);
}

export { BALL_R };
