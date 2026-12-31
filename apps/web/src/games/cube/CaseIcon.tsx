import React, { useMemo } from 'react';
import { caseOf, cubeShape, type Face, type Formula } from '@vinodam/game-magic-cube';
import { CUBE_SKINS, type CubeSkinId } from './CubeView';

const DULL = '#3A4152';
const [CX, SY] = [Math.cos(Math.PI / 6), 0.5];

/** What the cube looks like before the formula. Stickers that do not matter for it stay grey. */
export const CaseIcon: React.FC<{ f: Formula; skin: CubeSkinId; className?: string }> = React.memo(({ f, skin, className }) => {
  const n = f.n ?? 3;
  const { colors } = CUBE_SKINS[skin];
  const art = useMemo(() => {
    const shape = cubeShape(n);
    const c = caseOf(f);
    const max = shape.max;
    const flat = f.kind === 'top-face' || f.kind === 'top-place' || f.kind === 'small-face';
    if (flat) {
      // From above, with the row of stickers around the edge
      const cell = 100 / (n + 0.9);
      const edge = cell * 0.45;
      return shape.places.flatMap((p, i) => {
        const [x, y, z] = p.pos;
        const col = c[i]!;
        const fill = f.kind === 'top-place' || col === 'U' ? colors[col] : DULL;
        const [gx, gy] = [edge + (x + max) * cell, edge + (z + max) * cell];
        if (p.normal[1] === 1) return [<rect key={i} x={gx + 1} y={gy + 1} width={cell - 2} height={cell - 2} rx={cell * 0.14} fill={fill} />];
        if (y !== max || p.normal[1] !== 0 || (f.kind !== 'top-place' && col !== 'U')) return [];
        const thin = edge * 0.62;
        return [p.normal[0] ? <rect key={i} x={p.normal[0] > 0 ? 100 - edge + edge * 0.24 : edge * 0.14} y={gy + 2} width={thin} height={cell - 4} rx={thin / 3} fill={fill} /> : <rect key={i} x={gx + 2} y={p.normal[2] > 0 ? 100 - edge + edge * 0.24 : edge * 0.14} width={cell - 4} height={thin} rx={thin / 3} fill={fill} />];
      });
    }
    // From the front corner: top, front and right side
    const u = 50 / (n * CX * 1.04);
    const at = (x: number, y: number, z: number) => [50 + (x - z) * CX * u, 50 + (x + z) * SY * u - y * u] as const;
    const own = new Set(f.kind === 'pair' ? ['DFR', 'FR'] : []);
    const pieces = new Map<string, Face[]>();
    shape.places.forEach((p, i) => { const k = p.pos.join(); pieces.set(k, [...(pieces.get(k) ?? []), c[i]!]); });
    return shape.places.flatMap((p, i) => {
      const [nx, ny, nz] = p.normal;
      if (!(nx === 1 || ny === 1 || nz === 1)) return [];
      const [x, y, z] = p.pos;
      const q = 0.46;
      const corners = (nx ? [[0.5, q, q], [0.5, q, -q], [0.5, -q, -q], [0.5, -q, q]] : ny ? [[q, 0.5, q], [q, 0.5, -q], [-q, 0.5, -q], [-q, 0.5, q]] : [[q, q, 0.5], [q, -q, 0.5], [-q, -q, 0.5], [-q, q, 0.5]]) as Array<[number, number, number]>;
      const cols = pieces.get(p.pos.join())!;
      // For a pair: the two pieces themselves, the cross and the middles
      const matters = f.kind !== 'pair' || own.has([...cols].sort().join('')) || cols.length === 1;
      return [<polygon key={i} points={corners.map(([a, b, d]) => at(x + a, y + b, z + d).map((v) => v.toFixed(1)).join()).join(' ')} fill={matters ? colors[c[i]!] : DULL} />];
    });
  }, [f, n, colors]);
  return <svg viewBox="0 0 100 100" className={className} aria-hidden="true">{art}</svg>;
});
CaseIcon.displayName = 'CaseIcon';
