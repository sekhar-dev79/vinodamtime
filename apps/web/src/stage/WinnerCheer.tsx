import React from 'react';
import { Handshake, Trophy } from 'lucide-react';
import { Avatar, cn } from '@vinodam/ui';

/** How long the finished board stays up with the winner's name over it */
export const CHEER_MS = 2200;

/** The winner is cheered on the board itself, before any result card covers it */
export const WinnerCheer: React.FC<{ kind: 'win' | 'loss' | 'draw' | 'done'; headline: string; /** The winner's character, when we know who it is */ avatarId?: string }> = ({ kind, headline, avatarId }) => {
  const bright = kind === 'win' || kind === 'done';
  return (
    <div className={cn('vt-cheer', bright && 'vt-cheer-bright')} role="status">
      {bright && <div className="vt-cheer-rays" aria-hidden="true" />}
      <div className="vt-cheer-banner">
        <span className={cn('vt-cheer-cup', avatarId && 'vt-cheer-face')} aria-hidden="true">
          {avatarId ? <><Avatar avatarId={avatarId} size="xl" className="!h-full !w-full" /><Trophy className="vt-cheer-pin" /></> : kind === 'draw' ? <Handshake className="h-9 w-9" /> : <Trophy className="h-9 w-9" />}
        </span>
        <span className="vt-heading vt-cheer-text">{headline}</span>
      </div>
    </div>
  );
};
