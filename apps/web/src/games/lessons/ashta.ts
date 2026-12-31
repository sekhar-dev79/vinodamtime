import { ashtaChammaModule, goalOf, isGrace, outerLength, throwName, type AshtaChammaState } from '@vinodam/game-ashta-chamma';
import type { LearnStep } from '../../stage/LearnPlayer';
import { seeded } from './build';

/** A whole short game, played by the computer, with a reason for everything that happens */
export function ashtaLesson(seed = 9): Array<LearnStep<AshtaChammaState>> {
  const cfg = { ...ashtaChammaModule.defaultConfig, pawns: 2 };
  const rng = seeded(seed);
  let s = ashtaChammaModule.createInitialState(cfg, { playerIds: ['Lakshmi', 'Ravi'], rng, nowIso: '' }).state;
  const steps: Array<LearnStep<AshtaChammaState>> = [
    { state: s, title: 'Home to the middle', ms: 3000, text: 'Each player starts on the crossed square in front of them. The way leads round the outer squares against the clock, then round the inner ones the other way, and into the middle.' },
  ];
  const outer = outerLength(s.size);
  const goal = goalOf(s.size);
  const told = new Set<string>();
  const once = (key: string, text: string, else_ = '') => { if (told.has(key)) return else_; told.add(key); return text; };
  while (!s.winnerPlayerId && steps.length < 260) {
    const id = s.currentTurnPlayerId;
    const next = ashtaChammaModule.applyAction(s, id, ashtaChammaModule.getBotAction!(s, id, 'difficult', cfg, rng)!, cfg, rng).state;
    const e = next.event!;
    let title = `${id}'s turn`;
    let text = '';
    if (e.kind === 'throw') {
      const grace = isGrace(s.size, e.value);
      const up = e.mouths.filter(Boolean).length;
      text = grace
        ? `${throwName(s.size, e.value)}! ${up ? 'All four shells show their mouth, that is 4' : 'No shell shows its mouth, that is 8'}. ${once('grace', 'Chamma and ashta both give another throw.', `${id} may throw again.`)}`
        : `${up} ${up === 1 ? 'shell shows its' : 'shells show their'} mouth: ${id} ${once('count', 'walks that many squares', `has ${e.value} to walk`)}.`;
      if (grace) title = throwName(s.size, e.value);
      if (e.outcome === 'no-move') text += ' No pawn can use it.';
      if (e.outcome === 'three-graces') text = 'The third chamma or ashta in a row. That is too much luck, and the turn is over.';
    } else {
      const land = e.path.at(-1)!;
      if (next.winnerPlayerId) { title = `${id} wins`; text = 'The last pawn is in the middle. The game is won.'; }
      else if (e.captured.length) {
        title = 'A hit!';
        text = `${id} lands on ${e.captured[0]!.playerId}, whose pawn starts again from home. A hit gives another throw. ${s.hits[id] ? '' : `And now ${id} may turn into the inner squares.`}`;
      } else if (e.home) { title = 'In the middle'; text = `An exact throw brings the pawn into the middle. ${once('exact', 'A throw that is too large cannot be used there.')}`; }
      else if (e.round) text = `${id} has not hit anybody yet, so the way in is shut and the pawn goes round again.`;
      else if (land >= outer && e.from < outer) text = `The pawn turns into the inner squares. From here it walks the other way round.`;
      else if (land < outer && land % (outer / 4) === 0) text = `A crossed square. ${once('safe', 'Nobody can be hit here, and pawns of both sides may share it.', 'Here the pawn is safe.')}`;
      else if (land > outer) text = `On towards the middle. ${goal - land} more to go.`;
      else text = `${id} walks ${e.value}. ${once('chase', 'A good square is a short way behind a rival, or on a cross.')}`;
    }
    steps.push({ state: next, title, text: text.trim(), ms: e.kind === 'throw' ? 1900 : 700 + e.path.length * 230 + e.captured.length * 700 });
    s = next;
  }
  return steps;
}
