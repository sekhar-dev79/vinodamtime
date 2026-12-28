import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError } from '@vinodam/api-client';
import { AvatarPicker, Button, Card, Input } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

export const GuestOnboardingCard: React.FC<{
  title?: string;
  submitLabel?: string;
  onComplete: () => void | Promise<void>;
}> = ({ title = 'Quick Guest Profile', submitLabel = 'Continue', onComplete }) => {
  const ensureGuestSession = useAppStore((s) => s.ensureGuestSession);
  const [nickname, setNickname] = useState('');
  const [avatarId, setAvatarId] = useState('sakura-idol');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBackendOffline(false);
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setError('Please pick a nickname with at least 2 characters.');
      return;
    }
    setLoading(true);
    try {
      await ensureGuestSession(trimmed, avatarId);
      await onComplete();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'BACKEND_UNAVAILABLE') {
        setBackendOffline(true);
      }
      setError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 max-w-lg mx-auto">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
        No email, phone, or password required. Pick a nickname and anime character to play right away.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <Input
          label="Nickname"
          placeholder="e.g. Chitti, Ravi, Amma"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={24}
          autoFocus
        />
        <div>
          <span className="mb-2 block text-sm font-semibold">Choose Character</span>
          <AvatarPicker value={avatarId} onChange={setAvatarId} />
        </div>
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-sm font-semibold text-[#DC2626] space-y-2.5"
          >
            <p>{error}</p>
            {backendOffline && (
              <div className="flex flex-wrap gap-2 pt-1">
                <Link to="/solo/jaldi-five">
                  <Button type="button" size="sm" variant="accent">
                    Play Jaldi Five Solo Now
                  </Button>
                </Link>
                <Link to="/solo">
                  <Button type="button" size="sm" variant="outline">
                    All Solo / Offline Games
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
        <Button type="submit" size="lg" loading={loading}>
          {submitLabel}
        </Button>
      </form>
    </Card>
  );
};
