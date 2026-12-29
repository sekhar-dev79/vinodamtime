import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Lock, Sparkles, Users } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import type { GameId, RoomMode } from '@vinodam/shared-types';
import { Button, Card, cn, Input, Select } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';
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
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGame);
  const [mode, setMode] = useState<RoomMode>('party');
  const [maxPlayers, setMaxPlayers] = useState(20);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-6 sm:py-10">
        <GuestOnboardingCard
          title="Pick a nickname to host"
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
      // No coins asked during room creation — ticket value & counts are agreed inside the lobby!
      const room = await apiClient.createRoom({
        name: name.trim(),
        mode,
        selectedGameId,
        maxPlayers,
        password: password.trim() || undefined,
      });
      setRoom(room);
      const sock = connectSocket();
      sock.emit('room:join', { roomCode: room.roomCode }, () => {});
      pushToast(`Room ${room.roomCode} ready! Invite your group.`, 'success');
      navigate(`/rooms/${room.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-5 sm:py-8 space-y-5">
      <div>
        <h1 className="vt-heading text-2xl sm:text-3xl font-extrabold">Create Room</h1>
        <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
          Quick setup for <strong>{session.nickname}</strong>. Once everyone joins, set ticket cost &amp; count together in the lobby.
        </p>
      </div>

      <Card className="p-4 sm:p-6">
        <form onSubmit={handleCreate} className="space-y-5">
          <Input
            label="Room Name"
            placeholder="e.g. Sunday Tambola, Festival Night"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />

          {/* Tactile Categorized Game Selector Cards (Mobile-friendly!) */}
          <div className="space-y-3">
            <span className="block text-sm font-bold text-[var(--vt-fg)]">Select Game</span>
            {([
              { label: 'Party & Traditional', items: onlineGames.filter((g) => g.category === 'traditional' || g.category === 'party') },
              { label: 'Mind & Strategy', items: onlineGames.filter((g) => g.category === 'strategy') },
              { label: 'Brain & Word Races', items: onlineGames.filter((g) => g.category === 'brain' || g.category === 'quick') },
            ]).filter((sec) => sec.items.length > 0).map((sec) => (
              <div key={sec.label} className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--vt-fg-muted)]">{sec.label}</span>
                <div className="grid grid-cols-3 gap-2">
                  {sec.items.map((g) => {
                    const active = selectedGameId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedGameId(g.id)}
                        className={cn(
                          'relative flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 text-center transition-all',
                          active
                            ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/10 shadow-sm'
                            : 'border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-[var(--vt-border-strong)]',
                        )}
                      >
                        <GameArtwork gameId={g.id} className="h-12 w-full rounded-lg" />
                        <span className="text-[11px] sm:text-xs font-extrabold leading-tight">{g.name}</span>
                        {active && (
                          <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Room Mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as RoomMode)}
            >
              <option value="party">Party Room</option>
              <option value="private">Private Room</option>
              <option value="single_game">Single Game</option>
            </Select>
            <Input
              label="Max Players"
              type="number"
              min={2}
              max={100}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Math.max(2, Math.min(100, Number(e.target.value) || 2)))}
            />
          </div>

          <Input
            label="Optional Room Password"
            type="password"
            placeholder="Leave blank for code-only join"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={40}
            hint="No password needed if sharing the code privately."
          />

          <div className="flex items-center gap-2 rounded-xl bg-[var(--vt-surface-muted)] px-3 py-2 text-xs text-[var(--vt-fg-muted)]">
            <Users className="h-4 w-4 text-[var(--vt-primary)] shrink-0" />
            <span>Ticket cost (e.g. 10) &amp; per-player tickets (1–5) are chosen after everyone joins!</span>
          </div>

          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-[#DC2626]">
              <Lock className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            <Sparkles className="h-5 w-5" /> Create Room &amp; Open Lobby
          </Button>
        </form>
      </Card>
    </div>
  );
};
