import React from 'react';
import { Heart } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { GameId } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { useFavorites } from '../state/useFavorites';
import { gameName } from './PlayerBits';

/** Keeps a game among the favourites, or lets it go again */
export const HeartButton: React.FC<{ gameId: GameId; className?: string; label?: boolean }> = ({ gameId, className, label = false }) => {
  const on = useFavorites((s) => s.list.includes(gameId));
  const toggle = useFavorites((s) => s.toggle);
  return (
    <button
      type="button"
      className={cn('vt-heart', label && 'vt-heart-wide', className)}
      aria-pressed={on}
      aria-label={on ? `Take ${gameName(gameId)} out of your favourites` : `Add ${gameName(gameId)} to your favourites`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        audioManager.unlock();
        audioManager.playSfx(toggle(gameId) ? 'coin' : 'tap');
      }}
    >
      <Heart key={String(on)} className="h-[1.35rem] w-[1.35rem]" strokeWidth={2.6} aria-hidden="true" />
      {label && <span>{on ? 'Favourite' : 'Add to favourites'}</span>}
    </button>
  );
};
