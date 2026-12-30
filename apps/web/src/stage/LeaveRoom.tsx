import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { emitWithAck } from '@vinodam/multiplayer';
import type { GameId } from '@vinodam/shared-types';
import { useAppStore } from '../state/useAppStore';
import { HudButton } from './GameScreen';
import { LeaveCard, useBackGuard } from './LeaveGame';

/** The way out of a game in a room. The others play on, so it says what happens to your seat. */
export const LeaveRoom: React.FC<{ gameId: GameId; roomCode: string; live: boolean; note: string }> = ({ gameId, roomCode, live, note }) => {
  const [asking, setAsking] = useState(false);
  const navigate = useNavigate();
  const connect = useAppStore((s) => s.connectSocket);
  const setRoom = useAppStore((s) => s.setRoom);
  const lobby = () => navigate(`/rooms/${roomCode}`, { replace: true, state: { stay: true } });
  const ask = () => (live ? setAsking(true) : lobby());
  useBackGuard(live, ask);
  const leave = async () => {
    await emitWithAck((cb) => connect().emit('room:leave', { roomCode }, cb)).catch(() => {});
    navigate('/', { replace: true });
    setRoom(null);
  };
  return (
    <>
      <HudButton onClick={ask} aria-label="Leave the game" title="Leave the game" className="vt-hud-exit"><X className="h-6 w-6" strokeWidth={2.8} /></HudButton>
      {asking && (
        <div className="fixed inset-0 z-[65] bg-black/70">
          <LeaveCard gameId={gameId} note={note} onStay={() => setAsking(false)} choices={[{ label: 'To the lobby', onClick: lobby }, { label: 'Leave room', onClick: () => void leave(), strong: true }]} />
        </div>
      )}
    </>
  );
};
