import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bot, Megaphone, RotateCcw, RotateCw } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { canPlay, isWild, SUITS, type Card, type LastCardAction, type LastCardEvent, type LastCardState, type Suit } from '@vinodam/game-last-card';
import { Button, cn } from '@vinodam/ui';
import { fly } from './fly';
import { CardBack, cardName, PlayingCard, SUIT_LOOK, SuitMark } from './lastcard/PlayingCard';

export interface LastCardGameViewProps {
  state: LastCardState;
  playerName: (id: string) => string;
  /** Whose hand is shown. On a shared phone that is whoever's turn it is. */
  myPlayerId: string;
  canAct: boolean;
  hint?: LastCardAction | null;
  tools?: React.ReactNode;
  bare?: boolean;
  onAction: (action: LastCardAction) => void;
}

const SORT: Record<string, number> = Object.fromEntries(SUITS.map((s, i) => [s, i]));
const rank = (c: Card) => (c.suit ? SORT[c.suit]! * 100 : 900) + (/^\d$/.test(c.kind) ? Number(c.kind) : { skip: 20, turn: 21, plus2: 22, wild: 30, plus4: 31 }[c.kind as 'skip']);

export const LastCardGameView: React.FC<LastCardGameViewProps> = ({ state, playerName, myPlayerId, canAct, hint, tools, bare = false, onAction }) => {
  const [asking, setAsking] = useState<{ card: Card; need: 'suit' | 'swap'; suit?: Suit } | null>(null);
  const [called, setCalled] = useState(false);
  const [bubbles, setBubbles] = useState<Array<{ id: string; text: string; tone: string; key: string }>>([]);
  const me = state.playerOrder.includes(myPlayerId) ? myPlayerId : state.playerOrder[0]!;
  const watching = me !== myPlayerId;
  const hand = useMemo(() => [...(state.hands[me] ?? [])].sort((a, b) => rank(a) - rank(b)), [state.hands, me]);
  const over = Boolean(state.winnerPlayerId);
  const mayPlay = canAct && !over && !state.roundResult;
  const playable = useMemo(() => new Set(mayPlay ? hand.filter((c) => canPlay(state, c)).map((c) => c.id) : []), [mayPlay, hand, state]);
  const top = state.pile[state.pile.length - 1]!;
  const you = (id: string) => playerName(id) === 'You';

  // Rivals sit round the table in turn order, starting on your left
  const at = state.playerOrder.indexOf(me);
  const rivals = state.playerOrder.map((_, i) => state.playerOrder[(at + i) % state.playerOrder.length]!).slice(1);

  const heard = useRef(state.tick);
  useEffect(() => {
    setAsking(null);
    setCalled(false);
    if (state.tick === heard.current) return undefined;
    const fresh = state.tick > heard.current;
    heard.current = state.tick;
    if (!fresh) return undefined;
    const said: typeof bubbles = [];
    const say = (e: LastCardEvent, id: string, text: string, tone: string) => said.push({ id, text, tone, key: `${state.tick}-${said.length}` });
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let wait = 0;
    for (const e of state.events) {
      if (e.kind === 'play') {
        audioManager.playSfx('play-card');
        if (e.card && isWild(e.card)) timers.push(setTimeout(() => audioManager.playSfx('wild-card'), 160));
        if (e.called) { say(e, e.by, 'Last card!', '#FFD23F'); timers.push(setTimeout(() => audioManager.playSfx('last-call'), 260)); }
      }
      if (e.kind === 'draw') {
        for (let i = 0; i < Math.min(4, e.n ?? 0); i++) timers.push(setTimeout(() => audioManager.playSfx('draw-card', 1 + i * 0.05), 120 + wait + i * 110));
        wait += 200;
        if ((e.n ?? 0) > 1) { say(e, e.by, `+${e.n}`, '#FF7A8A'); timers.push(setTimeout(() => audioManager.playSfx('cards-hit'), 100)); }
      }
      if (e.kind === 'skip') say(e, e.to!, 'Skipped', '#C9C2E8');
      if (e.kind === 'forgot') say(e, e.by, 'Forgot to call! +2', '#FF7A8A');
      if (e.kind === 'caught') say(e, e.to!, 'Bluff! +4', '#FF7A8A');
      if (e.kind === 'cleared') say(e, e.by, 'No bluff. +6', '#FF7A8A');
      if (e.kind === 'swap') say(e, e.by, `Swaps with ${playerName(e.to!)}`, '#8FD9FF');
      if (e.kind === 'pass-hands') say(e, e.by, 'Every hand moves on', '#8FD9FF');
      if (e.kind === 'reshuffle') audioManager.playSfx('shuffle');
    }
    setBubbles(said);
    const off = setTimeout(() => setBubbles([]), 2100);
    return () => { clearTimeout(off); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tick]);

  // Cards really travel: from a hand to the pile, and from the deck to whoever draws
  const table = useRef<HTMLDivElement>(null);
  const tapped = useRef<{ id: number; rect: DOMRect } | null>(null);
  const was = useRef({ me, tick: state.tick, round: state.round, ids: new Set(hand.map((c) => c.id)), counts: state.counts });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { me, tick: state.tick, round: state.round, ids: new Set(hand.map((c) => c.id)), counts: state.counts };
    const box = table.current;
    if (!box || state.tick !== before.tick + 1) return;
    const find = (q: string) => box.querySelector<HTMLElement>(q);
    const dealt = state.round !== before.round;
    const deck = find('.vt-lc-deck')!.getBoundingClientRect();
    const seat = (id: string) => find(`[data-seat="${CSS.escape(id)}"] .vt-lc-mini:last-child`)?.getBoundingClientRect();
    const play = state.events.find((e) => e.kind === 'play');
    const pile = find('.vt-lc-lay:last-child');
    if (play && pile && !dealt) {
      const mine = play.by === before.me;
      const hands = find('.vt-lc-hand')!.getBoundingClientRect();
      const from = mine ? (tapped.current?.id === top.id ? tapped.current.rect : new DOMRect(hands.left + hands.width / 2 - 30, hands.top, 60, 90)) : seat(play.by);
      if (from) fly(box, pile, from, pile.getBoundingClientRect(), { ms: mine ? 330 : 420, spin: mine ? -8 : 40, lift: 1.16, hide: pile });
    }
    tapped.current = null;
    const back = find('.vt-lc-deck .vt-card-face')!;
    const swapped = state.events.some((e) => e.kind === 'swap' || e.kind === 'pass-hands');
    if (before.me === me && !swapped) {
      box.querySelectorAll<HTMLElement>('.vt-lc-hand > [data-card]').forEach((el) => {
        if (!dealt && before.ids.has(Number(el.dataset.card))) return;
        const face = el.querySelector<HTMLElement>('.vt-card-face')!;
        const i = Number(el.dataset.i);
        fly(box, face, deck, face.getBoundingClientRect(), { ms: 400, delay: dealt ? 60 * i : 90 * Math.min(i, 3), spin: -14, hide: el });
      });
    }
    for (const id of state.playerOrder) {
      if (id === me || swapped) continue;
      const n = dealt ? 4 : Math.min(6, (state.counts[id] ?? 0) - (before.counts[id] ?? 0) + (play?.by === id ? 1 : 0));
      const to = seat(id);
      for (let i = 0; to && i < n; i++) fly(box, back, deck, to, { ms: 400, delay: i * 90, spin: 30, lift: 1.3 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // The next round is dealt by whoever opens it
  const actRef = useRef(onAction);
  actRef.current = onAction;
  const deal = Boolean(state.roundResult) && canAct;
  useEffect(() => {
    if (!deal) return undefined;
    const t = setTimeout(() => { audioManager.playSfx('shuffle'); actRef.current({ type: 'next' }); }, 3200);
    return () => clearTimeout(t);
  }, [deal]);

  const send = (card: Card, suit?: Suit, swapWith?: string) => {
    setAsking(null);
    onAction({ type: 'play', card: card.id, suit, swapWith, call: called });
  };
  const tap = (card: Card) => {
    if (!mayPlay) return;
    audioManager.unlock();
    if (!playable.has(card.id)) { audioManager.playSfx('error'); return; }
    if (isWild(card)) setAsking({ card, need: 'suit' });
    else if (state.config.sevenZero && card.kind === '7' && hand.length > 1) setAsking({ card, need: 'swap' });
    else send(card);
  };

  // With a long hand, bring the first card that fits into view
  const handRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = handRef.current;
    const first = el?.querySelector<HTMLElement>('.vt-lc-can');
    if (el && first && el.scrollWidth > el.clientWidth) el.scrollTo({ left: first.offsetLeft - el.clientWidth / 3, behavior: 'smooth' });
  }, [playable]);

  const needCall = state.config.callRule && hand.length === 2 && mayPlay && !state.pending;
  const suit = SUIT_LOOK[state.suit];
  const turnName = playerName(state.currentTurnPlayerId);
  const note = over ? ''
    : state.roundResult ? `${playerName(state.roundResult.winnerId)} ${you(state.roundResult.winnerId) ? 'take' : 'takes'} ${state.roundResult.points} points. Dealing again`
    : state.pending && mayPlay ? (state.pending.kind === 'plus4' && state.pending.solo ? `${playerName(state.pending.by)} played a Plus four. Take it, or call the bluff?` : playable.size > 0 ? `Answer it, or take ${state.pending.n}` : `You must take ${state.pending.n}`)
    : mayPlay ? (state.drawn !== null ? 'It fits. Play it, or keep it' : playable.size === 0 ? 'Nothing fits. Draw a card' : needCall && !called ? 'Two cards left. Call it before you play!' : 'Your turn')
    : bare ? '' : `${turnName} is playing`;

  const bubble = (id: string) => bubbles.filter((b) => b.id === id).map((b) => <span key={b.key} className="vt-lc-bubble" style={{ background: b.tone }}>{b.text}</span>);
  const fan = Math.max(0, hand.length - 1);

  return (
    <div ref={table} className="vt-lc" style={{ '--now': suit.color } as React.CSSProperties}>
      <ul className="vt-lc-rivals">
        {rivals.map((id) => {
          const n = state.counts[id] ?? 0;
          return (
            <li key={id} data-seat={id} className={cn('vt-lc-seat', state.currentTurnPlayerId === id && !over && 'vt-lc-live')}>
              <span className="vt-lc-fan" aria-hidden="true">
                {Array.from({ length: Math.min(n, 7) }, (_, i) => <CardBack key={i} className="vt-lc-mini" />)}
              </span>
              <span className="flex max-w-full items-center gap-1 text-xs font-extrabold text-white">
                {id.startsWith('Bot') && <Bot className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
                <span className="truncate">{playerName(id)}</span>
                <b className="rounded-full bg-black/45 px-1.5 tabular-nums" aria-label={`${n} cards`}>{n}</b>
              </span>
              {state.config.target > 0 && <span className="text-[11px] font-bold tabular-nums text-white/75">{state.scores[id]} points</span>}
              {n === 1 && <span className="vt-lc-one">1</span>}
              {bubble(id)}
            </li>
          );
        })}
      </ul>

      <div className="vt-lc-table">
        <span className={cn('vt-lc-dir', state.dir === -1 && 'vt-lc-dir-back')} aria-label={state.dir === 1 ? 'Play goes to the left' : 'Play goes to the right'}>
          {state.dir === 1 ? <RotateCw /> : <RotateCcw />}
        </span>
        <button
          type="button"
          className={cn('vt-lc-deck', mayPlay && !state.pending && state.drawn === null && 'vt-lc-deck-on', mayPlay && playable.size === 0 && !state.pending && state.drawn === null && 'vt-lc-deck-pull')}
          disabled={!mayPlay || Boolean(state.pending) || state.drawn !== null}
          onClick={() => { audioManager.unlock(); onAction({ type: 'draw' }); }}
          aria-label={`Draw a card, ${state.drawCount} left`}
        >
          <CardBack /><CardBack /><CardBack />
          <span className="vt-lc-deck-n">{state.drawCount}</span>
        </button>
        <div className="vt-lc-pile" aria-label={`On top: ${cardName(top)}${isWild(top) ? `, ${suit.name} chosen` : ''}`} role="img">
          {state.pile.slice(-4).map((c, i, list) => {
            const isTop = i === list.length - 1;
            return (
              <span key={c.id} className={'vt-lc-lay'} style={{ '--turn': `${((c.id * 37) % 23) - 11}deg` } as React.CSSProperties}>
                <PlayingCard card={c} suit={isTop ? state.suit : undefined} />
              </span>
            );
          })}
        </div>
        <span className="vt-lc-suit" key={state.suit}><SuitMark suit={state.suit} className="h-5 w-5" /> {suit.name}</span>
      </div>

      <p className="vt-duel-note" aria-live="polite">{note}</p>

      <div className={cn('vt-lc-me', state.currentTurnPlayerId === me && !over && 'vt-lc-live')}>
        <div className="vt-lc-actions">
          {mayPlay && state.pending && (
            <>
              <Button size="sm" onClick={() => onAction({ type: 'accept' })}>Take {state.pending.n}</Button>
              {state.pending.kind === 'plus4' && state.pending.solo && <Button size="sm" variant="secondary" onClick={() => onAction({ type: 'challenge' })}>Call the bluff</Button>}
            </>
          )}
          {mayPlay && state.drawn !== null && <Button size="sm" variant="secondary" onClick={() => onAction({ type: 'keep' })}>Keep it</Button>}
          {needCall && (
            <button type="button" aria-pressed={called} onClick={() => { setCalled(!called); if (!called) audioManager.playSfx('last-call'); }} className={cn('vt-lc-call', called && 'vt-lc-call-on')}>
              <Megaphone className="h-5 w-5" /> {called ? 'Called!' : 'Last card!'}
            </button>
          )}
          {tools}
        </div>
        <div ref={handRef} className="vt-lc-hand" style={{ '--n': fan } as React.CSSProperties} role="group" aria-label={watching ? `${playerName(me)}'s hand` : 'Your hand'}>
          {hand.map((c, i) => {
            const can = playable.has(c.id);
            const mid = i - fan / 2;
            return (
              <button
                key={c.id}
                type="button"
                data-card={c.id}
                data-i={i}
                onClick={(e) => { tapped.current = { id: c.id, rect: e.currentTarget.querySelector('.vt-card-face')!.getBoundingClientRect() }; tap(c); }}
                aria-label={`${cardName(c)}${can ? ', fits' : ''}`}
                aria-disabled={!can}
                className={cn('vt-lc-card', can && 'vt-lc-can', hint?.type === 'play' && hint.card === c.id && 'vt-lc-hint')}
                style={{ '--i': i, '--tilt': `${mid * Math.min(4, 26 / Math.max(1, fan))}deg`, '--dip': `${Math.abs(mid) ** 1.7 * Math.min(2.2, 14 / Math.max(1, fan))}px` } as React.CSSProperties}
              >
                <PlayingCard card={c} dim={mayPlay && !can} />
              </button>
            );
          })}
        </div>
        {bubble(me)}
        <p className="flex items-center justify-center gap-2 text-xs font-extrabold text-white">
          {playerName(me)} <b className="rounded-full bg-black/45 px-1.5 tabular-nums">{hand.length}</b>
          {state.config.target > 0 && <span className="tabular-nums text-white/75">{state.scores[me]} of {state.config.target} points</span>}
        </p>
      </div>

      {asking && (
        <div className="vt-lc-ask" role="dialog" aria-modal="true" aria-label={asking.need === 'suit' ? 'Choose a suit' : 'Choose who to swap with'} onClick={(e) => e.target === e.currentTarget && setAsking(null)}>
          <div className="vt-lc-askbox">
            <p className="vt-heading text-xl font-extrabold">{asking.need === 'suit' ? 'Which suit?' : 'Swap hands with'}</p>
            {asking.need === 'suit' ? (
              <div className="grid grid-cols-2 gap-2">
                {SUITS.map((s) => (
                  <button key={s} type="button" autoFocus={s === 'flame'} onClick={() => send(asking.card, s)} className="vt-lc-suitbtn" style={{ background: SUIT_LOOK[s].color }}>
                    <SuitMark suit={s} className="h-8 w-8" /> {SUIT_LOOK[s].name}
                    <span className="text-xs font-bold opacity-90">{hand.filter((c) => c.suit === s).length} in hand</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid gap-2">
                {rivals.map((id) => <Button key={id} variant="secondary" onClick={() => send(asking.card, undefined, id)}>{playerName(id)}, {state.counts[id]} cards</Button>)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
