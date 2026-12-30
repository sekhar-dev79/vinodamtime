import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, SkipForward } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { DRAW_WORDS, REVEAL_MS, CHOOSE_MS, wordText, type DrawGuessAction, type DrawGuessState, type InkMark, type InkOp } from '@vinodam/game-draw-guess';
import { Button, cn } from '@vinodam/ui';
import { FIRST_PEN, GuessBox, PenBox, useKeyboardRoom, WordBoxes, WordName } from './draw/parts';
import { Sketchpad, type SketchpadHandle } from './draw/Sketchpad';
import { TimeBar } from './QuizBattleGameView';
import { RaceBar, raceTones } from './RaceBar';

/** How strokes travel between the phones */
export interface InkChannel {
  send: (turn: number, ops: InkOp[]) => void;
  /** Hears the strokes of the one drawing. Returns a way to stop. */
  listen: (fn: (turn: number, ops: InkOp[]) => void) => () => void;
  /** Calls back with the whole sheet, now and whenever the connection has been away */
  sheet: (fn: (turn: number, marks: InkMark[]) => void) => () => void;
}

export const DrawGuessGameView: React.FC<{
  state: DrawGuessState;
  myPlayerId: string;
  playerName: (id: string) => string;
  /** The clock that `endsAt` is measured on */
  now: () => number;
  ink: InkChannel;
  onAction: (a: DrawGuessAction) => void;
}> = ({ state: s, myPlayerId, playerName, now, ink, onAction }) => {
  const pad = useRef<SketchpadHandle>(null);
  const [pen, setPen] = useState(FIRST_PEN);
  const typing = useKeyboardRoom();
  const drawing = s.drawerId === myPlayerId;
  const playing = s.playerOrder.includes(myPlayerId);
  const gotIt = s.guessed.includes(myPlayerId);
  const mayDraw = drawing && s.phase === 'draw';
  const word = s.word === null ? null : DRAW_WORDS[s.word]!;
  const tones = useMemo(() => raceTones(s.playerOrder, myPlayerId), [s.playerOrder, myPlayerId]);
  const drawer = playerName(s.drawerId);

  // A new drawing is a new sheet. Whoever comes in late, or back, is sent what is on it already.
  const turn = useRef(s.turn);
  turn.current = s.turn;
  useEffect(() => {
    pad.current!.reset([]);
    const stop = [
      ink.sheet((t, marks) => { if (t === turn.current) pad.current?.reset(marks); }),
      ink.listen((t, ops) => { if (t === turn.current) pad.current?.add(ops); }),
    ];
    return () => stop.forEach((f) => f());
  }, [ink, s.turn]);

  // What happened, in sound
  const heard = useRef({ said: s.said, phase: s.phase, known: 0 });
  useEffect(() => {
    const was = heard.current;
    const known = s.boxes.filter((b) => b && b !== ' ').length;
    const last = s.talk[s.talk.length - 1];
    if (s.said > was.said && last?.kind === 'right') audioManager.playSfx('quiz-right', last.id === myPlayerId ? 1.1 : 0.9);
    else if (s.said > was.said && last?.kind === 'close') audioManager.playSfx('card-flip');
    if (s.phase !== was.phase) audioManager.playSfx(s.phase === 'reveal' ? 'card-pair' : s.phase === 'draw' ? 'go' : 'whoosh');
    else if (s.phase === 'draw' && known > was.known) audioManager.playSfx('letter', 1.2);
    heard.current = { said: s.said, phase: s.phase, known };
  }, [s, myPlayerId]);

  const feed = useRef<HTMLUListElement>(null);
  useEffect(() => { if (feed.current) feed.current.scrollTop = feed.current.scrollHeight; }, [s.said, s.turn, typing]);

  const best = Math.max(...Object.values(s.scores));
  const others = s.playerOrder.filter((p) => p !== s.drawerId);
  const asked = s.skips.includes(myPlayerId);
  const span = s.phase === 'choose' ? CHOOSE_MS / 1000 : s.phase === 'reveal' ? REVEAL_MS / 1000 : s.drawSeconds;
  return (
    <div className="vt-draw" data-typing={typing || undefined} data-drawing={drawing || undefined}>
      <div className="vt-draw-top">
        <RaceBar racers={s.playerOrder.map((id) => ({ id, name: id === myPlayerId ? 'You' : playerName(id), tone: tones[id]!, value: s.scores[id]!, note: s.phase === 'reveal' && s.gains[id] ? `+${s.gains[id]}` : s.drawerId === id ? <Pencil className="inline h-3.5 w-3.5" aria-label="Drawing" /> : undefined, done: s.guessed.includes(id), leading: best > 0 && s.scores[id] === best }))} />
      </div>
      <div className="vt-draw-word">
        {s.phase === 'choose' ? <p className="text-base font-extrabold">{drawing ? 'Pick a word to draw' : `${drawer} is picking a word`}</p>
          : drawing || (gotIt && s.phase === 'draw') ? <p className="vt-heading text-xl font-extrabold leading-tight">{word && <WordName word={word} language={s.language} />}</p>
            : <WordBoxes boxes={s.boxes} open={s.phase !== 'draw'} />}
        {s.phase !== 'finished' && <TimeBar endsAt={s.endsAt} seconds={span} now={now} urgent={s.phase === 'draw' && !gotIt} />}
      </div>
      <Sketchpad ref={pad} pen={mayDraw ? pen : null} onInk={(ops) => ink.send(s.turn, ops)} label={drawing ? 'Your drawing' : `${drawer}'s drawing`}>
        {s.phase === 'choose' && drawing && (
          <div className="vt-pad-ask">
            {s.choices.map((c, i) => <Button key={c} size="lg" className="w-full" onClick={() => { audioManager.unlock(); onAction({ type: 'choose', index: i }); }}><WordName word={DRAW_WORDS[c]!} language={s.language} /></Button>)}
          </div>
        )}
        {s.phase === 'choose' && !drawing && <div className="vt-pad-ask"><Pencil className="h-10 w-10 animate-bounce text-[#8A93A3]" /><p className="text-lg font-extrabold text-[#1F2430]">Get ready to guess</p></div>}
        {(s.phase === 'reveal' || s.phase === 'finished') && word && (
          <div className="vt-pad-tell" role="status">
            <p className="text-sm font-bold opacity-80">{s.guessed.length === 0 ? 'Nobody got it. It was' : s.guessed.length === others.length ? 'Everybody got it!' : 'It was'}</p>
            <p className="vt-heading text-2xl font-extrabold leading-tight">{wordText(word, s.language)}</p>
            {s.language === 'te' && word.te && <p className="text-sm font-bold opacity-80">{word.roman![0]}, {word.en}</p>}
          </div>
        )}
      </Sketchpad>
      <div className="vt-draw-side">
        {!(drawing && s.phase === 'draw') && (
          <ul ref={feed} className="vt-talk" aria-label="Guesses" aria-live="polite">
            {s.talk.map((t) => (
              <li key={t.n} data-kind={t.kind}>
                <b style={{ color: tones[t.id] }}>{t.id === myPlayerId ? 'You' : playerName(t.id)}</b> {t.kind === 'right' ? 'got it!' : t.kind === 'close' ? <>{t.text} <em>So close!</em></> : t.text}
              </li>
            ))}
            {s.talk.length === 0 && s.phase === 'draw' && <li className="opacity-75">{drawing ? '' : s.language === 'te' ? 'Guess in Telugu or in English' : 'Type what you see. Quick guesses earn more.'}</li>}
          </ul>
        )}
        {mayDraw && (
          <>
            <PenBox pen={pen} onPen={setPen} onUndo={() => pad.current?.undo()} onClear={() => pad.current?.clear()} />
            <p className="vt-talk-line" aria-live="polite">{s.talk.length ? (() => { const t = s.talk[s.talk.length - 1]!; return <><b style={{ color: tones[t.id] }}>{playerName(t.id)}</b> {t.kind === 'right' ? 'got it!' : t.text}</>; })() : 'No letters or numbers, please'}</p>
          </>
        )}
        {playing && !drawing && s.phase === 'draw' && !gotIt && <GuessBox hint={s.language === 'te' ? 'Your guess, e.g. pilli or cat' : 'Your guess'} onGuess={(text) => onAction({ type: 'guess', text })} />}
        {playing && s.phase === 'draw' && !gotIt && !typing && (
          <button type="button" className="vt-draw-skip" disabled={asked} onClick={() => onAction({ type: 'skip' })}><SkipForward className="h-4 w-4" /> {drawing ? 'Give up on this word' : asked ? 'Waiting for the others to agree' : 'Skip this one'}</button>
        )}
        {gotIt && s.phase === 'draw' && <p className={cn('text-center text-base font-extrabold text-[#8CF0B4]')}>You got it! Waiting for the others.</p>}
      </div>
    </div>
  );
};
