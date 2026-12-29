import React, { useState } from 'react';
import { ApiClientError } from '@vinodam/api-client';
import { AvatarPicker, Button, Card, Dialog, Input, Switch } from '@vinodam/ui';
import { Copy, Download, Eye, EyeOff } from 'lucide-react';
import { apiClient } from '../lib/env';
import { useAppStore } from '../state/useAppStore';
import { useProgress } from '../state/useProgress';

export const errorText = (err: unknown): string => (err instanceof Error ? err.message : 'Something went wrong. Please try again.');
const fieldOf = (err: unknown): string | undefined =>
  err instanceof ApiClientError ? (err.code === 'USERNAME_TAKEN' ? 'username' : (err.details as { field?: string } | undefined)?.field) : undefined;

export const FormError: React.FC<{ children?: React.ReactNode }> = ({ children }) =>
  children ? (
    <p role="alert" className="rounded-xl border border-[#DC2626]/50 bg-[#DC2626]/10 px-3 py-2.5 text-sm font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
      {children}
    </p>
  ) : null;

export const PasswordInput: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'new-password' | 'current-password';
  hint?: string;
  error?: string;
}> = ({ label, value, onChange, ...rest }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input label={label} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} maxLength={100} className="pr-12" {...rest} />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-1 top-[26px] flex h-11 w-11 items-center justify-center rounded-xl text-[var(--vt-fg-muted)] hover:text-[var(--vt-fg)]"
      >
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
};

/** Shown once. Without an email address it is the only way back in. */
export const RecoveryCodeCard: React.FC<{ username: string; code: string; onDone: () => void; doneLabel?: string }> = ({ username, code, onDone, doneLabel = 'I have saved it' }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const save = () => {
    const url = URL.createObjectURL(new Blob([`VinodamTime\nUsername: ${username}\nRecovery code: ${code}\n`], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: 'vinodamtime-recovery-code.txt' }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div>
        <h1 className="vt-heading text-2xl font-extrabold">Keep this code safe</h1>
        <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
          If you forget your password, this code lets you set a new one. We don&apos;t have your email, so nobody can send it to you later.
        </p>
      </div>
      <p className="select-all rounded-2xl border-2 border-dashed border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-3 py-4 text-center font-mono text-lg font-bold tracking-wider sm:text-2xl" data-testid="recovery-code">
        {code}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(code).then(() => pushToast('Code copied.', 'success')).catch(() => {})}>
          <Copy className="h-4 w-4" /> Copy
        </Button>
        <Button variant="secondary" onClick={save}>
          <Download className="h-4 w-4" /> Download
        </Button>
      </div>
      <Button size="lg" className="w-full" onClick={onDone}>{doneLabel}</Button>
    </Card>
  );
};

type Mode = 'signup' | 'login' | 'recover';

const TITLES: Record<Mode, [string, string]> = {
  signup: ['Create your player', 'Your games, wins and badges are saved and follow you to any phone or computer.'],
  login: ['Welcome back', 'Sign in to pick up where you left off.'],
  recover: ['Set a new password', 'Use the recovery code you saved when you signed up.'],
};

/** Sign up, sign in, or get back in. Nothing here is needed to play. */
export const AccountCard: React.FC<{ mode: Mode; onMode: (m: Mode) => void; onDone: () => void }> = ({ mode, onMode, onDone }) => {
  const session = useAppStore((s) => s.session);
  const preferences = useAppStore((s) => s.preferences);
  const guestGames = useProgress((s) => (s.profile ? 0 : s.waiting.length));
  const signedIn = useProgress((s) => s.signedIn);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(session?.nickname ?? '');
  const [avatarId, setAvatarId] = useState(session?.avatarId ?? 'sakura-idol');
  const [showOnRanks, setShowOnRanks] = useState(true);
  const [bring, setBring] = useState(true);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);

  if (newCode) return <RecoveryCodeCard username={username.trim().toLowerCase()} code={newCode} onDone={onDone} />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const opened =
        mode === 'signup'
          ? await apiClient.register({ username, password, displayName: displayName.trim() || username.trim(), avatarId, showOnRanks, preferences })
          : mode === 'login'
            ? await apiClient.login(username, password)
            : await apiClient.recover(username, recoveryCode, password);
      const code = 'recoveryCode' in opened ? (opened.recoveryCode as string) : null;
      // Before anything else changes: this code is never shown again
      if (code) setNewCode(code);
      await signedIn(opened, { isNew: mode === 'signup', bringGuestGames: bring && guestGames > 0 });
      if (!code) onDone();
    } catch (err) {
      setError({ text: errorText(err), field: fieldOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const errorAt = (field: string) => (error?.field === field ? error.text : undefined);
  const [title, intro] = TITLES[mode];
  const swap = (to: Mode) => {
    setError(null);
    setPassword('');
    onMode(to);
  };

  return (
    <Card className="p-5 sm:p-6">
      <h1 className="vt-heading text-3xl font-extrabold leading-tight">{title}</h1>
      <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">{intro}</p>
      <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-4">
        <Input
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          autoFocus
          error={errorAt('username')}
          hint={mode === 'signup' ? '3 to 20 letters, numbers or underscores. You sign in with it.' : undefined}
        />
        {mode === 'recover' && (
          <Input label="Recovery code" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABCD-EFGH-JKLM-NPQR" error={errorAt('recoveryCode')} />
        )}
        <PasswordInput
          label={mode === 'recover' ? 'New password' : 'Password'}
          value={password}
          onChange={setPassword}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          hint={mode === 'login' ? undefined : 'At least 8 characters'}
          error={errorAt('password') ?? errorAt('newPassword')}
        />
        {mode === 'signup' && (
          <>
            <Input label="Name other players see" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={24} placeholder="e.g. Chitti, Ravi, Amma" error={errorAt('displayName')} />
            <div>
              <span className="mb-2 block text-sm font-semibold">Character</span>
              <div className="vt-pick-scroll"><AvatarPicker value={avatarId} onChange={setAvatarId} /></div>
            </div>
            <Switch label="Show me in the ranks" description="Others see your name, character and scores. You can change this later." checked={showOnRanks} onChange={setShowOnRanks} />
          </>
        )}
        {guestGames > 0 && (
          <Switch
            label={guestGames === 1 ? 'Bring along the game played here' : `Bring along the ${guestGames} games played here`}
            description="Turn this off if someone else played them on this device."
            checked={bring}
            onChange={setBring}
          />
        )}
        {error && !['username', 'password', 'newPassword', 'recoveryCode', 'displayName'].includes(error.field ?? '') && <FormError>{error.text}</FormError>}
        <Button type="submit" size="lg" loading={busy} className="w-full">
          {mode === 'signup' ? 'Create my player' : mode === 'login' ? 'Sign in' : 'Set password and sign in'}
        </Button>
      </form>
      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-bold">
        {mode !== 'signup' && <LinkButton onClick={() => swap('signup')}>Create a new player</LinkButton>}
        {mode !== 'login' && <LinkButton onClick={() => swap('login')}>{mode === 'signup' ? 'I already have one' : 'Back to sign in'}</LinkButton>}
        {mode === 'login' && <LinkButton onClick={() => swap('recover')}>I forgot my password</LinkButton>}
      </div>
    </Card>
  );
};

const LinkButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = (props) => (
  <button type="button" className="min-h-[44px] text-[var(--vt-primary)] underline-offset-4 hover:underline" {...props} />
);

/** Password, recovery code, other devices, and leaving */
export const AccountSecurity: React.FC<{ username: string }> = ({ username }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const signOut = useProgress((s) => s.signOut);
  const [open, setOpen] = useState<'password' | 'code' | 'delete' | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = (what: typeof open) => {
    setOpen(what);
    setCurrent('');
    setNext('');
    setCode(null);
    setError(null);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (open === 'password') {
        await apiClient.changePassword(current, next);
        pushToast('Password changed. Other devices were signed out.', 'success');
        show(null);
      } else if (open === 'code') {
        setCode((await apiClient.newRecoveryCode(current)).recoveryCode);
      } else {
        await apiClient.deleteAccount(current);
        show(null);
        await signOut(true);
        pushToast('Your player and everything saved with it is gone.', 'info');
      }
    });
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => show('password')}>Change password</Button>
        <Button variant="outline" onClick={() => show('code')}>New recovery code</Button>
        <Button
          variant="outline"
          onClick={() => void apiClient.signOutOthers().then(() => pushToast('Every other device is signed out.', 'success')).catch((err) => pushToast(errorText(err), 'error'))}
        >
          Sign out other devices
        </Button>
        <Button variant="outline" onClick={() => void signOut().then(() => window.scrollTo(0, 0))}>Sign out</Button>
        <Button variant="ghost" className="text-[#C81E1E] dark:text-[#FCA5A5]" onClick={() => show('delete')}>Delete my player</Button>
      </div>
      <Dialog open={open !== null} onClose={() => show(null)} title={open === 'password' ? 'Change password' : open === 'code' ? 'New recovery code' : 'Delete my player'}>
        {code ? (
          <RecoveryCodeCard username={username} code={code} onDone={() => show(null)} />
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {open === 'delete' && (
              <p className="text-sm">
                This removes your profile, stats, badges and place in the ranks for good. Games you played with friends stay in their history. It can&apos;t be undone.
              </p>
            )}
            {open === 'code' && <p className="text-sm text-[var(--vt-fg-muted)]">The old code stops working as soon as you have a new one.</p>}
            <input type="text" autoComplete="username" value={username} readOnly hidden />
            <PasswordInput label={open === 'password' ? 'Current password' : 'Password'} value={current} onChange={setCurrent} autoComplete="current-password" />
            {open === 'password' && <PasswordInput label="New password" value={next} onChange={setNext} autoComplete="new-password" hint="At least 8 characters" />}
            <FormError>{error}</FormError>
            <Button type="submit" loading={busy} variant={open === 'delete' ? 'danger' : 'primary'} className="w-full">
              {open === 'password' ? 'Change password' : open === 'code' ? 'Show me a new code' : 'Delete everything'}
            </Button>
          </form>
        )}
      </Dialog>
    </>
  );
};
