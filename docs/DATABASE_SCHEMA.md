# Database Schema — VinodamTime (MongoDB + Mongoose)

Production uses **MongoDB 7+ replica set** for multi-document ACID transactions across coin reservations, ticket locking, reward settlements, and refunds.

## Collections & Key Indexes

| Collection | Key Fields | Indexes / Constraints |
|---|---|---|
| `users` | `userId`, `username`, `passwordHash`, `recoveryHash`, `displayName`, `avatarId`, `banner`, `title`, `favoriteGameId`, `showOnRanks`, `preferences`, `tzOffset`, `stats` | Unique `userId`, unique `username`, and one index per overall rank |
| `sitedays` | `day` (or `total`), `views`, `visitors`, `plays`, `pages`, `games`, `devices`, `since` | Unique `{ day }` |
| `sitevisitors` | `key`, a one-way mix of address, browser and the day's random value | Unique `{ key }`, TTL of 2 days |
| `sitesalts` | `day`, `salt` | Unique `{ day }`, TTL of 2 days |
| `plays` | `userId`, `id`, `gameId`, `kind`, `mode`, `variant`, `durationMs`, `score`, `playedAt` | Unique per user and game id, `{ userId, playedAt: -1 }`, TTL of 400 days |
| `guest_sessions` | `playerId`, `tokenHash`, `nickname`, `avatarId`, `expiresAt`, `revokedAt`, `linkedUserId` | Unique `{ tokenHash }`, unique `{ playerId }`, TTL `{ expiresAt }` |
| `rooms` | `roomCode`, `spectatorCode`, `name`, `mode`, `hostPlayerId`, `passwordHash`, `status`, `locked`, `maxPlayers`, `coinConfig`, `selectedGameId`, `pendingConfig`, `activeGameId`, `stateVersion`, `expiresAt` | Unique `{ roomCode }`, unique `{ spectatorCode }`, `{ status, expiresAt }`, TTL `{ expiresAt }` |
| `room_memberships` | `roomCode`, `playerId`, `nickname`, `avatarId`, `role`, `isReady`, `isConnected`, `joinedAt`, `removedAt` | Unique `{ roomCode, playerId }` |
| `game_sessions` | `gameId`, `roomCode`, `gameType`, `gameVersion`, `status`, `config`, `state`, `sequence` (server-only until settled), `nonce` (server-only until settled), `drawnCount`, `callingMode`, `autoIntervalMs`, `timerGeneration`, `stateVersion`, `startedAt`, `pausedAt`, `completedAt` | Unique `{ gameId }`, `{ roomCode, createdAt: -1 }` |
| `game_tickets` | `ticketId`, `gameId`, `roomCode`, `playerId`, `ticketIndex`, `grid`, `signature`, `marks`, `issuedAt` | Unique `{ ticketId }`, unique `{ gameId, signature }`, `{ gameId, playerId }` |
| `game_events` | `gameId`, `seq`, `eventType`, `actorPlayerId`, `idempotencyKey`, `payload`, `createdAt` | Unique `{ gameId, seq }`, unique sparse `{ gameId, idempotencyKey }` |
| `winning_claims` | `claimId`, `gameId`, `roomCode`, `patternId`, `playerId`, `ticketId`, `drawIndex`, `status`, `reason`, `rewardCoins`, `claimedAt`, `settledAt` | Unique `{ claimId }`, `{ gameId, patternId, drawIndex }`, unique sparse `{ gameId, patternId, ticketId }` |
| `game_results` | `gameId`, `roomCode`, `gameType`, `durationMs`, `totalPlayers`, `totalTickets`, `entryCoins`, `totalPool`, `distributedCoins`, `refundedCoins`, `unclaimedPolicy`, `winners`, `playerSummaries`, `calledNumbers`, `fairnessSummary`, `completedAt` | Unique `{ gameId }`, `{ roomCode, completedAt: -1 }` |
| `coin_accounts` | `roomCode`, `playerId`, `balance`, `reserved`, `version`, `updatedAt` | Unique `{ roomCode, playerId }`, check constraint `balance >= 0`, `reserved >= 0` |
| `coin_transactions` | `txId`, `roomCode`, `gameId`, `playerId`, `type`, `amount`, `balanceAfter`, `idempotencyKey`, `meta`, `createdAt` | Unique `{ txId }`, unique `{ idempotencyKey }`, `{ roomCode, createdAt: -1 }` |
| `reward_pools` | `gameId`, `roomCode`, `totalPool`, `reservedPool`, `distributed`, `refunded`, `allocations`, `locked`, `status` | Unique `{ gameId }` |
| `fairness_commitments` | `gameId`, `algorithmVersion`, `ruleCommitment`, `ticketCommitment`, `sequenceCommitment`, `masterCommitment`, `revealed`, `revealedAt` | Unique `{ gameId }` |
| `game_presets` | `presetId`, `ownerId`, `gameType`, `name`, `config`, `isDefault` | `{ gameType, ownerId }` |
| `game_availability` | `gameId`, `enabled`, `updatedBy`, `updatedAt` | Unique `{ gameId }` |
| `feedback_reports` | `reportId`, `category`, `message`, `contactEmail`, `status`, `createdAt` | `{ status, createdAt: -1 }` |
| `admin_audit_logs` | `logId`, `adminId`, `action`, `targetType`, `targetId`, `details`, `createdAt` | `{ createdAt: -1 }` |

Retention policy: Expired guest sessions and closed rooms automatically expire via MongoDB TTL indexes after configurable windows (`SESSION_TTL_HOURS`, `ROOM_TTL_HOURS`). Fairness records for completed games are retained independently for auditability.
