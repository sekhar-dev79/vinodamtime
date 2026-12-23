import type { FairnessCommitmentPublicDto, FairnessRevealDto, TambolaGrid } from '@vinodam/shared-types';

export const FAIRNESS_ALGORITHM_VERSION = 'vt-fair-v1-sha256-fy';

/**
 * Pure runtime-agnostic RNG interface.
 * Authoritative online paths MUST supply a CSPRNG implementation (`createNodeCsprng()`).
 */
export interface RandomSource {
  /** Returns a uniformly distributed integer in [min, maxExclusive). */
  int(min: number, maxExclusive: number): number;
}

/**
 * Deterministic canonical JSON serialization:
 * - Object keys sorted lexicographically.
 * - No extra whitespace.
 * - Rejects undefined/NaN/Infinity/functions so hashes never drift.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'number') {
    if (!Number.isFinite(value as number)) {
      throw new Error('Cannot canonically serialize non-finite number');
    }
    return Object.is(value, -0) ? '0' : String(value);
  }
  if (t === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (t === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
  }
  throw new Error(`Unsupported canonicalJson type: ${t}`);
}

/**
 * Fisher-Yates shuffle returning a new array without mutating input.
 */
export function fisherYatesShuffle<T>(items: ReadonlyArray<T>, rng: RandomSource): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

export function generateNumberSequence(maxNumber: number, rng: RandomSource): number[] {
  if (!Number.isInteger(maxNumber) || maxNumber < 1) {
    throw new Error('maxNumber must be a positive integer');
  }
  const base: number[] = [];
  for (let i = 1; i <= maxNumber; i++) base.push(i);
  return fisherYatesShuffle(base, rng);
}

export function isValidPermutation(seq: ReadonlyArray<number>, maxNumber = 90): boolean {
  if (seq.length !== maxNumber) return false;
  const seen = new Uint8Array(maxNumber + 1);
  for (const n of seq) {
    if (!Number.isInteger(n) || n < 1 || n > maxNumber || seen[n] === 1) return false;
    seen[n] = 1;
  }
  return true;
}

/**
 * SHA-256 hex digest using Web Crypto API (works in modern browsers AND Node 20+).
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(hashBuffer);
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/**
 * Builds canonical tickets array sorted by ticketId for deterministic hashing.
 */
export function normalizeTicketsForCommitment(
  tickets: ReadonlyArray<{ ticketId: string; playerId: string; ticketIndex: number; grid: TambolaGrid }>,
): Array<{ ticketId: string; playerId: string; ticketIndex: number; grid: TambolaGrid }> {
  return tickets
    .slice()
    .sort((a, b) => a.ticketId.localeCompare(b.ticketId))
    .map((t) => ({
      ticketId: t.ticketId,
      playerId: t.playerId,
      ticketIndex: t.ticketIndex,
      grid: t.grid,
    }));
}

export interface CommitmentInput {
  gameId: string;
  gameType: string;
  algorithmVersion: string;
  config: Record<string, unknown>;
  tickets: ReadonlyArray<{ ticketId: string; playerId: string; ticketIndex: number; grid: TambolaGrid }>;
  sequence: number[];
  nonce: string;
}

export async function computeFairnessCommitments(
  input: CommitmentInput,
): Promise<{
  ruleCommitment: string;
  ticketCommitment: string;
  sequenceCommitment: string;
  masterCommitment: string;
}> {
  const ruleCommitment = await sha256Hex(
    canonicalJson({
      gameId: input.gameId,
      gameType: input.gameType,
      algorithmVersion: input.algorithmVersion,
      config: input.config,
    }),
  );
  const ticketCommitment = await sha256Hex(
    canonicalJson({
      gameId: input.gameId,
      algorithmVersion: input.algorithmVersion,
      tickets: normalizeTicketsForCommitment(input.tickets),
    }),
  );
  const sequenceCommitment = await sha256Hex(
    canonicalJson({
      gameId: input.gameId,
      algorithmVersion: input.algorithmVersion,
      sequence: input.sequence,
      nonce: input.nonce,
    }),
  );
  const masterCommitment = await sha256Hex(
    canonicalJson({
      gameId: input.gameId,
      algorithmVersion: input.algorithmVersion,
      ruleCommitment,
      ticketCommitment,
      sequenceCommitment,
    }),
  );
  return { ruleCommitment, ticketCommitment, sequenceCommitment, masterCommitment };
}

export interface FairnessVerificationReport {
  verified: boolean;
  checks: {
    ruleCommitmentMatches: boolean;
    ticketCommitmentMatches: boolean;
    sequenceCommitmentMatches: boolean;
    masterCommitmentMatches: boolean;
    sequenceIsValidPermutation: boolean;
    calledNumbersMatchPrefix: boolean;
  };
  computed: {
    ruleCommitment: string;
    ticketCommitment: string;
    sequenceCommitment: string;
    masterCommitment: string;
  };
  errors: string[];
}

export async function verifyFairnessReveal(
  reveal: FairnessRevealDto,
  gameType = 'jaldi-five',
): Promise<FairnessVerificationReport> {
  const errors: string[] = [];
  if (!reveal.revealed || !reveal.sequence || !reveal.nonce || !reveal.tickets || !reveal.lockedConfig) {
    return {
      verified: false,
      checks: {
        ruleCommitmentMatches: false,
        ticketCommitmentMatches: false,
        sequenceCommitmentMatches: false,
        masterCommitmentMatches: false,
        sequenceIsValidPermutation: false,
        calledNumbersMatchPrefix: false,
      },
      computed: {
        ruleCommitment: '',
        ticketCommitment: '',
        sequenceCommitment: '',
        masterCommitment: '',
      },
      errors: ['Fairness proof has not been revealed yet (game must be completed or cancelled).'],
    };
  }

  const computed = await computeFairnessCommitments({
    gameId: reveal.gameId,
    gameType,
    algorithmVersion: reveal.algorithmVersion,
    config: reveal.lockedConfig,
    tickets: reveal.tickets,
    sequence: reveal.sequence,
    nonce: reveal.nonce,
  });

  const ruleCommitmentMatches = computed.ruleCommitment === reveal.ruleCommitment;
  const ticketCommitmentMatches = computed.ticketCommitment === reveal.ticketCommitment;
  const sequenceCommitmentMatches = computed.sequenceCommitment === reveal.sequenceCommitment;
  const masterCommitmentMatches = computed.masterCommitment === reveal.masterCommitment;
  const sequenceIsValidPermutation = isValidPermutation(reveal.sequence, 90);
  const calledNumbersMatchPrefix =
    reveal.calledNumbers.length <= reveal.sequence.length &&
    reveal.calledNumbers.every((n, i) => reveal.sequence![i] === n);

  if (!ruleCommitmentMatches) errors.push('Rule commitment hash mismatch.');
  if (!ticketCommitmentMatches) errors.push('Ticket commitment hash mismatch.');
  if (!sequenceCommitmentMatches) errors.push('Sequence commitment hash mismatch.');
  if (!masterCommitmentMatches) errors.push('Master commitment hash mismatch.');
  if (!sequenceIsValidPermutation) errors.push('Sequence is not a valid permutation of 1..90.');
  if (!calledNumbersMatchPrefix) errors.push('Called numbers do not match committed sequence prefix.');

  return {
    verified: errors.length === 0,
    checks: {
      ruleCommitmentMatches,
      ticketCommitmentMatches,
      sequenceCommitmentMatches,
      masterCommitmentMatches,
      sequenceIsValidPermutation,
      calledNumbersMatchPrefix,
    },
    computed,
    errors,
  };
}

/**
 * Future upgrade path interface for multi-party commit-reveal randomness.
 * See docs/FAIRNESS_SPECIFICATION.md.
 */
export interface MultiPartySeedContribution {
  participantId: string;
  commitmentHex: string;
  revealedSeedHex?: string;
}

export async function combineMultiPartySeeds(
  serverSeedHex: string,
  contributions: ReadonlyArray<MultiPartySeedContribution>,
): Promise<string> {
  const validSeeds = contributions
    .filter((c) => typeof c.revealedSeedHex === 'string' && c.revealedSeedHex.length > 0)
    .sort((a, b) => a.participantId.localeCompare(b.participantId))
    .map((c) => `${c.participantId}:${c.revealedSeedHex}`);
  return sha256Hex(canonicalJson({ serverSeedHex, contributions: validSeeds }));
}

export function createPublicCommitment(
  gameId: string,
  hashes: {
    ruleCommitment: string;
    ticketCommitment: string;
    sequenceCommitment: string;
    masterCommitment: string;
  },
  publishedAt: string,
  algorithmVersion: string = FAIRNESS_ALGORITHM_VERSION,
): FairnessCommitmentPublicDto {
  return {
    gameId,
    algorithmVersion,
    ruleCommitment: hashes.ruleCommitment,
    ticketCommitment: hashes.ticketCommitment,
    sequenceCommitment: hashes.sequenceCommitment,
    masterCommitment: hashes.masterCommitment,
    publishedAt,
    revealed: false,
  };
}

/**
 * Computes Pearson chi-square statistic given observed counts and equal expected count.
 */
export function chiSquareUniform(observed: ReadonlyArray<number>): {
  chiSquare: number;
  degreesOfFreedom: number;
  expectedPerBin: number;
} {
  const total = observed.reduce((acc, v) => acc + v, 0);
  const k = observed.length;
  const expectedPerBin = total / k;
  let chiSquare = 0;
  for (const count of observed) {
    const diff = count - expectedPerBin;
    chiSquare += (diff * diff) / expectedPerBin;
  }
  return { chiSquare, degreesOfFreedom: Math.max(0, k - 1), expectedPerBin };
}
