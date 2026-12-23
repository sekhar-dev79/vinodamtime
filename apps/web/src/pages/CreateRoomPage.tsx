import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GAME_CATALOG } from '@vinodam/config';
import type { GameId, RoomMode } from '@vinodam/shared-types';
import { Button, Card, Input, Select, Switch } from '@vinodam/ui';
import { GuestOnboardingCard } from '../components/GuestOnboardingCard';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

export const CreateRoomPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const session = useAppStore((s) => s.session);
  const setRoom = useAppStore((s) => s.setRoom);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const onlineGames = GAME_CATALOG.filter(
    (g) => g.status === 'available' && g.supportedModes.includes('online_private'),
  );
  const initialGame = onlineGames.find((g) => g.id === params.get('game'))?.id ?? 'jaldi-five';

  const [name, setName] = useState('Family Game Night');
  const [mode, setMode] = useState<RoomMode>('party');
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGame);
  const [maxPlayers, setMaxPlayers] = useState(20);
  const [password, setPassword] = useState('');
  const [coinsEnabled, setCoinsEnabled] = useState(true);
  const [startingCoins, setStartingCoins] = useState(100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <GuestOnboardingCard
          title="Pick a nickname to host your room"
          submitLabel="Continue to Create Room"
          onComplete={() => {}}
        />
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const room = await apiClient.createRoom({
        name: name.trim(),
        mode,
        selectedGameId,
        maxPlayers,
        password: password.trim() || undefined,
        coinConfig: {
          enabled: coinsEnabled,
          startingCoins: coinsEnabled ? startingCoins : 0,
          resetBetweenRounds: false,
          persistAcrossGames: true,
        },
      });
      setRoom(room);
      const sock = connectSocket();
      sock.emit('room:join', { roomCode: room.roomCode }, () => {});
      pushToast(`Room ${room.roomCode} created!`, 'success');
      navigate(`/rooms/${room.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
      <h1 className="font-display text-3xl font-extrabold">Create Private Room</h1>
      <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
        Hosting as <strong>{session.nickname}</strong>. Invite family with a 6-character code, link, or QR code.
      </p>

      <Card className="mt-5 p-5 sm:p-6">
        <form onSubmit={handleCreate} className="space-y-5">
          <Input
            label="Room Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Game"
              value={selectedGameId}
              onChange={(e) => setSelectedGameId(e.target.value as GameId)}
            >
              {onlineGames.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              label="Room Mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as RoomMode)}
            >
              <option value="party">Party Room (Switch games)</option>
              <option value="private">Private Room</option>
              <option value="single_game">Single Game</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Max Players"
              type="number"
              min={2}
              max={100}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
            />
            <Input
              label="Optional Room Password"
              type="password"
              placeholder="Leave blank for code-only access"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={40}
            />
          </div>

          <div className="rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-4 space-y-3">
            <Switch
              label="Enable Free Virtual Room Coins"
              description="Fictional entertainment points scoped to this room — zero cash value."
              checked={coinsEnabled}
              onChange={setCoinsEnabled}
            />
            {coinsEnabled && (
              <Input
                label="Starting Coins per Player"
                type="number"
                min={0}
                max={100000}
                value={startingCoins}
                onChange={(e) => setStartingCoins(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />
            )}
          </div>

          {error && <p role="alert" className="text-sm font-semibold text-[#DC2626]">{error}</p>}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Create Room & Open Lobby
          </Button>
        </form>
      </Card>
    </div>
  );
};
