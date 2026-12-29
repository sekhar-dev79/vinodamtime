/** Small original scenes for the picture tiles, drawn as SVG so they stay sharp at any size */
const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">${body}</svg>`;
const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

const kite = (x: number, y: number, s: number, a: string, b: string) =>
  `<g transform="translate(${x} ${y}) rotate(-18) scale(${s})"><path d="M0-40 32 0 0 48-32 0Z" fill="${a}"/><path d="M0-40 32 0H0Z M0 48-32 0H0Z" fill="${b}"/><path d="M-32 0H32M0-40V48" stroke="#3b1d0f" stroke-width="2"/><path d="M0 48q14 22-4 40t2 42" fill="none" stroke="${a}" stroke-width="4"/></g>`;

const kites = wrap(
  `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#2b7fd0"/><stop offset=".7" stop-color="#a6dcf5"/><stop offset="1" stop-color="#ffe3a8"/></linearGradient></defs><rect width="400" height="400" fill="url(#s)"/>
  <circle cx="330" cy="70" r="36" fill="#ffd34d"/><g fill="#fff" opacity=".92"><ellipse cx="90" cy="150" rx="62" ry="20"/><ellipse cx="120" cy="134" rx="36" ry="22"/><ellipse cx="300" cy="190" rx="58" ry="17"/><ellipse cx="276" cy="178" rx="30" ry="18"/></g>
  ${kite(96, 72, 1.1, '#e5383b', '#ffba08')}${kite(228, 108, 1.35, '#7b2cbf', '#ff6d9d')}${kite(334, 262, 0.9, '#0f9d58', '#d9ed4f')}
  <path d="M0 330Q90 270 190 322T400 300V400H0Z" fill="#3f9b4f"/><path d="M0 362Q130 318 250 356T400 344V400H0Z" fill="#2b7a3d"/>
  <g transform="translate(40 268)"><rect y="34" width="74" height="62" fill="#f4a259"/><path d="M-10 36 37 0 84 36Z" fill="#a4343a"/><rect x="28" y="58" width="20" height="38" fill="#5b2a1d"/><rect x="8" y="48" width="14" height="14" fill="#fff3c4"/></g>`,
);
const lotus = (x: number, y: number, s: number, c: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${[-64, 64, -38, 38, -14, 14].map((r, i) => `<path d="M0 0C-24-30-14-66 0-84 14-66 24-30 0 0Z" fill="${c}" opacity="${0.72 + i * 0.055}" transform="rotate(${r})"/>`).join('')}<circle cy="-8" r="9" fill="#ffd34d"/></g>`;
const pond = wrap(
  `<defs><linearGradient id="w" x2="0" y2="1"><stop offset="0" stop-color="#0b3d5c"/><stop offset="1" stop-color="#0a8f8c"/></linearGradient></defs><rect width="400" height="400" fill="url(#w)"/>
  <circle cx="86" cy="80" r="46" fill="#fdf3c8"/><circle cx="104" cy="70" r="40" fill="#0c4766"/>
  <g stroke="#bdeef0" stroke-width="3" opacity=".5" fill="none">${times(7, (i) => `<path d="M${(i * 71) % 330} ${150 + i * 34}q24-9 48 0t48 0"/>`)}</g>
  <g stroke="#0f7a4a" stroke-width="5" stroke-linecap="round" fill="none"><path d="M372 150q-8-60 6-108M386 150q4-50-6-84M22 196q10-30 2-56"/><path d="M378 44v24M380 68v20" stroke="#8a4b1f" stroke-width="11"/></g><g fill="#fdf3c8">${[[168, 34], [232, 82], [290, 30], [150, 104], [262, 130], [330, 108], [30, 26]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${3 + (i % 3)}"/>`).join('')}</g>
  ${[[92, 236, 60], [286, 188, 48], [312, 320, 74], [148, 352, 52]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r! * 0.42}" fill="#1f8a4c"/><path d="M${x} ${y}l${r! * 0.9}-${r! * 0.24}v${r! * 0.36}Z" fill="#0a7f80"/>`).join('')}
  ${lotus(92, 232, 1.2, '#ff7fb0')}${lotus(286, 186, 0.9, '#ffd1e3')}${lotus(312, 318, 1.35, '#ff5c9a')}
  <g transform="translate(196 292)"><path d="M0 0q34-30 74 0-40 30-74 0Z" fill="#ff8a3d"/><path d="M4 0-24-18v36Z" fill="#ffb06b"/><circle cx="56" cy="-4" r="4" fill="#111"/></g>`,
);
const rangoli = wrap(
  `<rect width="400" height="400" fill="#5c1147"/>${[
    [12, 178, 46, '#ff9f1c'], [16, 142, 34, '#2ec4b6'], [12, 104, 36, '#ff4d8d'], [8, 62, 34, '#ffd23f'],
  ].map(([n, r, w, c]) => times(n as number, (i) => `<path transform="rotate(${(360 / (n as number)) * i} 200 200)" d="M200 ${200 - (r as number)}q${w} ${(r as number) * 0.32} 0 ${(r as number) * 0.66}q-${w}-${(r as number) * 0.34} 0-${(r as number) * 0.66}Z" fill="${c}" stroke="#fff" stroke-width="3"/>`)).join('')}
  <circle cx="200" cy="200" r="30" fill="#fff"/><circle cx="200" cy="200" r="20" fill="#e5383b"/>
  ${times(24, (i) => `<circle cx="${200 + 190 * Math.cos((i * Math.PI) / 12)}" cy="${200 + 190 * Math.sin((i * Math.PI) / 12)}" r="6" fill="#fff"/>`)}
  <g transform="translate(42 42)"><path d="M-28 0h56q-6 26-28 26T-28 0Z" fill="#c8621b"/><path d="M0-36q15 21 0 33-15-12 0-33Z" fill="#ffd23f"/></g>
  <g transform="translate(358 42)"><circle r="30" fill="#ffd23f"/><path d="M0-30a30 30 0 0 1 0 60 15 15 0 0 1 0-30 15 15 0 0 0 0-30Z" fill="#ff4d8d"/></g>
  <g transform="translate(42 358)"><path d="M0-34 9-10 34-10 14 6 21 30 0 15-21 30-14 6-34-10-9-10Z" fill="#2ec4b6" stroke="#fff" stroke-width="3"/></g>
  <g transform="translate(358 358)"><path d="M-22 26q-16-28 8-40v-10h28v10q24 12 8 40Z" fill="#ff9f1c"/><path d="M-20-24Q0-52 20-24Z" fill="#46b35a"/></g>`,
);
const peaks = wrap(
  `<defs><linearGradient id="d" x2="0" y2="1"><stop offset="0" stop-color="#2d1b69"/><stop offset=".55" stop-color="#e8567c"/><stop offset="1" stop-color="#ffc36b"/></linearGradient></defs><rect width="400" height="400" fill="url(#d)"/>
  <circle cx="214" cy="196" r="58" fill="#ffe29a"/>${times(16, (i) => `<circle cx="${(i * 97) % 392}" cy="${(i * 41) % 118}" r="${1.5 + (i % 3)}" fill="#fff"/>`)}
  <path d="M0 262 74 138l52 74 66-112 88 142 56-72 64 92v138H0Z" fill="#54307e"/><path d="M74 138l22 32-20 10-22-8Z M192 100l28 46-26 14-30-10Z M336 170l18 26-18 8-16-10Z" fill="#fff"/>
  <path d="M0 300q92-54 184-8t216-22v130H0Z" fill="#2e1a55"/><g fill="#1a0f36">${times(11, (i) => `<path d="M${i * 40 - 4} 372l17-${46 + ((i * i * 7) % 11) * 7} 17 ${46 + ((i * i * 7) % 11) * 7}Z"/>`)}<rect y="366" width="400" height="34"/></g>
  <g fill="none" stroke="#2d1b69" stroke-width="4" stroke-linecap="round"><path d="M70 70q12-12 20 0 8-12 20 0M128 96q9-9 15 0 6-9 15 0"/></g>`,
);

const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' '))}")`;
export const PICTURES = {
  kites: { label: 'Kites', image: uri(kites) },
  pond: { label: 'Lotus pond', image: uri(pond) },
  rangoli: { label: 'Rangoli', image: uri(rangoli) },
  peaks: { label: 'Mountains', image: uri(peaks) },
} as const;
export type PictureId = keyof typeof PICTURES;
