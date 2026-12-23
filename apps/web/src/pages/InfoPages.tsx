import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Button, Card, Input, Select } from '@vinodam/ui';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

const DocShell: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8 space-y-5">
    <div>
      <h1 className="font-display text-3xl font-extrabold">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">{subtitle}</p>}
    </div>
    <Card className="p-6 space-y-4 text-sm leading-relaxed text-[var(--vt-fg-muted)]">{children}</Card>
  </div>
);

export const HowToPlayPage: React.FC = () => (
  <DocShell title="How to Play VinodamTime" subtitle="From opening the site to celebrating your first winner in seconds.">
    <h2 className="font-display text-lg font-bold text-[var(--vt-fg)]">1. Create or Join a Room</h2>
    <p>Pick a nickname and avatar (no registration or OTP required). Share the 6-character code, invite link, or QR code with family members across phones, tablets, laptops, or a TV display.</p>
    <h2 className="font-display text-lg font-bold text-[var(--vt-fg)]">2. Configure Jaldi Five (Tambola)</h2>
    <p>Choose tickets per player, optional free virtual room coins per ticket, enabled winning patterns (Early Five, Lines, Four Corners, Breakfast/Lunch/Dinner, Full House, or custom declarative patterns), calling mode (Manual or Auto), voice language (English/Telugu/Hindi), and tie policy.</p>
    <h2 className="font-display text-lg font-bold text-[var(--vt-fg)]">3. Fair Play & Claiming</h2>
    <p>Tickets are locked and the CSPRNG 1–90 draw sequence is committed via SHA-256 before draw #1. Tap called numbers to mark them (or enable Auto-Mark). When a pattern completes, press Claim — the server validates every claim authoritatively.</p>
  </DocShell>
);

export const HelpCenterPage: React.FC = () => (
  <DocShell title="Help Center" subtitle="Quick answers and troubleshooting tips.">
    <p><strong className="text-[var(--vt-fg)]">Audio not speaking?</strong> Tap any button on screen (like Next Number or Repeat) once to unlock browser audio autoplay permissions. Voice availability depends on OS TTS voices installed for Telugu/Hindi/English.</p>
    <p><strong className="text-[var(--vt-fg)]">Player briefly lost connection?</strong> Reopening the room URL or returning online automatically reconnects and restores tickets, called numbers, and coin balance without removing the player.</p>
    <p><strong className="text-[var(--vt-fg)]">Still stuck?</strong> Send us feedback through the <Link to="/contact" className="text-[var(--vt-primary)] underline">Contact & Feedback</Link> page.</p>
  </DocShell>
);

export const FaqPage: React.FC = () => (
  <DocShell title="Frequently Asked Questions">
    {[
      ['Is VinodamTime gambling or real money?', 'No. All room coins are free, fictional entertainment points with zero monetary value. There are no deposits, withdrawals, cash prizes, or betting features.'],
      ['Do players need to create an account?', 'No! Guest-first gameplay lets anyone join with just a nickname and avatar.'],
      ['Can the host pick which number comes next?', 'Never. The host only controls when to reveal the next random number from the pre-committed CSPRNG Fisher–Yates sequence.'],
      ['Do all games work offline?', 'Only supported Solo & Same-Device games work offline (clearly badged Offline). Live multiplayer rooms require an internet connection.'],
    ].map(([q, a]) => (
      <div key={q} className="border-b border-[var(--vt-border)] pb-3 last:border-b-0">
        <h2 className="font-bold text-[var(--vt-fg)]">{q}</h2>
        <p className="mt-1">{a}</p>
      </div>
    ))}
  </DocShell>
);

export const FairPlayPolicyPage: React.FC = () => (
  <DocShell title="Fair Play Policy" subtitle="Real randomness. Real competition. Real fun.">
    <div className="flex items-center gap-2 text-[var(--vt-accent)] font-bold">
      <ShieldCheck className="h-5 w-5" /> Zero Outcome Manipulation
    </div>
    <p>Online game outcomes never favor hosts, administrators, registered users, balances, or past wins/losses. Randomness uses Node.js <code>crypto.randomInt</code> rejection-free CSPRNG and Fisher–Yates shuffling.</p>
    <p>Every Jaldi Five game publishes SHA-256 commitments to rules, tickets, and the draw sequence before the first draw, and reveals the sequence and nonce after completion for browser-side verification on <Link to="/fairness" className="text-[var(--vt-primary)] underline">/fairness</Link>.</p>
    <p><strong className="text-[var(--vt-fg)]">Transparency Note:</strong> Single-party commit-reveal proves tamper-evidence after commitment, not operator-independent initial seed selection. Multi-party commit-reveal is planned for future releases.</p>
  </DocShell>
);

export const PrivacyPolicyPage: React.FC = () => (
  <DocShell title="Privacy Policy (Draft — Pending Legal Review)" subtitle="Clear, minimal data collection designed for families.">
    <p><strong>Notice:</strong> This draft describes currently implemented platform behavior and requires formal legal review before public launch (including child privacy compliance review).</p>
    <p>Guest sessions store only a chosen display nickname, preset avatar ID, preferences, and a SHA-256 hashed session token with automatic expiration. We do not collect location data, contacts, phone numbers, or payment information. Local offline game history stays inside your browser&apos;s IndexedDB.</p>
  </DocShell>
);

export const TermsPage: React.FC = () => (
  <DocShell title="Terms of Use (Draft — Pending Legal Review)">
    <p><strong>Notice:</strong> This draft requires formal legal review before commercial/public operation.</p>
    <p>VinodamTime is strictly a free, non-monetary entertainment platform. Virtual room coins hold zero cash or exchange value and may not be used for wagering or commercial gambling.</p>
  </DocShell>
);

export const AboutPage: React.FC = () => (
  <DocShell title="About VinodamTime (వినోదం టైమ్)" subtitle="Together is more fun.">
    <p>VinodamTime brings families, friends, relatives, and communities together across generations — from kids to grandparents — for joyful, genuinely fair digital game nights during festivals, birthdays, and weekends.</p>
  </DocShell>
);

export const ContactPage: React.FC = () => {
  const pushToast = useAppStore((s) => s.pushToast);
  const [category, setCategory] = useState<'bug' | 'suggestion' | 'fairness' | 'accessibility' | 'other'>('suggestion');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [sentId, setSentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient.submitFeedback({ category, message, contactEmail: contactEmail || undefined });
      setSentId(res.reportId);
      setMessage('');
      pushToast('Thank you! Feedback received.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send feedback.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DocShell title="Contact & Feedback" subtitle="Report bugs, suggest games, or share accessibility ideas.">
      {sentId ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-emerald-800 dark:text-emerald-300 font-semibold">
          Thank you! Your report ID is <span className="font-mono">{sentId}</span>.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
            <option value="suggestion">Game Suggestion</option>
            <option value="bug">Bug Report</option>
            <option value="fairness">Fairness Question</option>
            <option value="accessibility">Accessibility</option>
            <option value="other">Other</option>
          </Select>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="fb-msg" className="text-sm font-semibold text-[var(--vt-fg)]">Message</label>
            <textarea
              id="fb-msg"
              required
              minLength={10}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] p-3 text-base text-[var(--vt-fg)]"
              placeholder="Tell us what happened or what you'd love to see..."
            />
          </div>
          <Input label="Email (optional)" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Only if you want a reply" />
          <Button type="submit" loading={loading}>Send Feedback</Button>
        </form>
      )}
    </DocShell>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('admin@vinodamtime.local');
  const [password, setPassword] = useState('');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [rooms, setRooms] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/v1/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as { ok: boolean; data?: { token: string }; error?: { message: string } };
    if (!json.ok || !json.data) {
      setError(json.error?.message ?? 'Login failed.');
      return;
    }
    setToken(json.data.token);
    const hdr = { Authorization: `Bearer ${json.data.token}` };
    const [ov, rm] = await Promise.all([
      fetch('/api/v1/admin/overview', { headers: hdr }).then((r) => r.json()),
      fetch('/api/v1/admin/rooms', { headers: hdr }).then((r) => r.json()),
    ]);
    if (ov.ok) setOverview(ov.data);
    if (rm.ok) setRooms(rm.data);
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 space-y-4">
        <h1 className="font-display text-2xl font-extrabold">Admin Portal</h1>
        <p className="text-xs text-[var(--vt-fg-muted)]">
          Administrators can monitor health, room counts, feedback, and ledger integrity — <strong>never</strong> manipulate active game outcomes, tickets, or RNG sequences.
        </p>
        <Card className="p-5">
          <form onSubmit={login} className="space-y-4">
            <Input label="Admin Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}
            <Button type="submit" className="w-full">Sign In</Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-extrabold">Admin Overview</h1>
        <Button variant="outline" size="sm" onClick={() => setToken(null)}>Sign Out</Button>
      </div>
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Active Rooms</span><p className="font-display text-2xl font-bold">{String(overview.activeRooms)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Guest Sessions</span><p className="font-display text-2xl font-bold">{String(overview.activeSessions)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Completed Games</span><p className="font-display text-2xl font-bold">{String(overview.completedGames)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Ledger Issues</span><p className="font-display text-2xl font-bold">{String(overview.ledgerIssues)}</p></Card>
        </div>
      )}
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold mb-2">Active Rooms ({rooms.length})</h2>
        {rooms.length === 0 ? <p className="text-sm text-[var(--vt-fg-muted)]">No active rooms.</p> : (
          <ul className="space-y-1.5 text-sm">
            {rooms.map((r) => (
              <li key={String(r.roomCode)} className="flex justify-between border-b border-[var(--vt-border)] py-1.5">
                <span><strong>{String(r.name)}</strong> ({String(r.roomCode)})</span>
                <span>{String(r.status)} · {String(r.playerCount)} players</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
    <h1 className="font-display text-5xl font-extrabold text-[var(--vt-primary)]">404</h1>
    <p className="text-base text-[var(--vt-fg-muted)]">That page doesn&apos;t exist — let&apos;s get you back to the fun.</p>
    <Link to="/"><Button>Return Home</Button></Link>
  </div>
);
