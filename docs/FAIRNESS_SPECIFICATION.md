# Fairness Specification — VinodamTime

## Core Promise

VinodamTime guarantees that random outcomes in online multiplayer games are generated with Node.js `crypto` CSPRNG (never `Math.random()`), completely independent of player identity, host/admin status, account type, balance, or win/loss history.

## Unbiased Randomness

- **Random integer generation:** Uses Node.js `crypto.randomInt(min, max)` (which applies rejection sampling internally over CSPRNG bytes to eliminate modulo bias).
- **Draw sequence (Jaldi Five):** Complete permutation of `1..90` produced via Fisher–Yates shuffle (`for i = n - 1 down to 1: j = randomInt(0, i + 1); swap(arr[i], arr[j])`).
- **Independence:** Ticket generation runs in a separate CSPRNG call stream from draw sequence generation, strictly before gameplay begins.

## Canonical Serialization & SHA-256 Commitments

All commitments use `canonicalJson(value)` — deterministic UTF-8 JSON with lexicographically sorted object keys, no whitespace, and strict rejection of `undefined`, `NaN`, `Infinity`, and functions.

Before the first number is drawn, the server locks and publishes:

1. **`ruleCommitment`** = `SHA-256(canonicalJson({ gameId, gameType, algorithmVersion, config, rewardConfig }))`
2. **`ticketCommitment`** = `SHA-256(canonicalJson({ gameId, algorithmVersion, tickets: sortedByTicketId(tickets) }))`
3. **`sequenceCommitment`** = `SHA-256(canonicalJson({ gameId, algorithmVersion, sequence, nonce }))`
4. **`masterCommitment`** = `SHA-256(canonicalJson({ gameId, algorithmVersion, ruleCommitment, ticketCommitment, sequenceCommitment }))`

Where `nonce` is `32` bytes from `crypto.randomBytes(32)` encoded as lowercase hex.

## Post-Game Reveal & Independent Verification

During active gameplay:
- **Never** expose `sequence`, future elements, or `nonce` via any REST, Socket.IO, spectator, or admin endpoint.

After final settlement (or cancellation audit):
- Server reveals `sequence`, `nonce`, canonical `tickets`, and locked `config`.
- Players verify **directly in the browser via Web Crypto (`crypto.subtle.digest('SHA-256', ...)`)** on `/fairness/:gameId`:
  1. Recompute `ruleCommitment`, `ticketCommitment`, `sequenceCommitment`, and `masterCommitment`.
  2. Verify `sequence` is an exact permutation of `1..90` (length 90, unique integers 1..90).
  3. Verify every revealed number matches `sequence[0 .. drawnCount - 1]` in exact order.
  4. Verify all recorded winners match the authoritative ticket contents and revealed sequence.

## Important Limitation (Honesty Disclosure)

A SHA-256 commit-reveal scheme proves **tamper-evidence after commitment**: the server could not alter the sequence, tickets, or rules after publishing the commitment.

It does **not** by itself mathematically prove that the server generated the initial sequence without cherry-picking before publishing the commitment (operator-independent randomness).

VinodamTime **does not** market single-party hash commitments as proof of zero operator bias.

## Upgrade Path: Multi-Party Commit-Reveal

The `@vinodam/fairness` package defines interfaces (`MultiPartySeedContribution`, `combineSeeds()`) for a future stronger protocol:

1. Server commits to `H(serverSeed)`.
2. Every participant commits to `H(clientSeed_i)` before lock; timeout policy excludes non-responsive seeds transparently.
3. All committed seeds reveal and verify against their hashes.
4. Combined seed `S = SHA-256(serverSeed || clientSeed_1 || ... || clientSeed_k)` seeds a documented HKDF/SHA-256-CTR deterministic Fisher–Yates shuffle.
5. Any selective cancellation/abort is logged in an immutable audit table visible to participants.
