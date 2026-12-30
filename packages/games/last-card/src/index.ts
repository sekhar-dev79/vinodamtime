import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

/** Four suits, told apart by colour and by symbol */
export const SUITS = ['flame', 'sun', 'leaf', 'wave'] as const;
export type Suit = (typeof SUITS)[number];
export type CardKind = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'turn' | 'plus2' | 'wild' | 'plus4';
export interface Card {
  id: number;
  suit: Suit | null;
  kind: CardKind;
}

export const lastCardConfigSchema = z.object({
  /** Answer a plus card with another one and pass the sum on */
  stacking: z.boolean().default(false),
  /** Sevens swap hands with a player you choose, zeros pass every hand along */
  sevenZero: z.boolean().default(false),
  /** Say "last card" before you play your second to last one, or draw two */
  callRule: z.boolean().default(true),
  /** Points that win the match, or 0 for a single round */
  target: z.union([z.literal(0), z.literal(200), z.literal(500)]).default(0),
});
export type LastCardConfig = z.infer<typeof lastCardConfigSchema>;

export type LastCardAction =
  | { type: 'play'; card: number; suit?: Suit; swapWith?: string; call?: boolean }
  | { type: 'draw' }
  | { type: 'keep' }
  | { type: 'accept' }
  | { type: 'challenge' }
  | { type: 'next' };

export interface LastCardEvent {
  kind: 'play' | 'draw' | 'keep' | 'skip' | 'turn' | 'forgot' | 'caught' | 'cleared' | 'swap' | 'pass-hands' | 'reshuffle' | 'out';
  by: string;
  card?: Card;
  n?: number;
  to?: string;
  suit?: Suit;
  called?: boolean;
}

export interface LastCardState extends Record<string, unknown> {
  playerOrder: string[];
  config: LastCardConfig;
  hands: Record<string, Card[]>;
  counts: Record<string, number>;
  drawPile: Card[];
  drawCount: number;
  /** The last one is on top */
  pile: Card[];
  suit: Suit;
  dir: 1 | -1;
  currentTurnPlayerId: string;
  /** Plus cards waiting to be answered. `bluff` is set when the player could have followed suit instead. */
  pending: { n: number; kind: 'plus2' | 'plus4'; by: string; bluff: boolean; solo: boolean } | null;
  /** The card just drawn, which may be played at once */
  drawn: number | null;
  events: LastCardEvent[];
  /** Goes up with every action, so a screen knows what it has not shown yet */
  tick: number;
  scores: Record<string, number>;
  round: number;
  starter: string;
  roundResult: { winnerId: string; points: number } | null;
  winnerPlayerId: string | null;
}

export const cardPoints = (c: Card): number => (c.kind === 'wild' || c.kind === 'plus4' ? 50 : /^\d$/.test(c.kind) ? Number(c.kind) : 20);
export const isWild = (c: Card): boolean => c.suit === null;

export function buildDeck(): Card[] {
  const deck: Card[] = [];
  const add = (suit: Suit | null, kind: CardKind, n: number) => { for (let i = 0; i < n; i++) deck.push({ id: deck.length + 1, suit, kind }); };
  for (const suit of SUITS) {
    add(suit, '0', 1);
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'turn', 'plus2'] as const) add(suit, k, 2);
  }
  add(null, 'wild', 4);
  add(null, 'plus4', 4);
  return deck;
}

const top = (s: Pick<LastCardState, 'pile'>): Card => s.pile[s.pile.length - 1]!;

export function canPlay(s: Pick<LastCardState, 'pile' | 'suit' | 'pending' | 'config' | 'drawn'>, card: Card): boolean {
  if (s.drawn !== null && card.id !== s.drawn) return false;
  if (s.pending) return s.config.stacking && (card.kind === s.pending.kind || (s.pending.kind === 'plus2' && card.kind === 'plus4'));
  return isWild(card) || card.suit === s.suit || card.kind === top(s).kind;
}

const seatAfter = (s: Pick<LastCardState, 'playerOrder' | 'dir'>, id: string, steps = 1): string => {
  const n = s.playerOrder.length;
  return s.playerOrder[(((s.playerOrder.indexOf(id) + s.dir * steps) % n) + n) % n]!;
};
const withCounts = (s: LastCardState): LastCardState => ({ ...s, counts: Object.fromEntries(s.playerOrder.map((p) => [p, s.hands[p]!.length])), drawCount: s.drawPile.length });

function deal(players: readonly string[], rng: RandomSource) {
  const deck = fisherYatesShuffle(buildDeck(), rng);
  const hands = Object.fromEntries(players.map((p) => [p, deck.splice(0, 7)]));
  // A plain number opens the pile, so nobody is hit before they have played
  const at = deck.findIndex((c) => /^\d$/.test(c.kind));
  const [first] = deck.splice(at, 1);
  return { hands, drawPile: deck, pile: [first!], suit: first!.suit! };
}

function draw(s: LastCardState, id: string, n: number, rng: RandomSource): Card[] {
  const got: Card[] = [];
  for (let i = 0; i < n; i++) {
    if (s.drawPile.length === 0) {
      if (s.pile.length <= 1) break;
      const keep = top(s);
      s.drawPile = fisherYatesShuffle(s.pile.slice(0, -1), rng);
      s.pile = [keep];
      s.events.push({ kind: 'reshuffle', by: id });
    }
    got.push(s.drawPile.pop()!);
  }
  s.hands = { ...s.hands, [id]: [...s.hands[id]!, ...got] };
  return got;
}

const fixedRng = (rng?: RandomSource): RandomSource => rng ?? { int: (a) => a };

export const lastCardModule: GameModule<LastCardConfig, LastCardState, LastCardAction> = {
  id: 'last-card',
  name: 'Last Card',
  description: 'Follow the suit or the number, hit the others with action cards, and be first with an empty hand.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 6,
  offlineCapable: true,
  instructions: [
    'Play a card that matches the top one by suit or by number.',
    'No match? Draw one. If it fits, you may play it at once.',
    'Say "Last card" before you play your second to last card, or you draw two.',
    'First to empty their hand wins.',
  ],
  defaultConfig: { stacking: false, sevenZero: false, callRule: true, target: 0 },
  configSchema: lastCardConfigSchema,

  createInitialState(config, ctx) {
    const players = ctx.playerIds.slice(0, 6);
    const first = players[0]!;
    const state: LastCardState = {
      ...deal(players, ctx.rng),
      playerOrder: players, config: { ...lastCardModule.defaultConfig, ...config }, counts: {}, drawCount: 0, dir: 1, currentTurnPlayerId: first,
      pending: null, drawn: null, events: [], tick: 0, scores: Object.fromEntries(players.map((p) => [p, 0])), round: 1, starter: first, roundResult: null, winnerPlayerId: null,
    };
    return { state: withCounts(state), currentTurnPlayerId: first };
  },

  validateAction(s, playerId, action) {
    const no = (reason: string) => ({ valid: false, reason });
    if (s.winnerPlayerId) return no('The game is over.');
    if (s.currentTurnPlayerId !== playerId) return no('Wait for your turn.');
    if (action.type === 'next') return s.roundResult ? { valid: true } : no('This round is still going.');
    if (s.roundResult) return no('The next round is about to start.');
    switch (action.type) {
      case 'play': {
        const card = s.hands[playerId]!.find((c) => c.id === action.card);
        if (!card) return no('That card is not in your hand.');
        if (!canPlay(s, card)) return no(s.pending ? 'Answer the plus card first.' : 'Match the suit or the number.');
        if (isWild(card) && !(action.suit && SUITS.includes(action.suit))) return no('Choose a suit.');
        const goesOut = s.hands[playerId]!.length === 1;
        if (s.config.sevenZero && card.kind === '7' && !goesOut && (!action.swapWith || action.swapWith === playerId || !s.playerOrder.includes(action.swapWith))) return no('Choose who to swap hands with.');
        return { valid: true };
      }
      case 'draw': return s.pending ? no('Take the cards or answer them.') : s.drawn !== null ? no('You have drawn already.') : { valid: true };
      case 'keep': return s.drawn !== null ? { valid: true } : no('Draw first.');
      case 'accept': return s.pending ? { valid: true } : no('There is nothing to take.');
      case 'challenge': return s.pending?.kind === 'plus4' && s.pending.solo ? { valid: true } : no('Only a single Plus four can be challenged.');
    }
  },

  applyAction(prev, playerId, action, _config, rngIn) {
    const rng = fixedRng(rngIn);
    const s: LastCardState = { ...prev, events: [], tick: prev.tick + 1, drawn: null };
    const go = (turn: string) => {
      const next = withCounts({ ...s, currentTurnPlayerId: turn });
      return { state: next, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: turn };
    };
    switch (action.type) {
      case 'next':
        return (() => {
          Object.assign(s, deal(s.playerOrder, rng), { dir: 1 as const, pending: null, round: s.round + 1, roundResult: null, starter: playerId });
          return go(playerId);
        })();
      case 'draw': {
        const [card] = draw(s, playerId, 1, rng);
        s.events.push({ kind: 'draw', by: playerId, n: card ? 1 : 0, card });
        if (card && canPlay({ ...s, drawn: null }, card)) {
          s.drawn = card.id;
          return go(playerId);
        }
        return go(seatAfter(s, playerId));
      }
      case 'keep':
        s.events.push({ kind: 'keep', by: playerId });
        return go(seatAfter(s, playerId));
      case 'accept': {
        const { n } = s.pending!;
        draw(s, playerId, n, rng);
        s.events.push({ kind: 'draw', by: playerId, n });
        s.pending = null;
        return go(seatAfter(s, playerId));
      }
      case 'challenge': {
        const p = s.pending!;
        s.pending = null;
        if (p.bluff) {
          draw(s, p.by, 4, rng);
          s.events.push({ kind: 'caught', by: playerId, to: p.by, n: 4 });
          // The challenger keeps the turn
          return go(playerId);
        }
        draw(s, playerId, 6, rng);
        s.events.push({ kind: 'cleared', by: playerId, to: p.by, n: 6 });
        return go(seatAfter(s, playerId));
      }
      case 'play': {
        const hand = s.hands[playerId]!;
        const card = hand.find((c) => c.id === action.card)!;
        const rest = hand.filter((c) => c.id !== card.id);
        const bluff = card.kind === 'plus4' && !prev.pending && rest.some((c) => c.suit === s.suit);
        s.hands = { ...s.hands, [playerId]: rest };
        s.pile = [...s.pile, card];
        s.suit = card.suit ?? action.suit!;
        s.events.push({ kind: 'play', by: playerId, card, suit: s.suit, called: rest.length === 1 && Boolean(action.call) });
        if (rest.length === 1 && s.config.callRule && !action.call) {
          draw(s, playerId, 2, rng);
          s.events.push({ kind: 'forgot', by: playerId, n: 2 });
        }

        if (rest.length === 0) {
          // A plus card played last still hits the next player, and counts
          if (card.kind === 'plus2' || card.kind === 'plus4') {
            const n = (s.pending?.n ?? 0) + (card.kind === 'plus2' ? 2 : 4);
            const hit = seatAfter(s, playerId);
            draw(s, hit, n, rng);
            s.events.push({ kind: 'draw', by: hit, n });
          }
          s.pending = null;
          const points = s.playerOrder.reduce((sum, p) => sum + s.hands[p]!.reduce((a, c) => a + cardPoints(c), 0), 0);
          s.scores = { ...s.scores, [playerId]: s.scores[playerId]! + points };
          s.events.push({ kind: 'out', by: playerId, n: points });
          if (s.config.target > 0 && s.scores[playerId]! < s.config.target) {
            s.roundResult = { winnerId: playerId, points };
            return go(seatAfter({ ...s, dir: 1 }, s.starter));
          }
          const done = withCounts({ ...s, winnerPlayerId: playerId });
          return { state: done, winnerPlayerIds: [playerId], isDraw: false, completed: true, currentTurnPlayerId: null };
        }

        const two = s.playerOrder.length === 2;
        const next = () => seatAfter(s, playerId);
        switch (card.kind) {
          case 'skip':
            s.events.push({ kind: 'skip', by: playerId, to: next() });
            return go(seatAfter(s, playerId, 2));
          case 'turn':
            s.dir = s.dir === 1 ? -1 : 1;
            s.events.push({ kind: 'turn', by: playerId });
            return go(two ? playerId : next());
          case 'plus2':
          case 'plus4':
            s.pending = { n: (s.pending?.n ?? 0) + (card.kind === 'plus2' ? 2 : 4), kind: card.kind, by: playerId, bluff, solo: !prev.pending };
            // Nothing to decide: the cards are simply drawn
            if (card.kind === 'plus2' && !(s.config.stacking && s.hands[next()]!.some((c) => canPlay(s, c)))) {
              const hit = next();
              draw(s, hit, s.pending.n, rng);
              s.events.push({ kind: 'draw', by: hit, n: s.pending.n });
              s.pending = null;
              return go(seatAfter(s, playerId, 2));
            }
            return go(next());
          case '7':
            if (s.config.sevenZero && action.swapWith) {
              s.hands = { ...s.hands, [playerId]: s.hands[action.swapWith]!, [action.swapWith]: s.hands[playerId]! };
              s.events.push({ kind: 'swap', by: playerId, to: action.swapWith });
            }
            return go(next());
          case '0':
            if (s.config.sevenZero) {
              s.hands = Object.fromEntries(s.playerOrder.map((p) => [seatAfter(s, p), s.hands[p]!]));
              s.events.push({ kind: 'pass-hands', by: playerId });
            }
            return go(next());
          default:
            return go(next());
        }
      }
    }
  },

  /** Nobody sees another hand, the pile to draw from, or whether a Plus four was a bluff */
  sanitizeStateForPlayer(s, playerId) {
    return {
      ...s,
      hands: Object.fromEntries(s.playerOrder.map((p) => [p, p === playerId || s.winnerPlayerId || s.roundResult ? s.hands[p] : []])),
      drawPile: [],
      pile: s.pile.slice(-6),
      drawn: s.currentTurnPlayerId === playerId ? s.drawn : null,
      pending: s.pending && { ...s.pending, bluff: false },
      events: s.events.map((e) => (e.kind === 'draw' && e.by !== playerId ? { ...e, card: undefined } : e)),
    };
  },

  getBotAction(s, botId, difficulty, _config, rng) {
    if (s.winnerPlayerId || s.currentTurnPlayerId !== botId) return null;
    if (s.roundResult) return { type: 'next' };
    const hand = s.hands[botId]!;
    const sharp = difficulty === 'hard' || difficulty === 'difficult';
    const playable = hand.filter((c) => canPlay(s, c));
    const suitOf = (without: number) => {
      const left = hand.filter((c) => c.id !== without && c.suit);
      const best = [...SUITS].sort((a, b) => left.filter((c) => c.suit === b).length - left.filter((c) => c.suit === a).length)[0]!;
      return difficulty === 'easy' ? SUITS[rng.int(0, 4)]! : best;
    };
    const play = (c: Card): LastCardAction => {
      const others = s.playerOrder.filter((p) => p !== botId).sort((a, b) => s.counts[a]! - s.counts[b]!);
      return {
        type: 'play', card: c.id, ...(isWild(c) ? { suit: suitOf(c.id) } : {}),
        ...(s.config.sevenZero && c.kind === '7' ? { swapWith: others[0]! } : {}),
        call: difficulty !== 'easy' || rng.int(0, 100) < 70,
      };
    };
    const danger = Math.min(...s.playerOrder.filter((p) => p !== botId).map((p) => s.counts[p]!)) <= 2;
    const nextCount = s.counts[seatAfter(s, botId)]!;

    if (s.pending) {
      if (playable.length > 0) return play(playable[0]!);
      // A long hand nearly always held the suit
      const doubt = s.pending.kind === 'plus4' && s.pending.solo ? (sharp ? Math.min(0.6, s.counts[s.pending.by]! * 0.07) : 0.08) : 0;
      return rng.int(0, 1000) / 1000 < doubt ? { type: 'challenge' } : { type: 'accept' };
    }
    if (playable.length === 0) return s.drawn !== null ? { type: 'keep' } : { type: 'draw' };
    if (difficulty === 'easy') return play(playable[rng.int(0, playable.length)]!);
    const worth = (c: Card): number => {
      let v = 0;
      const same = hand.filter((o) => o.suit === c.suit && o.id !== c.id).length;
      if (isWild(c)) v -= danger ? 0 : 40; // Kept for when nothing else fits
      else v += same * 4;
      if (['skip', 'plus2', 'turn'].includes(c.kind)) v += nextCount <= 2 ? 45 : s.playerOrder.length === 2 ? 16 : sharp ? 6 : 10;
      if (c.kind === 'plus4') v += nextCount <= 2 ? 60 : hand.some((o) => o.suit === s.suit) ? -30 : 0;
      if (sharp && danger) v += cardPoints(c);
      if (s.config.sevenZero && c.kind === '7') v += (hand.length - 1 - Math.min(...s.playerOrder.filter((p) => p !== botId).map((p) => s.counts[p]!))) * 12;
      if (s.config.sevenZero && c.kind === '0') v += (hand.length - 1 - s.counts[seatAfter(s, botId, -1)]!) * 10;
      return v + rng.int(0, difficulty === 'medium' ? 14 : 3);
    };
    return play([...playable].map((c) => ({ c, v: worth(c) })).sort((a, b) => b.v - a.v)[0]!.c);
  },
};
