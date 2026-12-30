import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PaintBucket, Send, Trash2, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { INK_COLOURS, type DrawWord } from '@vinodam/game-draw-guess';
import { cn } from '@vinodam/ui';
import type { PenTool } from './Sketchpad';

const NAMES = ['Black', 'White', 'Grey', 'Red', 'Orange', 'Yellow', 'Green', 'Light green', 'Blue', 'Light blue', 'Purple', 'Pink', 'Brown', 'Skin'];

export const FIRST_PEN: PenTool = { colour: 0, size: 1, fill: false };

/** Colours, pen sizes, bucket, eraser, undo and a clean sheet, all within reach of a thumb */
export const PenBox: React.FC<{ pen: PenTool; onPen: (p: PenTool) => void; onUndo: () => void; onClear: () => void }> = ({ pen, onPen, onUndo, onClear }) => {
  const before = useRef(pen.colour === 1 ? 0 : pen.colour);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), 2200);
    return () => clearTimeout(t);
  }, [sure]);
  const rubbing = pen.colour === 1 && !pen.fill;
  const pick = (colour: number) => { if (colour !== 1) before.current = colour; onPen({ ...pen, colour }); };
  return (
    <div className="vt-penbox" role="group" aria-label="Drawing tools">
      <div className="vt-pen-colours">
        {INK_COLOURS.map((c, i) => <button key={c} type="button" aria-label={NAMES[i]} aria-pressed={pen.colour === i} onClick={() => pick(i)} style={{ '--ink': c } as React.CSSProperties}><i /></button>)}
      </div>
      <div className="vt-pen-tools">
        {[0, 1, 2, 3].map((s) => <button key={s} type="button" aria-label={`Pen size ${s + 1}`} aria-pressed={!pen.fill && pen.size === s} onClick={() => onPen({ ...pen, size: s, fill: false })}><i style={{ width: [5, 9, 15, 22][s], height: [5, 9, 15, 22][s] }} /></button>)}
        <button type="button" aria-label="Fill an area" aria-pressed={pen.fill} onClick={() => onPen({ ...pen, fill: !pen.fill, colour: pen.colour === 1 && !pen.fill ? before.current : pen.colour })}><PaintBucket className="h-5 w-5" /></button>
        <button type="button" aria-label="Eraser" aria-pressed={rubbing} onClick={() => (rubbing ? onPen({ ...pen, colour: before.current }) : onPen({ colour: 1, size: Math.max(2, pen.size), fill: false }))}><Eraser className="h-5 w-5" /></button>
        <button type="button" aria-label="Undo" onClick={onUndo}><Undo2 className="h-5 w-5" /></button>
        <button type="button" aria-label={sure ? 'Tap again for a clean sheet' : 'Clean sheet'} className={cn(sure && 'vt-pen-sure')} onClick={() => { if (sure) { onClear(); setSure(false); } else setSure(true); }}><Trash2 className="h-5 w-5" /></button>
      </div>
    </div>
  );
};

/** The word as boxes: letters that are known stand in them, and words are kept apart */
export const WordBoxes: React.FC<{ boxes: ReadonlyArray<string | null>; open?: boolean }> = ({ boxes, open = false }) => {
  const words: Array<Array<{ c: string | null; i: number }>> = [[]];
  boxes.forEach((c, i) => { if (c === ' ') words.push([]); else words[words.length - 1]!.push({ c, i }); });
  const letters = boxes.filter((b) => b !== ' ').length;
  return (
    <div className="vt-wordboxes" style={{ '--letters': Math.max(8, boxes.length + 1) } as React.CSSProperties} role="img" aria-label={`${letters} letters${boxes.some((b) => b && b !== ' ') ? `: ${boxes.map((b) => b ?? 'blank').join(' ')}` : ''}`}>
      {words.map((w, k) => <span key={k}>{w.map(({ c, i }) => <b key={i} className={cn(c && !open && 'vt-tile-pop')} data-known={c ? '' : undefined}>{c ?? ''}</b>)}</span>)}
    </div>
  );
};

export const WordName: React.FC<{ word: DrawWord; language: 'en' | 'te' }> = ({ word, language }) =>
  language === 'te' && word.te ? <>{word.te} <small className="font-bold opacity-75">{word.roman![0]}, {word.en}</small></> : <>{word.en}</>;

/** Where guesses are typed. It keeps the keyboard up, so the next one can follow at once. */
export const GuessBox: React.FC<{ disabled?: boolean; hint: string; onGuess: (text: string) => void }> = ({ disabled = false, hint, onGuess }) => {
  const [text, setText] = useState('');
  return (
    <form
      className="vt-guessbox"
      onSubmit={(e) => {
        e.preventDefault();
        const said = text.trim();
        if (!said || disabled) return;
        audioManager.unlock();
        onGuess(said);
        setText('');
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} disabled={disabled} placeholder={hint} aria-label="Your guess" maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="send" />
      <button type="submit" disabled={disabled || !text.trim()} aria-label="Send the guess" onPointerDown={(e) => e.preventDefault()}><Send className="h-5 w-5" /></button>
    </form>
  );
};

/** While a phone's keyboard is up, the game takes only the part of the screen that can still be seen */
export function useKeyboardRoom(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return undefined;
    const root = document.documentElement;
    const fit = () => {
      const up = window.innerHeight - v.height > 130 && document.activeElement instanceof HTMLInputElement;
      root.style.setProperty('--seen', `${Math.round(v.height)}px`);
      root.style.setProperty('--seen-top', `${Math.round(v.offsetTop)}px`);
      setTyping(up);
    };
    fit();
    v.addEventListener('resize', fit);
    v.addEventListener('scroll', fit);
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); root.style.removeProperty('--seen'); root.style.removeProperty('--seen-top'); };
  }, []);
  return typing;
}
