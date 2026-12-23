import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { verifyFairnessReveal, type FairnessVerificationReport } from '@vinodam/fairness';
import type { FairnessRevealDto } from '@vinodam/shared-types';
import { Badge, Button, Card, Input } from '@vinodam/ui';
import { apiClient } from '../lib/env';

export const FairnessPage: React.FC = () => {
  const { gameId: routeGameId } = useParams();
  const navigate = useNavigate();

  const [lookupId, setLookupId] = useState(routeGameId ?? '');
  const [proof, setProof] = useState<FairnessRevealDto | null>(null);
  const [report, setReport] = useState<FairnessVerificationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (id: string) => {
    const clean = id.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setProof(null);
    setReport(null);
    try {
      const data = await apiClient.getFairnessProof(clean);
      setProof(data);
      if (data.revealed) {
        // Independently recomputes ALL SHA-256 hashes right in the browser using Web Crypto!
        const verified = await verifyFairnessReveal(data, 'jaldi-five');
        setReport(verified);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fairness record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeGameId) void runVerification(routeGameId);
  }, [routeGameId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lookupId.trim()) {
      navigate(`/fairness/${encodeURIComponent(lookupId.trim())}`);
      void runVerification(lookupId);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex items-start gap-3">
        <ShieldCheck className="h-9 w-9 text-[var(--vt-accent)] shrink-0" />
        <div>
          <h1 className="font-display text-3xl font-extrabold">Fairness Verification</h1>
          <p className="text-sm text-[var(--vt-fg-muted)]">
            Independently recompute SHA-256 commitments directly in your browser using Web Crypto — no need to trust the server display.
          </p>
        </div>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              label="Game ID"
              placeholder="e.g. jf_a1b2c3d4e5f60718"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" loading={loading} size="md">Verify Game</Button>
          </div>
        </form>
      </Card>

      {error && (
        <Card className="p-5 border-[#DC2626]/40 text-sm font-semibold text-[#DC2626]">{error}</Card>
      )}

      {proof && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-xs text-[var(--vt-fg-muted)]">Algorithm: {proof.algorithmVersion}</p>
              <h2 className="font-display text-xl font-bold">Game {proof.gameId}</h2>
            </div>
            {!proof.revealed ? (
              <Badge tone="warning">Active — Sequence hidden until completion</Badge>
            ) : report?.verified ? (
              <Badge tone="success"><CheckCircle2 className="h-3.5 w-3.5" /> Verified in Browser</Badge>
            ) : (
              <Badge tone="danger"><XCircle className="h-3.5 w-3.5" /> Verification Failed</Badge>
            )}
          </div>

          {report && (
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { label: 'Rule Commitment SHA-256', ok: report.checks.ruleCommitmentMatches },
                { label: 'Ticket Commitment SHA-256', ok: report.checks.ticketCommitmentMatches },
                { label: 'Sequence + Nonce SHA-256', ok: report.checks.sequenceCommitmentMatches },
                { label: 'Master Commitment SHA-256', ok: report.checks.masterCommitmentMatches },
                { label: 'Valid 1..90 Permutation', ok: report.checks.sequenceIsValidPermutation },
                { label: 'Called Numbers Match Prefix', ok: report.checks.calledNumbersMatchPrefix },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2 text-sm font-semibold">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
                  )}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 text-xs font-mono">
            <div><span className="font-sans font-bold text-[var(--vt-fg-muted)]">Master:</span> <span className="break-all">{proof.masterCommitment}</span></div>
            <div><span className="font-sans font-bold text-[var(--vt-fg-muted)]">Rule:</span> <span className="break-all">{proof.ruleCommitment}</span></div>
            <div><span className="font-sans font-bold text-[var(--vt-fg-muted)]">Tickets:</span> <span className="break-all">{proof.ticketCommitment}</span></div>
            <div><span className="font-sans font-bold text-[var(--vt-fg-muted)]">Sequence:</span> <span className="break-all">{proof.sequenceCommitment}</span></div>
            {proof.nonce && <div><span className="font-sans font-bold text-[var(--vt-fg-muted)]">Revealed Nonce:</span> <span className="break-all">{proof.nonce}</span></div>}
          </div>

          {proof.sequence && (
            <div>
              <p className="text-xs font-bold mb-1.5 text-[var(--vt-fg-muted)]">Full Revealed Sequence (1..90):</p>
              <div className="flex flex-wrap gap-1">
                {proof.sequence.map((n, i) => (
                  <span
                    key={n}
                    className={
                      i < proof.calledNumbers.length
                        ? 'inline-flex h-7 w-7 items-center justify-center rounded bg-[var(--vt-accent)] text-[var(--vt-accent-fg)] text-xs font-bold tabular-nums'
                        : 'inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] text-xs text-[var(--vt-fg-muted)] tabular-nums'
                    }
                  >
                    {n}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Honest limitation disclosure required by spec */}
      <Card className="border-amber-500/40 bg-amber-500/5 p-5 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm text-[var(--vt-fg-muted)]">
          <h3 className="font-bold text-[var(--vt-fg)]">Important Cryptographic Limitation</h3>
          <p>
            A SHA-256 hash commitment proves <strong>tamper-evidence after commitment</strong> — meaning the committed rules, tickets, and draw sequence could not be modified after gameplay started. It does <strong>not</strong> by itself mathematically prove that the server generated the initial sequence without bias prior to publishing the commitment. A stronger multi-party commit-reveal protocol (combining server + client seeds) is specified in <code>FAIRNESS_SPECIFICATION.md</code> and designed into <code>@vinodam/fairness</code> for a future release.
          </p>
        </div>
      </Card>
    </div>
  );
};
