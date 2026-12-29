import React from 'react';
import { EMOJI_REACTIONS } from '@vinodam/config';
import { useAppStore } from '../state/useAppStore';

/** Emoji everyone in the room can throw, and the ones other people have just thrown */
export const ReactionBar: React.FC<{ roomCode: string }> = ({ roomCode }) => {
  const reactions = useAppStore((s) => s.reactions);
  const connectSocket = useAppStore((s) => s.connectSocket);
  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center gap-6">
        {reactions.map((r) => (
          <span key={`${r.playerId}-${r.timestamp}`} className="vt-reaction">
            <span className="text-5xl leading-none">{r.emoji}</span>
            <span className="rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white">{r.nickname}</span>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {EMOJI_REACTIONS.slice(0, 6).map((r) => (
          <button
            key={r.id}
            type="button"
            aria-label={`Send ${r.label}`}
            onClick={() => connectSocket().emit('room:reaction', { roomCode, emojiId: r.id }, () => {})}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/30 text-xl transition-transform hover:bg-black/50 active:scale-90"
          >
            {r.emoji}
          </button>
        ))}
      </div>
    </>
  );
};
