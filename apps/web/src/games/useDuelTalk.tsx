import React, { useState } from 'react';
import { Flag, Handshake } from 'lucide-react';
import { Button } from '@vinodam/ui';

type TalkAction = { type: 'resign' } | { type: 'offer-draw' } | { type: 'answer-draw'; accept: boolean };

/** Resigning and draw offers, for games where two people can agree to stop */
export function useDuelTalk({
  state,
  over,
  myPlayerId,
  moveNumber,
  playerName,
  offers,
  onAction,
}: {
  state: { playerOrder: string[]; drawOfferBy: string | null; lastOffer: Record<string, number> };
  over: boolean;
  /** Leave out when both players share the device */
  myPlayerId?: string;
  moveNumber: number;
  playerName: (id: string) => string;
  /** Show the draw button here. The solo screen has its own, because the bot answers at once. */
  offers: boolean;
  onAction: (action: TalkAction) => void;
}): { buttons: React.ReactNode; dialog: React.ReactNode } {
  const [askResign, setAskResign] = useState(false);
  const seated = myPlayerId === undefined || state.playerOrder.includes(myPlayerId);
  if (over || !seated) return { buttons: null, dialog: null };
  const mine = state.drawOfferBy === myPlayerId;
  const buttons = (
    <>
      {offers && myPlayerId !== undefined && (
        <Button size="sm" variant="secondary" disabled={state.drawOfferBy !== null || state.lastOffer[myPlayerId] === moveNumber} onClick={() => onAction({ type: 'offer-draw' })}>
          <Handshake className="h-4 w-4" /> {mine ? 'Draw offered' : 'Offer draw'}
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => setAskResign(true)}>
        <Flag className="h-4 w-4" /> Resign
      </Button>
    </>
  );
  const dialog = askResign ? (
    <div className="vt-duel-ask" role="dialog" aria-label="Resign">
      <p className="font-extrabold">Give up this game?</p>
      <div className="flex justify-center gap-2">
        <Button size="sm" variant="danger" onClick={() => { setAskResign(false); onAction({ type: 'resign' }); }}>Resign</Button>
        <Button size="sm" variant="secondary" onClick={() => setAskResign(false)}>Keep playing</Button>
      </div>
    </div>
  ) : state.drawOfferBy !== null && myPlayerId !== undefined && !mine ? (
    <div className="vt-duel-ask" role="dialog" aria-label="Draw offer">
      <p className="font-extrabold">{playerName(state.drawOfferBy)} offers a draw</p>
      <div className="flex justify-center gap-2">
        <Button size="sm" onClick={() => onAction({ type: 'answer-draw', accept: true })}>Accept draw</Button>
        <Button size="sm" variant="secondary" onClick={() => onAction({ type: 'answer-draw', accept: false })}>Play on</Button>
      </div>
    </div>
  ) : null;
  return { buttons, dialog };
}
