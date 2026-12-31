import type { RandomSource } from '@vinodam/fairness';
import { BRAINVITA_VARIANTS, brainvitaSolution, applyBrainvitaMove, createBrainvitaState, type BrainvitaState, type BrainvitaVariant } from '@vinodam/game-brainvita';
import { canPlay, lastCardModule, type LastCardConfig, type LastCardState } from '@vinodam/game-last-card';
import { cubeShape, guideCube, METHODS, parseMove, solveCubeByLayers, nameTurn, type CubeMethod, type Face, type LayerTurn } from '@vinodam/game-magic-cube';
import { closedMills, menOnBoard, MORRIS_BOARDS, morrisModule, morrisSide, type MorrisAction, type MorrisState } from '@vinodam/game-morris';
import { groupOf, POCKETS, type PoolBall, type PoolGroup, type PoolState } from '@vinodam/game-pool';
import { countDiscs, reversiModule, reversiMoves, reversiSide, type ReversiState } from '@vinodam/game-reversi';
import { vamanaModule, type VamanaState } from '@vinodam/game-vamana';
import type { LearnStep } from '../../stage/LearnPlayer';
import { cardName, SUIT_LOOK } from '../lastcard/PlayingCard';
import { LAST_CARD_GAME, MORRIS_GAME, POOL_GAME, REVERSI_GAME, VAMANA_GAME } from './scripts';

/** The same numbers every time, so a written game replays as it was played */
export const seeded = (seed: number): RandomSource => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { int: (x, y) => x + Math.floor(next() * (y - x)) };
};
const FLAT: RandomSource = { int: (a) => a };

/* Brainvita */

export function brainvitaLesson(variant: BrainvitaVariant): Array<LearnStep<BrainvitaState>> {
  const info = BRAINVITA_VARIANTS.find((v) => v.id === variant)!;
  let s = createBrainvitaState(variant);
  const { size } = s;
  const where = (i: number) => `row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
  const steps: Array<LearnStep<BrainvitaState>> = [{
    state: s, title: `${info.name}: ${info.marbles} marbles`, ms: 2600,
    text: `Every jump takes the marble it passes over. The aim is to be left with one. Watch how the edges are emptied first and the marbles stay together.`,
  }];
  // The corners of the board, by the part of it they belong to
  const third = (v: number) => (v < Math.floor(size / 2) - 1 ? 0 : v > Math.ceil(size / 2) ? 2 : 1);
  const region = (i: number) => third(Math.floor(i / size)) * 3 + third(i % size);
  const NAMES: Record<number, string> = info.tri ? {} : { 1: 'top arm', 3: 'left arm', 5: 'right arm', 7: 'bottom arm' };
  const count = (b: BrainvitaState, r: number) => b.board.filter((c, i) => c === 1 && region(i) === r).length;
  let run = 0;
  let lastTo = -1;
  for (const m of brainvitaSolution(variant)) {
    const next = applyBrainvitaMove(s, m);
    run = m.from === lastTo ? run + 1 : 1;
    lastTo = m.to;
    const cleared = Object.keys(NAMES).map(Number).find((r) => count(s, r) > 0 && count(next, r) === 0);
    const left = next.marblesLeft;
    const dr = Math.sign(Math.floor(m.to / size) - Math.floor(m.from / size));
    const dc = Math.sign((m.to % size) - (m.from % size));
    const way = dr && dc ? 'along the slant' : dr < 0 ? 'up' : dr > 0 ? 'down' : dc < 0 ? 'to the left' : 'to the right';
    const text = next.won
      ? `One marble${next.perfect ? ', and it stands in the middle. That is the perfect finish' : ' left. Solved'}.`
      : cleared !== undefined ? `The ${NAMES[cleared]} is empty now. Nothing will be stranded there, so it can be forgotten.`
      : run > 1 ? `The same marble jumps again, ${way}. ${run === 2 ? 'Runs like this clear a lot without leaving anyone behind.' : `That is ${run} in a row.`}`
      : left <= 5 ? `${left} left. Look for the last chain: each jump has to land beside the next marble.`
      : `The marble at ${where(m.from)} jumps ${way}.`;
    steps.push({ state: next, title: `${left} left`, text, ms: 1000 });
    s = next;
  }
  return steps;
}

/* Nine Men's Morris */

export function morrisLesson(): Array<LearnStep<MorrisState>> {
  let s = morrisModule.createInitialState({ board: 'nine', flying: true }, { playerIds: ['White', 'Black'], rng: FLAT, nowIso: '' }).state;
  const b = MORRIS_BOARDS.nine;
  const steps: Array<LearnStep<MorrisState>> = [{
    state: s, title: 'Two ways to win', ms: 2600,
    text: 'Bring the other side down to two men, or leave it with no move. Each side has nine men. First they are put down, one at a time.',
  }];
  const two = (st: MorrisState, side: 0 | 1) => b.mills.filter((m) => m.filter((p) => st.cells[p] === side).length === 2 && m.some((p) => st.cells[p] === null));
  let moved = false;
  let flew = false;
  for (const w of MORRIS_GAME.split(' ')) {
    const id = s.currentTurnPlayerId;
    const side = morrisSide(s, id);
    const foe = (1 - side) as 0 | 1;
    const action: MorrisAction = w[0] === 'x' ? { type: 'take', at: Number(w.slice(1)) } : w.includes('-') ? { type: 'move', from: Number(w.split('-')[0]), to: Number(w.split('-')[1]) } : { type: 'place', to: Number(w) };
    const next = morrisModule.applyAction(s, id, action, { board: 'nine', flying: true }).state;
    const other = id === 'White' ? 'Black' : 'White';
    let title = action.type === 'place' ? 'Putting men down' : 'Moving';
    let text = '';
    if (next.winnerPlayerId) {
      title = `${id} wins`;
      text = `${other} has two men left and cannot make a mill any more. The game is over.`;
    } else if (action.type === 'take') {
      const broke = two(s, foe).some((m) => m.includes(action.at) && !two(next, foe).some((q) => q === m));
      text = broke ? `${id} takes the man that was about to help ${other} close a mill.` : `${id} takes a man that stands outside a mill. Men in a mill are safe.`;
      title = 'A man is taken';
    } else {
      const { to } = action as { to: number };
      const mills = next.last!.mills.length;
      const blocks = b.millsAt[to]!.some((m) => m.filter((p) => s.cells[p] === foe).length === 2);
      const opened = action.type === 'move' && closedMills(b, s.cells, action.from, side).length > 0;
      const threats = two(next, side).filter((m) => m.includes(to)).length;
      const roads = b.neighbours[to]!.length;
      if (mills > 0) { title = 'A mill!'; text = mills > 1 ? `${id} closes two mills at once. Still only one man may be taken.` : `Three in a line. ${id} has closed a mill and may take a black or white man of the other side.`.replace('a black or white man of the other side', `one of ${other}\u2019s men`); } else if (next.last!.kind === 'fly') {
        title = 'Flying';
        text = flew ? `${id} flies again.` : `${id} is down to three men, and may now jump to any free point instead of sliding.`;
        flew = true;
      } else if (blocks) text = `${other} had two in that line. ${id} stands in the gap.`;
      else if (opened) text = `${id} opens a mill on purpose. Closing it again next turn will take another man.`;
      else if (threats > 1) text = `This man belongs to two lines at once. ${other} can only stop one of them.`;
      else if (threats === 1) text = `Now ${id} has two in a line, and threatens to close it.`;
      else if (action.type === 'place') text = roads === 4 ? `${id} takes a crossing. Four lines meet there, so this man can never be shut in easily.` : roads === 3 ? `${id} takes a point where three lines meet.` : `${id} takes a corner. Only two lines leave it, but it belongs to two mills.`;
      else text = moved ? `${id} moves nearer to its next mill.` : `All the men are down. From here they slide along the lines, one point at a time. ${id} moves first.`;
      if (action.type === 'move') moved = true;
    }
    const left = `${menOnBoard(next.cells, 0) + next.hand[0]} to ${menOnBoard(next.cells, 1) + next.hand[1]}`;
    steps.push({ state: next, title, text: action.type === 'take' && !next.winnerPlayerId ? `${text} It is ${left} now.` : text, ms: 1100 });
    s = next;
  }
  return steps;
}

/* Reversi */

export function reversiLesson(): Array<LearnStep<ReversiState>> {
  let s = reversiModule.createInitialState({ size: 6 }, { playerIds: ['Dark', 'Light'], rng: FLAT, nowIso: '' }).state;
  const n = s.size;
  const steps: Array<LearnStep<ReversiState>> = [{ state: s, title: 'Most discs at the end wins', ms: 2600, text: 'A game on the small board. Dark opens. Every move has to trap at least one light disc between two dark ones, and then it turns over.' }];
  const corners = [0, n - 1, n * (n - 1), n * n - 1];
  for (const w of REVERSI_GAME.split(' ')) {
    const id = s.currentTurnPlayerId;
    const side = reversiSide(s, id);
    const at = Number(w);
    const next = reversiModule.applyAction(s, id, { type: 'place', at }, { size: 6 }).state;
    const flips = next.last!.flipped.length;
    const foe = id === 'Dark' ? 'Light' : 'Dark';
    const r = Math.floor(at / n);
    const c = at % n;
    const edge = r === 0 || c === 0 || r === n - 1 || c === n - 1;
    const beside = corners.find((k) => Math.abs(Math.floor(k / n) - r) <= 1 && Math.abs((k % n) - c) <= 1 && k !== at);
    const choices = reversiMoves(next.cells, n, (1 - side) as 0 | 1).length;
    const score = `${countDiscs(next.cells, 0)} to ${countDiscs(next.cells, 1)}`;
    const text = next.winnerPlayerId || next.isDraw ? `Nobody can move any more. Dark ${countDiscs(next.cells, 0)}, light ${countDiscs(next.cells, 1)}.`
      : next.passed ? `${foe} has no move at all and has to pass. ${id} goes again.`
      : corners.includes(at) ? `A corner! No line runs through it, so it can never be turned back. ${id} builds along the edge from here.`
      : beside !== undefined && next.cells[beside] === null ? `This square touches an empty corner. That is a risk: ${foe} may soon be able to jump in there.`
      : choices <= 2 && next.moves < 28 ? `Now ${foe} has only ${choices} ${choices === 1 ? 'move' : 'moves'} to choose from. Few choices lead to bad moves.`
      : flips >= 5 ? `${flips} discs turn at once. It looks strong, but many of them can still turn back.`
      : edge ? 'A disc on the edge can only be turned along that edge, so it is hard to win back.'
      : flips === 1 ? 'One disc turns. Early on, turning few discs keeps your choices open.'
      : `${flips} discs turn over.`;
    steps.push({ state: next, title: next.winnerPlayerId ? `${next.winnerPlayerId} wins` : `${id} plays, ${score}`, text, ms: 1200 + flips * 40 });
    s = next;
  }
  return steps;
}

/* Vamana Guntalu */

export function vamanaLesson(sowMs: (s: VamanaState) => number): Array<LearnStep<VamanaState>> {
  let s = vamanaModule.createInitialState({ rules: 'vamana', seeds: 5, rounds: 1, fours: true }, { playerIds: ['You', 'Rival'], rng: FLAT, nowIso: '' }).state;
  const steps: Array<LearnStep<VamanaState>> = [{ state: s, title: 'Fourteen pits, five seeds in each', ms: 2800, text: 'The seven pits near you are yours. On your turn you lift all the seeds from one of them and sow them round the board, one in each pit.' }];
  for (const w of VAMANA_GAME.split(' ')) {
    const id = s.currentTurnPlayerId;
    const you = id === 'You';
    const next = vamanaModule.applyAction(s, id, { type: 'sow', pit: Number(w) }, vamanaModule.defaultConfig).state;
    const { trace } = next.last!;
    const lifts = trace.filter((t) => t[0] === 'lift').length;
    const prize = trace.find((t) => t[0] === 'take');
    const fours = trace.filter((t) => t[0] === 'four');
    const won = prize ? next.last!.won - fours.filter((t) => t[2] === (you ? 0 : 1)).length * 4 : 0;
    const who = you ? 'You' : 'Your rival';
    const parts = [
      lifts > 1 ? `${who} ${you ? 'run' : 'runs'} out of seeds ${lifts - 1 === 1 ? 'once' : `${lifts - 1} times`}, ${you ? 'lift' : 'lifts'} the next pit each time and ${you ? 'go' : 'goes'} on.` : `${who} ${you ? 'sow' : 'sows'} one pit.`,
      ...(fours.length > 0 ? [`${fours.length === 1 ? 'A pit reaches' : `${fours.length} pits reach`} exactly four, and ${fours.length === 1 ? 'its owner takes' : 'their owners take'} them.`] : []),
      prize ? `Then the next pit is empty, so the ${won} in the pit after it are won.` : 'Then the next two pits are empty. Nothing is won.',
    ];
    const text = next.winnerPlayerId || next.isDraw ? `${parts.join(' ')} One side has run dry, so the rest are gathered in and counted.` : parts.join(' ');
    steps.push({ state: next, title: next.winnerPlayerId ? `${next.winnerPlayerId} ${next.winnerPlayerId === 'You' ? 'win' : 'wins'}, ${Math.max(...next.store)} to ${Math.min(...next.store)}` : `${you ? 'Your turn' : 'Rival'}: ${next.store[0]} to ${next.store[1]}`, text, ms: sowMs(next) + 600 });
    s = next;
  }
  return steps;
}

/* Last Card */

export function lastCardLesson(): Array<LearnStep<LastCardState>> {
  const cfg: LastCardConfig = { stacking: false, sevenZero: false, callRule: true, target: 0 };
  const rng = seeded(LAST_CARD_GAME.seed);
  let s = lastCardModule.createInitialState(cfg, { playerIds: ['You', 'Asha', 'Ravi'], rng, nowIso: '' }).state;
  const steps: Array<LearnStep<LastCardState>> = [{ state: s, title: 'Seven cards each', ms: 2800, text: 'The first to play every card wins. A card fits if it has the suit or the number of the one on top. This is your hand, and Asha and Ravi play against you.' }];
  for (let i = 0; i < LAST_CARD_GAME.n; i++) {
    const id = s.currentTurnPlayerId;
    const a = lastCardModule.getBotAction!(s, id, 'medium', cfg, rng)!;
    const next = lastCardModule.applyAction(s, id, a, cfg, rng).state;
    const you = id === 'You';
    const v = (they: string, mine: string) => (you ? `You ${mine}` : `${id} ${they}`);
    const name = (p: string) => (p === 'You' ? 'you' : p);
    const top = s.pile[s.pile.length - 1]!;
    const played = next.events.find((e) => e.kind === 'play')?.card;
    let text: string;
    if (played) {
      const why = !played.suit ? `Wild cards fit anything. ${v('chooses', 'choose')} ${SUIT_LOOK[next.suit].name}` : played.suit === s.suit ? `Same suit` : `Same ${/^\d$/.test(played.kind) ? 'number' : 'sign'}, so the suit changes to ${SUIT_LOOK[next.suit].name}`;
      const then = played.kind === 'skip' ? ` ${name(next.events.find((e) => e.kind === 'skip')!.to!).replace(/^y/, 'Y')} ${next.events.find((e) => e.kind === 'skip')!.to === 'You' ? 'miss' : 'misses'} a turn.`
        : played.kind === 'turn' ? ' Now play runs the other way round.'
        : played.kind === 'plus2' ? ` The next player draws two and misses a turn.`
        : played.kind === 'plus4' ? ' The next player has to take four, or call it a bluff.'
        : '';
      const call = next.events.some((e) => e.called) ? ` ${v('has', 'have')} one card left and called it in time.` : '';
      const out = next.winnerPlayerId ? ` That was the last one. ${v('wins', 'win')}!` : '';
      text = `${v('plays', 'play')} ${cardName(played)}. ${why}.${then}${call}${out}`;
    } else if (a.type === 'draw') {
      const stuck = !s.hands[id]!.some((c) => canPlay(s, c));
      text = `${stuck ? `${v('has', 'have')} nothing that fits ${cardName(top)}` : v('waits', 'wait')} and ${you ? 'draw' : 'draws'} a card.${next.currentTurnPlayerId === id ? ' It fits, so it may be played at once.' : ''}`;
    } else if (a.type === 'accept') text = `${v('takes', 'take')} the ${s.pending!.n} cards, and the turn passes.`;
    else if (a.type === 'challenge') text = next.events[0]!.kind === 'caught' ? `${v('calls', 'call')} the bluff, and it was one. ${next.events[0]!.to} draws the four instead.` : `${v('calls', 'call')} the bluff, but it was honest. That costs six cards instead of four.`;
    else text = `${v('keeps', 'keep')} the card.`;
    const count = (p: string) => `${p} ${next.counts[p]}`;
    steps.push({ state: next, title: next.winnerPlayerId ? `${next.winnerPlayerId} ${next.winnerPlayerId === 'You' ? 'win' : 'wins'}` : ['You', 'Asha', 'Ravi'].map(count).join(', '), text, ms: 1200 });
    s = next;
  }
  return steps;
}

/* 8 Ball Pool */

export function poolLesson(shotMs: (s: PoolState) => number): Array<LearnStep<PoolState>> {
  const read = (text: string): PoolBall[] => text.split(' ').map((w, n) => (w === '-' ? { n, x: 0, y: 0, potted: true } : { n, x: Number(w.split(',')[0]), y: Number(w.split(',')[1]), potted: false }));
  const order = ['You', 'Rival'];
  let s: PoolState = {
    playerOrder: order, rules: 'eight', callEight: false, balls: read(POOL_GAME.start), groups: { You: null, Rival: null }, currentTurnPlayerId: 'You', inHand: 'line', broken: false,
    shots: 0, last: null, winnerPlayerId: null, resigned: false,
  };
  const steps: Array<LearnStep<PoolState>> = [{ state: s, title: 'The rack', ms: 2800, text: 'Solids are 1 to 7, stripes 9 to 15. The black eight comes last. You break from behind the line, and hit the front ball hard and full.' }];
  const holes = ['far left corner', 'far right corner', 'left side', 'right side', 'near left corner', 'near right corner'];
  POOL_GAME.shots.forEach((q, i) => {
    const by = s.currentTurnPlayerId;
    const you = by === 'You';
    const from = s.balls.map((b) => (b.n === 0 && q.p ? { ...b, x: q.p[0]!, y: q.p[1]!, potted: false } : { ...b }));
    const mine: PoolGroup | null = q.g === 0 ? null : q.g === 1 ? 'solids' : 'stripes';
    const end = i === POOL_GAME.shots.length - 1;
    const next: PoolState = {
      ...s, balls: read(q.b), groups: { You: mine, Rival: mine && (mine === 'solids' ? 'stripes' : 'solids') }, currentTurnPlayerId: order[q.t]!, inHand: q.h ? 'any' : null, broken: true, shots: i + 1,
      last: { by, shot: { angle: q.s[0]!, power: q.s[1]!, side: q.s[2]!, lift: q.s[3]! }, from, potted: q.d, foul: q.f as null, tone: q.f ? 'foul' : end ? 'win' : q.d.length ? 'good' : 'plain', text: q.x },
      winnerPlayerId: end ? by : null,
    };
    const who = you ? 'You' : 'Your rival';
    const lift = q.s[3]!;
    const spin = lift <= -0.3 ? ` Hitting low draws the white back.` : lift >= 0.3 ? ' Hitting high makes the white follow through.' : '';
    const settled = !s.groups.You && mine;
    const own = q.d.filter((n) => n !== 8);
    let text: string;
    if (i === 0) text = own.length ? `A good break: ${own.length === 1 ? `the ${own[0]} drops` : `${own.length} balls drop`}. The table is still open, and you play on.` : 'The balls are spread, but none dropped. The table is still open.';
    else if (end) text = `${mine === 'solids' ? 'All seven solids' : 'All seven stripes'} are gone, so the eight is on. It drops, and the game is won.`;
    else if (q.f) text = `${q.x} That is a foul, and the other side may put it down anywhere.`;
    else if (q.d.length) {
      const near = POCKETS.map((p, k) => ({ k, d: Math.hypot(p.x - from[q.d[0]!]!.x, p.y - from[q.d[0]!]!.y) })).sort((a, b) => a.d - b.d)[0]!.k;
      const targetLine = Math.atan2(from[q.d[0]!]!.y - from[0]!.y, from[q.d[0]!]!.x - from[0]!.x);
      const off = Math.abs(Math.atan2(Math.sin(targetLine - q.s[0]!), Math.cos(targetLine - q.s[0]!)));
      const far = Math.hypot(from[q.d[0]!]!.x - from[0]!.x, from[q.d[0]!]!.y - from[0]!.y);
      const cut = off * far > 1.35 ? 'a thin cut' : off * far > 0.55 ? 'a cut' : 'nearly straight';
      text = `${who} ${you ? 'pot' : 'pots'} ${q.d.length === 1 ? `the ${q.d[0]}` : `the ${q.d.slice(0, -1).join(', ')} and the ${q.d[q.d.length - 1]}`}, ${cut}, near the ${holes[near]}.${settled ? ` That settles it: ${you === (mine === groupOf(q.d[0]!)) || you ? `you have ${mine}` : `you get ${mine}`}.` : ''}${spin}`;
    } else text = `${who} ${you ? 'miss' : 'misses'}, and the turn passes.${spin}`;
    steps.push({ state: next, title: end ? `${by} ${you ? 'win' : 'wins'}` : `Shot ${i + 1}: ${you ? 'you' : 'your rival'}`, text, ms: shotMs(next) + 900 });
    s = next;
  });
  return steps;
}

/* Magic Cube */

export interface CubeLessonState { stickers: Face[]; turned: { turn: LayerTurn; key: number } | null }
const SCRAMBLE = "R U2 F' L B2 D' R2 F U' L2 B D2 R' F2 U B' L2 D";

export function cubeLesson(n: 2 | 3, method: CubeMethod): Array<LearnStep<CubeLessonState>> {
  const shape = cubeShape(n);
  let c = shape.solved();
  for (const m of SCRAMBLE.split(' ')) c = shape.turn(c, parseMove(m, n));
  const info = METHODS.find((m) => m.id === method)!;
  const steps: Array<LearnStep<CubeLessonState>> = [{
    state: { stickers: c, turned: null }, title: `A mixed cube, the ${info.name} way`, ms: 2800,
    text: `${info.about} ${n === 3 ? 'The middles never move, so they say which colour goes where.' : 'A small cube has no middles, only corners.'}`,
  }];
  let key = 0;
  const parts = n === 2 && method === 'layers'
    ? solveCubeByLayers(2, c).map((p) => ({ title: p.title, text: p.text, turns: p.moves, formula: '' }))
    : guideCube(n, c, method).map((p) => ({ title: p.title, text: p.text, turns: [...p.setup, ...p.moves], formula: p.moves.map((t) => nameTurn(t, n)).join(' ') }));
  parts.forEach((p, k) => p.turns.forEach((turn, i) => {
    c = shape.turn(c, turn);
    const last = k === parts.length - 1 && i === p.turns.length - 1;
    steps.push({
      state: { stickers: c, turned: { turn, key: ++key } },
      title: p.title,
      text: last ? 'Solved. Every cube can be brought home this way, whatever it looks like at the start.' : `${p.text}${p.formula ? ` ${p.formula}` : ''}`,
      ms: 620,
    });
  }));
  return steps;
}
