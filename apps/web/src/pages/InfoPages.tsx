import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GAME_CATALOG } from '@vinodam/config';
import { Button, Card, Input, Select } from '@vinodam/ui';
import { DeveloperCard } from '../components/DeveloperCredit';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';

const DocShell: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:py-8">
    <div>
      <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">{title}</h1>
      {subtitle && <p className="mt-1 font-semibold">{subtitle}</p>}
    </div>
    <Card className="space-y-4 p-5 leading-relaxed text-[var(--vt-fg)] sm:p-7">{children}</Card>
  </div>
);

const Part: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h2 className="text-lg font-extrabold">{title}</h2>
    <div className="mt-1 max-w-prose space-y-2 text-[var(--vt-fg-muted)]">{children}</div>
  </section>
);
const To: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className="font-bold text-[var(--vt-primary)] underline underline-offset-4">{children}</Link>
);

export const HowToPlayPage: React.FC = () => (
  <DocShell title="How to play" subtitle="You can be in a game in under a minute.">
    <Part title="On your own, or passing the phone">
      <p>Pick a <To to="/games">game</To> and press start. Play the bot at a level that suits you, or share one phone.</p>
    </Part>
    <Part title="With friends, each on their own phone">
      <p>One person <To to="/rooms/create">makes a room</To> and shares the link, the QR code or the 6 letter code. The others open it and choose a name. Nobody needs an account.</p>
      <p>If someone loses their connection, a bot plays for them until they are back.</p>
    </Part>
    <Part title="Tambola night">
      <p>The host chooses the prizes, the tickets and whether numbers are called by hand or by themselves. Tap called numbers on your ticket and press claim when a prize is complete. Room coins are only for fun.</p>
    </Part>
    <Part title="The rules of each game">
      <p className="flex flex-wrap gap-x-4 gap-y-2">
        {GAME_CATALOG.map((g) => <To key={g.id} to={`/games/${g.id}`}>{g.name}</To>)}
      </p>
    </Part>
  </DocShell>
);

export const HelpCenterPage: React.FC = () => (
  <DocShell title="Help">
    <Part title="There is no sound">
      <p>Browsers stay silent until you tap something, so tap once anywhere. Then check the volume in <To to="/settings">settings</To> and the silent switch on your phone. The voice that calls numbers comes from your phone, and not every phone has every language.</p>
    </Part>
    <Part title="I dropped out of a room">
      <p>Open the room link again. Your seat, tickets and marks are still there.</p>
    </Part>
    <Part title="I forgot my password">
      <p>Choose “I forgot my password” when you <To to="/login">sign in</To> and use the recovery code you were given when you made your player. We have no email address for you, so without that code we can&apos;t open the account.</p>
    </Part>
    <Part title="Something else">
      <p>Tell us on the <To to="/contact">contact page</To>.</p>
    </Part>
  </DocShell>
);

export const FaqPage: React.FC = () => (
  <DocShell title="Questions">
    {[
      ['Do I need an account?', 'No. Every game works without one. An account saves your level, wins and badges, brings them to your other devices and puts you in the ranks. It takes a username and a password, and no email.'],
      ['Is there real money in it?', 'No. There is nothing to pay in and nothing to win but bragging rights. Room coins are play coins.'],
      ['How do I earn XP?', 'Finish games. A win gives more than a loss, longer games give a little more, and badges add a bonus.'],
      ['Can I keep out of the ranks?', 'Yes. Edit your profile and switch off “Show me in the ranks”. Your profile page then closes to others too.'],
      ['Can the host choose the next number in Tambola?', 'No. The order is mixed and locked before the first number. The host only decides when to call.'],
      ['What works without internet?', 'Any game against the bot or on one shared phone, once you have opened it. Rooms, ranks and signing in need a connection. Games you finish offline are saved to your account when you are back.'],
    ].map(([q, a]) => <Part key={q} title={q!}><p>{a}</p></Part>)}
  </DocShell>
);

export const FairPlayPolicyPage: React.FC = () => (
  <DocShell title="Fair play" subtitle="Nobody gets better dice.">
    <Part title="Luck is the same for everyone">
      <p>Online, the server rolls the dice, shuffles the cards and mixes the numbers. It does not look at who is hosting, who has an account or who won last time.</p>
    </Part>
    <Part title="You can check Tambola yourself">
      <p>Before the first number is called, the server publishes a fingerprint of the full order. When the game is over it shows the order, and <To to="/fairness">this page</To> checks in your own browser that the two match.</p>
      <p>What this proves is that the order did not change after the game began. It can&apos;t prove how the server picked that order in the first place.</p>
    </Part>
    <Part title="What the ranks count">
      <p>Online results come from the server. Games against bots are reported by your own device, so the server only accepts games that could have been played one after another in the time that has passed. “Beat friends” counts online wins only.</p>
    </Part>
  </DocShell>
);

export const PrivacyPolicyPage: React.FC = () => (
  <DocShell title="Privacy" subtitle="A draft that describes what the site does today. It still needs a legal review.">
    <Part title="Playing without an account">
      <p>Your progress stays in your browser. When you play online we keep the name and character you chose, your settings and a scrambled form of the key that keeps you signed in, and they expire by themselves.</p>
    </Part>
    <Part title="With an account">
      <p>We keep your username, a scrambled form of your password and recovery code, the profile you set up, your settings, and the games you finish: which game, how it ended, how long it took and when. The list of single games is deleted after 400 days. Totals and badges stay.</p>
      <p>We don&apos;t ask for your email, phone number, location, contacts or payment details.</p>
    </Part>
    <Part title="Counting visits">
      <p>To know how many people come by, we count page views, visitors and games started, and show the totals to <To to="/stats">everyone</To>. Your address and browser are mixed with a random value that is thrown away within two days, and only the mixed result is kept until then, so that a second visit on the same day is not counted twice. There are no cookies for this and no outside services. Browsers that ask not to be tracked are left out.</p>
    </Part>
    <Part title="What others see">
      <p>Players in the ranks have a public page with their name, username, character, level, badges and totals per game. You can switch that off in your profile.</p>
    </Part>
    <Part title="Deleting it">
      <p>Delete your account at the bottom of your <To to="/profile">profile</To>. The account and its games are removed straight away.</p>
    </Part>
  </DocShell>
);

export const TermsPage: React.FC = () => (
  <DocShell title="Terms" subtitle="A draft. It still needs a legal review.">
    <Part title="For fun only">
      <p>VinodamTime is free. Room coins have no cash value, can&apos;t be exchanged and may not be used for betting.</p>
    </Part>
    <Part title="Names and conduct">
      <p>Choose a name you would be happy to show your grandmother. Accounts that insult others, pretend to be someone else or send made-up results can be removed.</p>
    </Part>
  </DocShell>
);

export const AboutPage: React.FC = () => (
  <DocShell title="About VinodamTime" subtitle="వినోదం టైమ్. Vinodam is Telugu for fun.">
    <p className="max-w-prose">{GAME_CATALOG.length} games for the whole family, from kids to grandparents, in one place. Play in the same room or a thousand kilometres apart, on whatever phone or computer is at hand.</p>
    <DeveloperCard />
    <Part title="Sounds">
      <p>The wood, glass, cards, dice and applause are recordings by <a href="https://kenney.nl" className="font-bold text-[var(--vt-primary)] underline underline-offset-4">Kenney</a> and from the <a href="https://github.com/wyzowl/sfx-kit" className="font-bold text-[var(--vt-primary)] underline underline-offset-4">SFX Kit by Wyzowl</a>, both given to the public domain. The music is made in your browser as you play.</p>
    </Part>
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
        <h1 className="vt-heading text-2xl font-extrabold">Admin Portal</h1>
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
        <h1 className="vt-heading text-3xl font-extrabold">Admin Overview</h1>
        <Button variant="outline" size="sm" onClick={() => setToken(null)}>Sign Out</Button>
      </div>
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Active Rooms</span><p className="vt-heading text-2xl font-bold">{String(overview.activeRooms)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Guest Sessions</span><p className="vt-heading text-2xl font-bold">{String(overview.activeSessions)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Completed Games</span><p className="vt-heading text-2xl font-bold">{String(overview.completedGames)}</p></Card>
          <Card className="p-4"><span className="text-xs text-[var(--vt-fg-muted)]">Ledger Issues</span><p className="vt-heading text-2xl font-bold">{String(overview.ledgerIssues)}</p></Card>
        </div>
      )}
      <Card className="p-5">
        <h2 className="vt-heading text-lg font-bold mb-2">Active Rooms ({rooms.length})</h2>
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
    <h1 className="vt-heading text-5xl font-extrabold text-[var(--vt-primary)]">404</h1>
    <p className="text-base text-[var(--vt-fg-muted)]">That page doesn&apos;t exist — let&apos;s get you back to the fun.</p>
    <Link to="/"><Button>Return Home</Button></Link>
  </div>
);
