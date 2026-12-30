import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { boxesOf, DRAW_WORDS, guessPoints, judgeGuess, lettersOf, offerWords, SKETCHES, wordText, type DrawLanguage } from '@vinodam/game-draw-guess';
import { Button } from '@vinodam/ui';
import { fisherYatesShuffle } from '@vinodam/fairness';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { FIRST_PEN, GuessBox, PenBox, useKeyboardRoom, WordBoxes, WordName } from '../draw/parts';
import { inkOf, pointsIn, upTo } from '../draw/sketch';
import { Sketchpad, type SketchpadHandle } from '../draw/Sketchpad';
import { TimeBar } from '../QuizBattleGameView';
import { RaceBar, raceTones } from '../RaceBar';
import { browserRng } from './shared';

const WAYS = [{ id: 'guess', label: 'The computer draws' }, { id: 'pass', label: 'Pass one phone' }] as const;
const PEOPLE = [2, 3, 4, 5, 6, 8].map((id) => ({ id, label: `${id}` }));
const ROUNDS = [{ id: 1, label: 'One' }, { id: 2, label: 'Two' }, { id: 3, label: 'Three' }] as const;
const LONG = [{ id: 5, label: '5 drawings' }, { id: 10, label: '10 drawings' }, { id: 20, label: '20 drawings' }] as const;
const TIMES = [{ id: 45, label: '45 seconds' }, { id: 75, label: '75 seconds' }, { id: 120, label: '2 minutes' }] as const;
const LEVELS = [{ id: 'easy', label: 'Easy' }, { id: 'mixed', label: 'Mixed' }, { id: 'hard', label: 'Hard' }] as const;
const LANGUAGES = [{ id: 'en', label: 'English' }, { id: 'te', label: 'Telugu' }] as const;

/* The computer draws, you type */

const WATCH_S = 40;
const SHOW_MS = 2600;
const CAN_DRAW = DRAW_WORDS.flatMap((w, i) => (SKETCHES[w.en] ? [i] : []));
const SEEN = 'vt_sketches_v1';
/** Drawings you have not met lately come first */
const pickSketches = (n: number, language: DrawLanguage): number[] => {
  let seen: number[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN) ?? '[]') as number[]; } catch { /* storage may be closed */ }
  const all = fisherYatesShuffle(CAN_DRAW.filter((i) => language === 'en' || DRAW_WORDS[i]!.te), browserRng).sort((a, b) => Number(seen.includes(a)) - Number(seen.includes(b)));
  const list = all.slice(0, n);
  try { localStorage.setItem(SEEN, JSON.stringify([...list, ...seen.filter((i) => !list.includes(i))].slice(0, Math.floor(CAN_DRAW.length * 0.7)))); } catch { /* the same */ }
  return list;
};

interface Watch { list: number[]; at: number; since: number; open: boolean; score: number; right: number; gain: number; tries: string[] }
const freshWatch = (n: number, language: DrawLanguage): Watch => ({ list: pickSketches(n, language), at: 0, since: 0, open: false, score: 0, right: 0, gain: 0, tries: [] });

const WatchBoard: React.FC<{ w: Watch; language: DrawLanguage; onChange: (w: Watch) => void }> = ({ w, language, onChange }) => {
  const stage = useStage();
  const typing = useKeyboardRoom();
  const pad = useRef<SketchpadHandle>(null);
  const drawn = useRef(0);
  const word = DRAW_WORDS[w.list[w.at]!]!;
  const name = wordText(word, language);
  const [left, setLeft] = useState(1);
  const [note, setNote] = useState('');
  const live = useRef(w);
  live.current = w;
  const ink = useMemo(() => inkOf(SKETCHES[word.en]!), [word]);
  /** Which letters are given away, and in what order */
  const order = useMemo(() => fisherYatesShuffle(boxesOf(name).flatMap((b, i) => (b === null ? [i] : [])), browserRng), [name]);

  useEffect(() => { pad.current?.reset([]); drawn.current = 0; setNote(''); }, [w.at, w.list]);
  useEffect(() => {
    if (!stage.active) return undefined;
    const total = pointsIn(ink);
    const t = setInterval(() => {
      const now = live.current;
      const gone = stage.clockMs() - now.since;
      if (now.open) {
        if (gone >= SHOW_MS) onChange({ ...now, at: now.at + 1 < now.list.length ? now.at + 1 : now.at, since: stage.clockMs(), open: now.at + 1 >= now.list.length, gain: 0, tries: [], ...(now.at + 1 >= now.list.length ? { at: now.list.length } : {}) });
        return;
      }
      // The drawing is finished when a little more than half of the time has gone
      const want = Math.min(total, Math.ceil((gone / (WATCH_S * 580)) * total));
      if (want > drawn.current) { pad.current?.add(upTo(ink, drawn.current, want)); drawn.current = want; }
      setLeft(1 - gone / (WATCH_S * 1000));
      if (gone >= WATCH_S * 1000) { audioManager.playSfx('card-flip'); onChange({ ...now, open: true, since: stage.clockMs() }); }
    }, 60);
    return () => clearInterval(t);
  }, [stage, ink, onChange]);

  const letters = lettersOf(name);
  const given = new Set(order.slice(0, letters.length < 4 ? (left < 0.3 ? 1 : 0) : [0.55, 0.35, 0.18].filter((f) => left < f).length));
  const boxes = boxesOf(name).map((b, i) => (b === ' ' ? b : w.open || given.has(i) ? letters[i]! : null));
  const guess = (text: string) => {
    const verdict = judgeGuess(word, text);
    if (verdict === 'right') {
      const gain = guessPoints(WATCH_S * 1000 - (stage.clockMs() - w.since), WATCH_S * 1000);
      audioManager.playSfx('quiz-right', 1.1);
      pad.current?.add(upTo(ink, drawn.current, pointsIn(ink)));
      drawn.current = pointsIn(ink);
      onChange({ ...w, open: true, since: stage.clockMs(), gain, score: w.score + gain, right: w.right + 1 });
    } else {
      audioManager.playSfx(verdict === 'close' ? 'card-flip' : 'tap', 0.8);
      setNote(verdict === 'close' ? `${text}: so close!` : '');
      onChange({ ...w, tries: [...w.tries, text].slice(-6) });
    }
  };
  return (
    <div className="vt-draw" data-typing={typing || undefined}>
      <div className="vt-draw-word">
        <WordBoxes boxes={boxes} open={w.open} />
        <TimeBar endsAt={w.since + (w.open ? SHOW_MS : WATCH_S * 1000)} seconds={w.open ? SHOW_MS / 1000 : WATCH_S} now={stage.clockMs} urgent={!w.open} />
      </div>
      <Sketchpad ref={pad} pen={null} label="The computer's drawing">
        {w.open && (
          <div className="vt-pad-tell" role="status" data-good={w.gain > 0 || undefined}>
            <p className="text-sm font-bold opacity-85">{w.gain ? `Right! +${w.gain} points` : 'It was'}</p>
            <p className="vt-heading text-2xl font-extrabold leading-tight"><WordName word={word} language={language} /></p>
          </div>
        )}
      </Sketchpad>
      <div className="vt-draw-side">
        <p className="vt-talk-line" aria-live="polite">{note || (w.tries.length ? <>Not {w.tries.join(', ')}</> : language === 'te' ? 'Type it in Telugu or in English' : 'Type what it is as soon as you know')}</p>
        <GuessBox disabled={!stage.active || w.open} hint="Your guess" onGuess={guess} />
        {!typing && <button type="button" className="vt-draw-skip" disabled={!stage.active || w.open} onClick={() => onChange({ ...w, open: true, since: stage.clockMs() })}>I give up on this one</button>}
      </div>
    </div>
  );
};

/* One phone for everybody */

/** A clock that stands still between two drawings */
const STILL = () => 0;

interface Pass { players: string[]; turn: number; turns: number; phase: 'hand' | 'pick' | 'draw' | 'who' | 'shown'; choices: number[]; word: number | null; endsAt: number; stopped: number; scores: Record<string, number>; gains: Record<string, number>; used: number[] }
type PassRules = { people: number; rounds: number; seconds: number; words: 'easy' | 'mixed' | 'hard'; language: DrawLanguage };
const freshPass = (r: PassRules): Pass => {
  const players = Array.from({ length: r.people }, (_, i) => `Player ${i + 1}`);
  return { players, turn: 0, turns: r.people * r.rounds, phase: 'hand', choices: offerWords(r.words, r.language, [], browserRng), word: null, endsAt: 0, stopped: 0, scores: Object.fromEntries(players.map((p) => [p, 0])), gains: {}, used: [] };
};

const PassBoard: React.FC<{ g: Pass; rules: PassRules; onChange: (g: Pass) => void }> = ({ g, rules, onChange }) => {
  const stage = useStage();
  const pad = useRef<SketchpadHandle>(null);
  const [pen, setPen] = useState(FIRST_PEN);
  const [peek, setPeek] = useState(false);
  const drawer = g.players[g.turn % g.players.length]!;
  const tones = useMemo(() => raceTones(g.players), [g.players]);
  const word = g.word === null ? null : DRAW_WORDS[g.word]!;
  useEffect(() => { pad.current?.reset([]); setPeek(false); }, [g.turn]);
  useEffect(() => {
    if (g.phase !== 'draw' || !stage.active) return undefined;
    const t = setTimeout(() => { audioManager.playSfx('card-flip'); onChange({ ...g, phase: 'shown', gains: {} }); }, Math.max(0, g.endsAt - stage.clockMs()));
    return () => clearTimeout(t);
  }, [g, stage, onChange]);
  const give = (who: string | null) => {
    if (!who) { onChange({ ...g, phase: 'draw', endsAt: stage.clockMs() + g.stopped }); return; }
    const gains = { [who]: guessPoints(g.stopped, rules.seconds * 1000), [drawer]: 60 };
    audioManager.playSfx('quiz-right', 1.1);
    onChange({ ...g, phase: 'shown', gains, scores: Object.fromEntries(g.players.map((p) => [p, g.scores[p]! + (gains[p] ?? 0)])) });
  };
  const best = Math.max(...Object.values(g.scores));
  const cover = g.phase !== 'draw';
  return (
    <div className="vt-draw" data-drawing="">
      <div className="vt-draw-top"><RaceBar racers={g.players.map((id) => ({ id, name: id, tone: tones[id]!, value: g.scores[id]!, note: g.phase === 'shown' && g.gains[id] ? `+${g.gains[id]}` : undefined, leading: best > 0 && g.scores[id] === best }))} /></div>
      <div className="vt-draw-word">
        {g.phase === 'draw' && word ? (
          <button type="button" className="vt-draw-peek" onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} onKeyDown={(e) => e.key === 'Enter' && setPeek(!peek)}>{peek ? <WordName word={word} language={rules.language} /> : 'Hold to see your word again'}</button>
        ) : <p className="text-base font-extrabold">{g.phase === 'who' ? 'Who said it first?' : g.phase === 'shown' ? 'Pass the phone on' : `${drawer} draws`}</p>}
        <TimeBar endsAt={g.phase === 'draw' ? g.endsAt : g.phase === 'who' ? g.stopped : rules.seconds * 1000} seconds={rules.seconds} now={g.phase === 'draw' ? stage.clockMs : STILL} urgent={g.phase === 'draw'} />
      </div>
      <Sketchpad ref={pad} pen={g.phase === 'draw' && stage.active ? pen : null} label={`${drawer}'s drawing`}>
        {g.phase === 'hand' && <div className="vt-pad-ask"><p className="text-xl font-extrabold text-[#1F2430]">Give the phone to {drawer}</p><p className="font-semibold text-[#4A5264]">Nobody else should look.</p><Button size="lg" disabled={!stage.active} onClick={() => { audioManager.unlock(); audioManager.playSfx('whoosh'); onChange({ ...g, phase: 'pick' }); }}>Show my words</Button></div>}
        {g.phase === 'pick' && <div className="vt-pad-ask">{g.choices.map((c) => <Button key={c} size="lg" className="w-full" disabled={!stage.active} onClick={() => { audioManager.playSfx('go'); onChange({ ...g, phase: 'draw', word: c, endsAt: stage.clockMs() + rules.seconds * 1000, used: [...g.used, ...g.choices] }); }}><WordName word={DRAW_WORDS[c]!} language={rules.language} /></Button>)}</div>}
        {g.phase === 'shown' && word && <div className="vt-pad-tell" role="status" data-good={Object.keys(g.gains).length > 0 || undefined}><p className="text-sm font-bold opacity-85">{Object.keys(g.gains).length ? `${Object.keys(g.gains)[0]} got it!` : 'Time is up. It was'}</p><p className="vt-heading text-2xl font-extrabold leading-tight"><WordName word={word} language={rules.language} /></p></div>}
      </Sketchpad>
      <div className="vt-draw-side">
        {g.phase === 'draw' && (
          <>
            <PenBox pen={pen} onPen={setPen} onUndo={() => pad.current?.undo()} onClear={() => pad.current?.clear()} />
            <Button className="w-full" disabled={!stage.active} onClick={() => onChange({ ...g, phase: 'who', stopped: Math.max(0, g.endsAt - stage.clockMs()) })}><Check className="h-5 w-5" /> Someone got it!</Button>
          </>
        )}
        {g.phase === 'who' && (
          <div className="grid grid-cols-2 gap-2">
            {g.players.filter((p) => p !== drawer).map((p) => <Button key={p} variant="secondary" onClick={() => give(p)}>{p}</Button>)}
            <Button variant="outline" onClick={() => give(null)}><X className="h-4 w-4" /> Not yet</Button>
          </div>
        )}
        {g.phase === 'shown' && <Button size="lg" className="w-full" disabled={!stage.active} onClick={() => onChange(g.turn + 1 >= g.turns ? { ...g, turn: g.turns } : { ...g, turn: g.turn + 1, phase: 'hand', word: null, gains: {}, choices: offerWords(rules.words, rules.language, g.used, browserRng) })}>{g.turn + 1 >= g.turns ? 'See who won' : `Next: ${g.players[(g.turn + 1) % g.players.length]}`}</Button>}
        {cover && g.phase !== 'who' && g.phase !== 'shown' && <p className="vt-talk-line">Everybody guesses out loud</p>}
      </div>
    </div>
  );
};

export const SoloDrawGuess: React.FC = () => {
  const [way, setWay] = useState<'guess' | 'pass'>('guess');
  const [long, setLong] = useState<number>(5);
  const [rules, setRules] = useState<PassRules>({ people: 3, rounds: 2, seconds: 75, words: 'mixed', language: 'en' });
  const [w, setW] = useState<Watch>(() => freshWatch(5, 'en'));
  const [g, setG] = useState<Pass>(() => freshPass(rules));
  const reset = (o: { l?: number; r?: Partial<PassRules> } = {}) => {
    const r = { ...rules, ...o.r };
    const l = o.l ?? long;
    setLong(l);
    setRules(r);
    setW(freshWatch(l, r.language));
    setG(freshPass(r));
  };
  const watched = way === 'guess' && w.at >= w.list.length;
  const played = way === 'pass' && g.turn >= g.turns;
  const last = w.at >= w.list.length;
  const best = Math.max(...Object.values(g.scores));
  const winners = g.players.filter((p) => g.scores[p] === best);
  return (
    <GameScreen
      sameDevice={way === 'pass'}
      variant={way === 'guess' ? `The computer draws ${long}${rules.language === 'te' ? ', Telugu' : ''}` : `Pass one phone, ${rules.people} players`}
      status={way === 'guess' ? (last ? 'That was the last one' : `${w.at + 1} of ${w.list.length}, ${w.score} points`) : played ? 'That was the last one' : `Drawing ${g.turn + 1} of ${g.turns}`}
      setup={
        <>
          <StageOption label="On this phone" options={WAYS} value={way} onChange={setWay} />
          {way === 'guess' ? <StageOption label="How many" options={LONG} value={long as 5} onChange={(l) => reset({ l })} /> : (
            <>
              <StageOption label="Players" options={PEOPLE} value={rules.people} onChange={(people) => reset({ r: { people } })} />
              <StageOption label="Everybody draws" options={ROUNDS.map((r) => ({ ...r, label: ['Once', 'Twice', 'Three times'][r.id - 1]! }))} value={rules.rounds as 1} onChange={(rounds) => reset({ r: { rounds } })} />
            </>
          )}
          <StageOption label="Words in" options={LANGUAGES} value={rules.language} onChange={(language) => reset({ r: { language } })} />
          {way === 'pass' && (
            <StageMore>
              <StageOption label="Words" options={LEVELS} value={rules.words} onChange={(words) => reset({ r: { words } })} />
              <StageOption label="Time to draw" options={TIMES} value={rules.seconds as 75} onChange={(seconds) => reset({ r: { seconds } })} />
            </StageMore>
          )}
        </>
      }
      revealDelayMs={300}
      result={
        watched ? { kind: 'done', headline: w.right === w.list.length ? 'You got them all!' : `${w.right} of ${w.list.length} right`, stats: [{ label: 'Points', value: w.score }, { label: 'Right', value: `${w.right} of ${w.list.length}` }], score: { value: w.score, label: `${w.score} points`, better: 'high' } }
          : played ? { kind: 'done', headline: winners.length > 1 ? `${winners.join(' and ')} share it` : `${winners[0]} wins!`, standings: [...g.players].sort((a, b) => g.scores[b]! - g.scores[a]!).map((id) => ({ id, name: id, metric: `${g.scores[id]} points`, isWinner: winners.includes(id) })) }
            : null
      }
      onRestart={() => reset()}
    >
      {way === 'guess' ? <WatchBoard w={last ? { ...w, at: w.list.length - 1, open: true } : w} language={rules.language} onChange={setW} /> : <PassBoard g={played ? { ...g, turn: g.turns - 1, phase: 'shown' } : g} rules={rules} onChange={setG} />}
    </GameScreen>
  );
};
