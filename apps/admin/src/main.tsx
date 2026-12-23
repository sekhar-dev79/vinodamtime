import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';

const AdminApp: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('admin@vinodamtime.local');
  const [password, setPassword] = useState('');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/v1/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as { ok: boolean; data?: { token: string }; error?: { message: string } };
    if (!json.ok || !json.data) {
      setError(json.error?.message ?? 'Login failed');
      return;
    }
    setToken(json.data.token);
    const ov = await fetch('/api/v1/admin/overview', {
      headers: { Authorization: `Bearer ${json.data.token}` },
    }).then((r) => r.json());
    if (ov.ok) setOverview(ov.data);
  };

  return (
    <div style={{ maxWidth: 880, margin: '40px auto', padding: 20 }}>
      <h1 style={{ color: '#c2410c', marginBottom: 4 }}>VinodamTime Admin Console</h1>
      <p style={{ color: '#475569', fontSize: 14, marginBottom: 24 }}>
        Read-only health, room monitoring, feedback moderation, availability toggles, and ledger integrity checks. Zero outcome manipulation capabilities exist.
      </p>
      {!token ? (
        <form onSubmit={handleLogin} style={{ maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Admin Email" style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }} />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }} />
          {error && <p style={{ color: '#dc2626', fontSize: 13 }}>{error}</p>}
          <button type="submit" style={{ padding: 12, borderRadius: 8, background: '#c2410c', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}>
            Sign In
          </button>
        </form>
      ) : (
        <pre style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'auto' }}>
          {JSON.stringify(overview, null, 2)}
        </pre>
      )}
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>,
);
