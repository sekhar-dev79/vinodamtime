import React from 'react';

const INK = 'var(--vt-ink)';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/**
 * Pieces from the games tumbling over a cloud, drawn in the theme's own three colours.
 * Everything is ink outline and flat fill, so it suits a print page as well as a night sky.
 */
export const HeroScene: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 560 460" className={className} fill="none" role="img" aria-label="A die, a Ludo pawn, a chess knight, a Carrom coin and a Tambola ball">
    {/* A burst behind everything */}
    <path
      d="M280 22 L312 92 L372 42 L374 118 L450 88 L420 158 L504 166 L432 212 L500 262 L416 266 L434 340 L360 306 L340 380 L286 318 L236 388 L212 314 L138 352 L154 276 L66 282 L132 222 L56 176 L142 160 L108 90 L186 120 L194 44 L248 96 Z"
      fill="var(--vt-surface)" {...line}
    />
    <path d="M280 78 L300 122 L342 92 L342 142 L396 126 L374 172 L432 178 L382 210 L428 246 L370 248 L382 298 L332 274 L316 324 L282 280 L246 330 L232 276 L182 300 L194 248 L132 252 L178 212 L128 178 L186 170 L164 124 L216 146 L222 92 L258 128 Z" fill="var(--vt-pop-2)" fillOpacity="0.5" />

    {/* Carrom coin with its rings, rolling off to the left */}
    <g className="vt-float" style={{ animationDelay: '-1.1s' }}>
      <ellipse cx="104" cy="292" rx="56" ry="57" fill="var(--vt-pop-3)" {...line} />
      <ellipse cx="96" cy="286" rx="54" ry="55" fill="var(--vt-paper)" {...line} />
      <ellipse cx="96" cy="286" rx="36" ry="37" stroke={INK} strokeWidth="3.5" />
      <path d="M96 262 L102.6 277 L119 278.5 L106.5 289.5 L110.5 305.5 L96 297 L81.5 305.5 L85.5 289.5 L73 278.5 L89.4 277 Z" fill="var(--vt-pop-1)" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    </g>

    {/* The die from the logo */}
    <g className="vt-float" style={{ animationDelay: '-2.4s' }}>
      <g transform="rotate(-9 262 206)">
        <path d="M194 128 L220 104 H346 Q366 104 366 126 V246 L338 272 Z" fill="var(--vt-pop-3)" {...line} />
        <rect x="176" y="122" width="166" height="166" rx="36" fill="var(--vt-pop-1)" {...line} strokeWidth="6" />
        <path d="M196 168 V160 Q196 142 214 142 H236" stroke="#fff" strokeOpacity="0.8" strokeWidth="8" strokeLinecap="round" />
        {[[222, 168], [296, 168], [259, 205], [222, 242], [296, 242]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="14.5" fill={INK} />)}
      </g>
    </g>

    {/* Ludo pawn */}
    <g className="vt-float" style={{ animationDelay: '-0.4s' }}>
      <g transform="rotate(8 176 320)">
        <path d="M134 404 Q132 380 150 372 Q166 362 168 324 H192 Q194 362 210 372 Q228 380 226 404 Q180 420 134 404 Z" fill="var(--vt-pop-2)" {...line} />
        <ellipse cx="180" cy="324" rx="25" ry="8.5" fill="var(--vt-pop-2)" {...line} />
        <circle cx="180" cy="292" r="28" fill="var(--vt-pop-2)" {...line} />
        <path d="M164 288 A17 17 0 0 1 176 276" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </g>
    </g>

    {/* Chess knight */}
    <g className="vt-float" style={{ animationDelay: '-3.2s' }}>
      <g transform="translate(6 -4) rotate(5 400 300)">
        <path d="M344 398 Q346 372 362 360 Q374 346 372 326 L344 336 Q328 336 330 318 L352 276 Q356 244 388 234 L392 214 L412 232 Q456 246 456 306 Q456 336 444 360 Q458 374 460 398 Q402 414 344 398 Z" fill="var(--vt-paper)" {...line} />
        <path d="M418 244 Q440 268 436 314 Q434 340 422 358" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M350 372 H454" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="384" cy="270" r="6" fill={INK} />
        <path d="M341 320 L350 318" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      </g>
    </g>

    {/* Tambola ball */}
    <g className="vt-float" style={{ animationDelay: '-1.8s' }}>
      <circle cx="446" cy="138" r="55" fill="var(--vt-pop-1)" {...line} />
      <circle cx="446" cy="140" r="33" fill="var(--vt-paper)" stroke={INK} strokeWidth="4" />
      <path d="M404 122 A44 44 0 0 1 424 98" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeOpacity="0.85" />
      {/* 90, drawn, so it never waits for a font */}
      <g stroke={INK} strokeWidth="6" strokeLinecap="round">
        <circle cx="435" cy="134" r="7.5" />
        <path d="M442.5 134 Q443 148 434 154" />
        <ellipse cx="457.5" cy="140.5" rx="7.5" ry="13" />
      </g>
    </g>

    {/* Cloud they land on */}
    <path d="M18 436 Q10 400 48 398 Q62 370 100 384 Q134 362 166 388 Q206 366 242 392 Q284 366 322 392 Q362 368 398 392 Q440 372 470 396 Q506 384 520 410 Q552 412 544 440 Q280 462 18 436 Z" fill="var(--vt-paper)" {...line} />
    <path d="M70 420 Q86 408 104 414 M224 424 Q244 410 266 420 M420 424 Q438 410 460 418" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeOpacity="0.4" />
  </svg>
);
