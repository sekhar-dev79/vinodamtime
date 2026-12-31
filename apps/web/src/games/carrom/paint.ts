import {
  CARROM_BASE_CIRCLE_RADIUS, CARROM_BASELINE_MAX, CARROM_BASELINE_MIN, CARROM_BASELINE_Y, CARROM_COIN_RADIUS, CARROM_FRAME,
  CARROM_POCKET_RADIUS, CARROM_POCKETS, CARROM_STRIKER_RADIUS, type CarromCoinKind,
} from '@vinodam/game-carrom';
import type { BoardSkin, COIN_SKINS, STRIKER_SKINS } from './skins';

type Ctx = CanvasRenderingContext2D;
export type CoinSkin = (typeof COIN_SKINS)[number];
export type StrikerSkin = (typeof STRIKER_SKINS)[number];

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function paintPattern(ctx: Ctx, skin: BoardSkin, S: number, scale: (v: number) => number, pad: number) {
  if (skin.pattern === 'carbon') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = scale(0.9);
    for (let d = -S; d < S * 2; d += scale(2.8)) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + S, S);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    for (let d = -S; d < S * 2; d += scale(2.8)) {
      ctx.beginPath();
      ctx.moveTo(d + S, 0);
      ctx.lineTo(d, S);
      ctx.stroke();
    }
  } else if (skin.pattern === 'galaxy') {
    for (let i = 0; i < 95; i++) {
      const sx = pad + (((i * 97) % 100) / 100) * (S - pad * 2);
      const sy = pad + (((i * 53 + 17) % 100) / 100) * (S - pad * 2);
      const sr = scale(0.18 + (i % 3) * 0.14);
      ctx.fillStyle = i % 5 === 0 ? '#67E8F9' : i % 7 === 0 ? '#F9A8D4' : '#FFFFFF';
      ctx.globalAlpha = 0.28 + (i % 4) * 0.16;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'artdeco') {
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.16)';
    ctx.lineWidth = scale(0.42);
    for (let r = 0; r < 24; r++) {
      ctx.rotate(Math.PI / 12);
      ctx.beginPath();
      ctx.moveTo(scale(16), 0);
      ctx.lineTo(scale(48), 0);
      ctx.stroke();
    }
    ctx.restore();
  } else if (skin.pattern === 'lotus' || skin.pattern === 'peacock') {
    ctx.save();
    ctx.translate(S / 2, S / 2);
    const count = skin.pattern === 'lotus' ? 16 : 12;
    for (let i = 0; i < count; i++) {
      ctx.rotate((Math.PI * 2) / count);
      ctx.beginPath();
      ctx.ellipse(0, -scale(19), scale(2.8), scale(6.4), 0, 0, Math.PI * 2);
      ctx.fillStyle = skin.pattern === 'lotus' ? 'rgba(190, 24, 93, 0.14)' : 'rgba(45, 212, 191, 0.14)';
      ctx.fill();
      ctx.strokeStyle = skin.lineColor;
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'jaipur') {
    ctx.strokeStyle = 'rgba(154, 52, 18, 0.22)';
    ctx.lineWidth = scale(0.45);
    for (let i = 10; i <= 90; i += 8) {
      ctx.strokeRect(scale(i - 1.2), pad + scale(1.2), scale(2.4), scale(2.4));
      ctx.strokeRect(scale(i - 1.2), S - pad - scale(3.6), scale(2.4), scale(2.4));
    }
  } else if (skin.marble) {
    ctx.strokeStyle = skin.grainColor;
    ctx.lineWidth = scale(0.45);
    for (let v = 0; v < 10; v++) {
      ctx.beginPath();
      const sy = pad + ((S - pad * 2) * v) / 10;
      ctx.moveTo(pad, sy);
      ctx.bezierCurveTo(S * 0.35, sy + scale(v % 2 === 0 ? 7 : -6), S * 0.65, sy - scale(v % 2 === 0 ? 5 : -8), S - pad, sy + scale(3));
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = skin.grainColor;
    for (let g = 0; g < 24; g++) {
      const y = pad + ((S - pad * 2) * g) / 24;
      ctx.fillRect(pad, y, S - pad * 2, Math.max(1.2, S * 0.003));
    }
  }}

/** The whole board without coins, drawn once per finish and size */
export function paintBoard(skin: BoardSkin, S: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const scale = (v: number) => (v / 100) * S;
  const pad = scale(CARROM_FRAME);
  const inner = S - pad * 2;

  // Frame: bevelled hardwood, lit from the top left
  const frame = ctx.createLinearGradient(0, 0, S, S);
  frame.addColorStop(0, skin.frameInner);
  frame.addColorStop(0.5, skin.frameOuter);
  frame.addColorStop(1, skin.frameInner);
  roundedRect(ctx, 0, 0, S, S, scale(3.4));
  ctx.fillStyle = frame;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = scale(0.7);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  roundedRect(ctx, scale(0.5), scale(0.5), S - scale(1), S - scale(1), scale(3));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x === 0 ? pad : S - pad, y === 0 ? pad : S - pad);
    ctx.lineWidth = scale(0.25);
    ctx.stroke();
  }
  ctx.restore();

  // Playing surface
  roundedRect(ctx, pad, pad, inner, inner, scale(1.2));
  const light = ctx.createRadialGradient(S * 0.5, S * 0.42, S * 0.06, S * 0.5, S * 0.5, S * 0.68);
  light.addColorStop(0, skin.surfaceInner);
  light.addColorStop(1, skin.surface);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.save();
  ctx.clip();
  paintPattern(ctx, skin, S, scale, pad);
  // The frame throws a shadow onto the board, deeper on the lit side
  for (const [x0, y0, x1, y1, a] of [[0, pad, 0, pad + scale(3.2), 0.38], [pad, 0, pad + scale(2.6), 0, 0.3], [0, S - pad, 0, S - pad - scale(1), 0.14], [S - pad, 0, S - pad - scale(1), 0, 0.14]] as const) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(pad, pad, inner, inner);
  }
  ctx.restore();

  for (const [px, py] of CARROM_POCKETS) {
    const x = scale(px);
    const y = scale(py);
    const r = scale(CARROM_POCKET_RADIUS);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
    ctx.fillStyle = skin.cornerCap;
    ctx.fill();
    const hole = ctx.createRadialGradient(x, y + r * 0.35, r * 0.1, x, y, r);
    hole.addColorStop(0, '#1b1f29');
    hole.addColorStop(0.72, skin.pocketBg);
    hole.addColorStop(1, '#000');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = hole;
    ctx.fill();
    // Net threads
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = scale(0.16);
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r + (i * r) / 2.4, y - r);
      ctx.lineTo(x + r + (i * r) / 2.4, y + r);
      ctx.moveTo(x + r + (i * r) / 2.4, y - r);
      ctx.lineTo(x - r + (i * r) / 2.4, y + r);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Printed markings, one side at a time
  ctx.save();
  ctx.translate(S / 2, S / 2);
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.rotate((side * Math.PI) / 2);
    ctx.translate(-S / 2, -S / 2);
    ctx.strokeStyle = skin.lineColor;
    const y = CARROM_BASELINE_Y;
    const r = CARROM_BASE_CIRCLE_RADIUS;
    for (const [dy, w] of [[-r, 0.55], [r, 0.22]] as const) {
      ctx.lineWidth = scale(w);
      ctx.beginPath();
      ctx.moveTo(scale(CARROM_BASELINE_MIN), scale(y + dy));
      ctx.lineTo(scale(CARROM_BASELINE_MAX), scale(y + dy));
      ctx.stroke();
    }
    for (const x of [CARROM_BASELINE_MIN, CARROM_BASELINE_MAX]) {
      ctx.beginPath();
      ctx.arc(scale(x), scale(y), scale(r), 0, Math.PI * 2);
      ctx.fillStyle = skin.accentColor;
      ctx.fill();
      ctx.lineWidth = scale(0.3);
      ctx.stroke();
    }
    // Corner arrow with its arc
    ctx.lineWidth = scale(0.22);
    ctx.beginPath();
    ctx.moveTo(scale(14.5), scale(14.5));
    ctx.lineTo(scale(32), scale(32));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(scale(30), scale(30), scale(3), Math.PI * 0.62, Math.PI * 1.88, true);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(scale(14.5), scale(14.5));
    ctx.lineTo(scale(17), scale(15.4));
    ctx.lineTo(scale(15.4), scale(17));
    ctx.closePath();
    ctx.fillStyle = skin.lineColor;
    ctx.fill();
    ctx.restore();
  }
  // Centre rosette
  ctx.strokeStyle = skin.lineColor;
  ctx.lineWidth = scale(0.5);
  ctx.beginPath();
  ctx.arc(0, 0, scale(12.6), 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = scale(0.2);
  ctx.beginPath();
  ctx.arc(0, 0, scale(11.6), 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -scale(10.8));
    ctx.quadraticCurveTo(scale(2.6), -scale(6), 0, -scale(2.4));
    ctx.quadraticCurveTo(-scale(2.6), -scale(6), 0, -scale(10.8));
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = i % 2 === 0 ? skin.accentColor : skin.lineColor;
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, scale(CARROM_COIN_RADIUS), 0, Math.PI * 2);
  ctx.fillStyle = skin.accentColor;
  ctx.fill();
  ctx.restore();
  return canvas;
}

/** A disc in two layers: the light on it stays put, and only the marks on its face turn with it */
export interface DiscSprite {
  body: HTMLCanvasElement;
  marks: HTMLCanvasElement;
}

function discLayers(radius: number, S: number, body: (ctx: Ctx, c: number, r: number) => void, marks: (ctx: Ctx, r: number) => void): DiscSprite {
  const r = (radius / 100) * S;
  const layer = (paint: (ctx: Ctx, c: number) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(r * 2.6);
    const ctx = canvas.getContext('2d');
    if (ctx) paint(ctx, canvas.width / 2);
    return canvas;
  };
  return {
    body: layer((ctx, c) => body(ctx, c, r)),
    marks: layer((ctx, c) => {
      ctx.translate(c, c);
      marks(ctx, r);
    }),
  };
}

const fillDisc = (ctx: Ctx, x: number, y: number, radius: number, fill: string | CanvasGradient) => {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
};
const shine = (ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) => {
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
};

/** Turned wooden coin seen from above: rim, dished rings, grain and a carved flower. Drawn once, stamped many times. */
export function paintCoin(kind: CarromCoinKind, coin: CoinSkin, darkBoard: boolean, S: number): DiscSprite {
  const pal = coin[kind];
  const groove = kind === 'black' ? 'rgba(255,255,255,' : 'rgba(60,30,8,';
  return discLayers(CARROM_COIN_RADIUS, S, (ctx, c, r) => {
    fillDisc(ctx, c, c + r * 0.17, r, pal[3]!);
    const face = ctx.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r);
    face.addColorStop(0, pal[0]!);
    face.addColorStop(0.7, pal[1]!);
    face.addColorStop(1, pal[2]!);
    fillDisc(ctx, c, c, r * 0.98, face);
    // Dark coins get a light rim on dark boards, so they never sink into the surface
    const lit = darkBoard && kind === 'black';
    ctx.strokeStyle = lit ? 'rgba(226, 232, 240, 0.9)' : pal[3]!;
    ctx.lineWidth = Math.max(1, r * (lit ? 0.12 : 0.07));
    ctx.stroke();
    for (const [ratio, alpha] of [[0.74, 0.3], [0.68, 0.14], [0.34, 0.28]] as const) {
      ctx.beginPath();
      ctx.arc(c, c, r * ratio, 0, Math.PI * 2);
      ctx.strokeStyle = `${groove}${alpha})`;
      ctx.lineWidth = Math.max(0.8, r * 0.055);
      ctx.stroke();
    }
    shine(ctx, c - r * 0.3, c - r * 0.42, r * 0.34, r * 0.15, kind === 'black' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)');
  }, (ctx, r) => {
    // Grain runs one way across the wood, so even a slow turn can be seen
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.93, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = `${groove}0.13)`;
    ctx.lineWidth = Math.max(0.6, r * 0.05);
    for (let y = -0.8; y < 0.9; y += 0.27) {
      ctx.beginPath();
      ctx.moveTo(-r, r * y);
      ctx.bezierCurveTo(-r * 0.3, r * (y + 0.12), r * 0.3, r * (y - 0.12), r, r * (y + 0.05));
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = `${groove}0.36)`;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.51, r * 0.075, r * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function paintStriker(skin: StrikerSkin, S: number): DiscSprite {
  return discLayers(CARROM_STRIKER_RADIUS, S, (ctx, c, r) => {
    fillDisc(ctx, c, c + r * 0.16, r, skin.outer);
    const face = ctx.createRadialGradient(c - r * 0.4, c - r * 0.45, r * 0.1, c, c, r);
    face.addColorStop(0, skin.core);
    face.addColorStop(0.5, skin.mid);
    face.addColorStop(1, skin.outer);
    fillDisc(ctx, c, c, r, face);
    ctx.strokeStyle = skin.ring;
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.arc(c, c, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    fillDisc(ctx, c, c, r * 0.52, skin.core);
    shine(ctx, c - r * 0.32, c - r * 0.5, r * 0.36, r * 0.14, 'rgba(255,255,255,0.6)');
  }, (ctx, r) => {
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      const rr = r * (i % 2 === 0 ? 0.48 : 0.2);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = skin.emblem;
    ctx.fill();
    // Three notches in the ring
    ctx.fillStyle = skin.outer;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      fillDisc(ctx, 0, -r * 0.82, r * 0.07, skin.outer);
    }
  });
}

/** The whole disc in one picture */
export function flat({ body, marks }: DiscSprite): HTMLCanvasElement {
  body.getContext('2d')?.drawImage(marks, 0, 0);
  return body;
}
