import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Input } from '@vinodam/ui';
import { GuestOnboardingCard } from '../components/GuestOnboardingCard';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

export const JoinRoomPage: React.FC = () => {
  const { roomCode: urlCode } = useParams();
  const navigate = useNavigate();
  const session = useAppStore((s) => s.session);
  const setRoom = useAppStore((s) => s.setRoom);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const pushToast = useAppStore((s) => s.pushToast);

  const [code, setCode] = useState((urlCode ?? '').toUpperCase());
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <GuestOnboardingCard
          title={code ? `Join room ${code}` : 'Pick a nickname to join'}
          submitLabel="Continue to Join"
          onComplete={() => {}}
        />
      </div>
    );
  }

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setError('Enter the 6-character room code shared by the host.');
      return;
    }
    setLoading(true);
    try {
      const preview = await apiClient.getRoom(cleaned);
      if ('isMember' in preview && preview.hasPassword && !password) {
        setNeedsPassword(true);
        setLoading(false);
        return;
      }
      const room = await apiClient.joinRoom(cleaned, password || undefined);
      setRoom(room);
      const sock = connectSocket();
      sock.emit('room:join', { roomCode: room.roomCode, password: password || undefined }, () => {});
      pushToast(`Joined ${room.name}!`, 'success');
      navigate(`/rooms/${room.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold">Join Room</h1>
      <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
        Joining as <strong>{session.nickname}</strong>. Enter the 6-character code from your host.
      </p>

      <Card className="mt-5 p-6">
        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            label="Room Code"
            placeholder="e.g. AB3K9P"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6))}
            className="text-center font-mono text-2xl tracking-[0.25em] font-extrabold uppercase"
            maxLength={6}
            required
          />
          {needsPassword && (
            <Input
              label="Room Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter room password"
              autoFocus
            />
          )}
          {error && <p role="alert" className="text-sm font-semibold text-[#DC2626]">{error}</p>}
          <Button type="submit" size="lg" variant="accent" className="w-full" loading={loading}>
            Join Room
          </Button>
        </form>
      </Card>
    </div>
  );
};
