import { useMemo, useRef, useState } from 'react';
import type React from 'react';
import { audioManager } from '@vinodam/audio';
import { gridKeyDown } from './DuelTable';
import { glideFrom } from './pieceGlide';

/** Tap-tap, drag and keyboard play on an 8x8 board, the same for every game that uses one */
export function useSquareBoard({
  flip,
  from,
  targets,
  movable,
  refuses,
  lastMove,
  moveKey,
  onSelect,
  onPlay,
}: {
  flip: boolean;
  /** The chosen piece, and where it can go */
  from: number | null;
  targets: ReadonlySet<number>;
  movable: (sq: number) => boolean;
  /** A piece of yours that has no move: say so with a sound */
  refuses: (sq: number) => boolean;
  lastMove: { from: number; to: number } | null;
  moveKey: number;
  onSelect: (sq: number | null) => void;
  onPlay: (to: number) => void;
}) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ sq: number; x: number; y: number; moved: boolean; wasSelected: boolean } | null>(null);
  /** A piece dropped by hand is already where it belongs, so it does not glide there again */
  const droppedRef = useRef(-1);
  const [drag, setDrag] = useState<{ sq: number; x: number; y: number } | null>(null);
  const squares = useMemo(() => Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i)), [flip]);

  const squareAt = (x: number, y: number): number => {
    const r = boardRef.current!.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return -1;
    return flip ? 63 - (row * 8 + col) : row * 8 + col;
  };
  const endDrag = () => {
    dragRef.current = null;
    setDrag(null);
  };

  const boardProps = {
    ref: boardRef,
    role: 'group',
    className: 'grid aspect-square w-full touch-none select-none grid-cols-8 grid-rows-8 rounded-lg',
    onKeyDown: gridKeyDown(8),
    onPointerMove: (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7)) return;
      d.moved = true;
      setDrag({ sq: d.sq, x: e.clientX - d.x, y: e.clientY - d.y });
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = dragRef.current;
      endDrag();
      if (!d) return;
      if (d.moved) {
        const to = squareAt(e.clientX, e.clientY);
        if (targets.has(to)) {
          droppedRef.current = moveKey + 1;
          onPlay(to);
        }
      } else if (d.wasSelected) onSelect(null);
    },
    onPointerCancel: endDrag,
  } as const;

  const squareProps = (sq: number) => ({
    'data-cell': sq,
    'aria-pressed': from === sq || undefined,
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 || !movable(sq) || targets.has(sq)) return;
      audioManager.unlock();
      boardRef.current!.setPointerCapture(e.pointerId);
      dragRef.current = { sq, x: e.clientX, y: e.clientY, moved: false, wasSelected: from === sq };
      onSelect(sq);
    },
    onClick: (e: React.MouseEvent) => {
      audioManager.unlock();
      if (targets.has(sq)) onPlay(sq);
      // Pieces are picked up on press; a click from the keyboard has no press before it
      else if (movable(sq)) {
        if (e.detail === 0) onSelect(from === sq ? null : sq);
      } else {
        if (refuses(sq)) audioManager.playSfx('flip', 0.7);
        onSelect(null);
      }
    },
  });

  const pieceMotion = (sq: number): { key: React.Key; className: string; style?: React.CSSProperties } => {
    if (drag?.sq === sq) return { key: 'still', className: 'vt-sq-piece vt-sq-drag', style: { transform: `translate(${drag.x}px, ${drag.y}px) scale(1.25)` } };
    // A new key on the piece that just moved replays its glide from the old square
    if (lastMove?.to === sq && droppedRef.current !== moveKey) return { key: moveKey, className: 'vt-sq-piece vt-piece-glide', style: glideFrom(lastMove, flip) };
    return { key: 'still', className: 'vt-sq-piece' };
  };

  return { squares, boardProps, squareProps, pieceMotion };
}
