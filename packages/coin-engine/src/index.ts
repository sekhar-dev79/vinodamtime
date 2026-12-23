import type {
  CoinAccountDto,
  CoinTransactionDto,
  CoinTransactionType,
  JaldiPatternConfig,
  UnclaimedPolicy,
} from '@vinodam/shared-types';

export function assertSafeNonNegativeInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative safe integer (received ${value})`);
  }
}

export interface RewardPoolSummary {
  totalTickets: number;
  coinsPerTicket: number;
  totalPool: number;
  allocatedPool: number;
  remainingPool: number;
  valid: boolean;
  errors: string[];
}

export function calculateRewardPool(
  ticketCountsByPlayer: Record<string, number>,
  coinsPerTicket: number,
  coinFree: boolean,
  patterns: ReadonlyArray<JaldiPatternConfig>,
): RewardPoolSummary {
  const errors: string[] = [];
  if (!Number.isSafeInteger(coinsPerTicket) || coinsPerTicket < 0) {
    errors.push('Coins per ticket must be a non-negative whole number.');
  }

  let totalTickets = 0;
  for (const [playerId, count] of Object.entries(ticketCountsByPlayer)) {
    if (!Number.isSafeInteger(count) || count < 0) {
      errors.push(`Invalid ticket count for player ${playerId}.`);
    } else {
      totalTickets += count;
    }
  }

  const effectiveCoinsPerTicket = coinFree ? 0 : coinsPerTicket;
  const totalPool = totalTickets * effectiveCoinsPerTicket;

  const enabledPatterns = patterns.filter((p) => p.enabled);
  if (enabledPatterns.length === 0) {
    errors.push('Enable at least one winning pattern.');
  }

  let allocatedPool = 0;
  for (const p of enabledPatterns) {
    if (!Number.isSafeInteger(p.rewardCoins) || p.rewardCoins < 0) {
      errors.push(`Pattern "${p.label}" has an invalid reward amount.`);
      continue;
    }
    if (!coinFree && effectiveCoinsPerTicket > 0 && p.rewardCoins <= 0) {
      errors.push(`Pattern "${p.label}" must have a positive coin reward (or disable it).`);
    }
    if (p.rankRewards && p.rankRewards.length > 0) {
      const rankSum = p.rankRewards.reduce((sum, r) => sum + r, 0);
      if (rankSum !== p.rewardCoins) {
        errors.push(`Pattern "${p.label}" rank rewards (${rankSum}) must equal its total reward (${p.rewardCoins}).`);
      }
    }
    allocatedPool += coinFree ? 0 : p.rewardCoins;
  }

  const remainingPool = totalPool - allocatedPool;
  if (!coinFree && allocatedPool > totalPool) {
    errors.push(`Allocated rewards (${allocatedPool}) exceed total reward pool (${totalPool}).`);
  }

  return {
    totalTickets,
    coinsPerTicket: effectiveCoinsPerTicket,
    totalPool,
    allocatedPool,
    remainingPool,
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Distributes `totalPool` equally across enabled patterns; remainder coins go to the last enabled pattern
 * (preferring Full House if present).
 */
export function distributePoolEqually(
  totalPool: number,
  patterns: ReadonlyArray<JaldiPatternConfig>,
): JaldiPatternConfig[] {
  assertSafeNonNegativeInt(totalPool, 'totalPool');
  const enabled = patterns.filter((p) => p.enabled);
  if (enabled.length === 0) return patterns.map((p) => ({ ...p, rewardCoins: 0 }));

  const base = Math.floor(totalPool / enabled.length);
  const remainder = totalPool - base * enabled.length;
  const fullHouse = enabled.find((p) => p.type === 'full_house');
  const remainderTargetId = fullHouse ? fullHouse.id : enabled[enabled.length - 1]!.id;

  return patterns.map((p) => {
    if (!p.enabled) return { ...p, rewardCoins: 0 };
    const extra = p.id === remainderTargetId ? remainder : 0;
    return { ...p, rewardCoins: base + extra };
  });
}

/**
 * Distributes `totalPool` by integer percentages summing to 100.
 * Remainder coins from rounding down go to the target pattern (Full House or last enabled).
 */
export function distributePoolByPercentages(
  totalPool: number,
  patterns: ReadonlyArray<JaldiPatternConfig>,
  percentagesById: Record<string, number>,
): JaldiPatternConfig[] {
  assertSafeNonNegativeInt(totalPool, 'totalPool');
  const enabled = patterns.filter((p) => p.enabled);
  if (enabled.length === 0) return patterns.map((p) => ({ ...p, rewardCoins: 0 }));

  const totalPct = enabled.reduce((s, p) => s + (percentagesById[p.id] ?? 0), 0);
  if (totalPct <= 0) {
    throw new Error('Percentages must sum to a positive value');
  }

  let used = 0;
  const raw = new Map<string, number>();
  for (const p of enabled) {
    const pct = Math.max(0, percentagesById[p.id] ?? 0);
    const amount = Math.floor((totalPool * pct) / totalPct);
    raw.set(p.id, amount);
    used += amount;
  }

  const remainder = totalPool - used;
  const fullHouse = enabled.find((p) => p.type === 'full_house');
  const targetId = fullHouse ? fullHouse.id : enabled[enabled.length - 1]!.id;
  raw.set(targetId, (raw.get(targetId) ?? 0) + remainder);

  return patterns.map((p) => ({
    ...p,
    rewardCoins: p.enabled ? (raw.get(p.id) ?? 0) : 0,
  }));
}

/**
 * Recommended preset weights inspired by traditional family Jaldi Five games.
 */
export function applyRecommendedPreset(
  totalPool: number,
  patterns: ReadonlyArray<JaldiPatternConfig>,
): JaldiPatternConfig[] {
  const weights: Record<string, number> = {
    early_five: 20,
    early_seven: 15,
    early_ten: 15,
    top_line: 20,
    middle_line: 20,
    bottom_line: 20,
    four_corners: 15,
    top_corners: 10,
    bottom_corners: 10,
    breakfast: 15,
    lunch: 15,
    dinner: 15,
    full_house: 40,
    second_full_house: 25,
    third_full_house: 15,
  };
  const pctMap: Record<string, number> = {};
  for (const p of patterns) {
    if (p.enabled) {
      pctMap[p.id] = weights[p.type] ?? 10;
    }
  }
  return distributePoolByPercentages(totalPool, patterns, pctMap);
}

/**
 * Allocates integer `rewardCoins` across simultaneous winners deterministically.
 * Remainder (`rewardCoins % winnerIds.length`) is distributed +1 coin each in sorted `ticketId` order.
 */
export function splitRewardDeterministic(
  rewardCoins: number,
  winnerTicketIds: ReadonlyArray<string>,
): Record<string, number> {
  assertSafeNonNegativeInt(rewardCoins, 'rewardCoins');
  if (winnerTicketIds.length === 0) return {};
  const sorted = winnerTicketIds.slice().sort((a, b) => a.localeCompare(b));
  const base = Math.floor(rewardCoins / sorted.length);
  const remainder = rewardCoins - base * sorted.length;
  const out: Record<string, number> = {};
  sorted.forEach((tid, idx) => {
    out[tid] = base + (idx < remainder ? 1 : 0);
  });
  return out;
}

/**
 * Computes proportional integer refunds back to contributors when coins are unclaimed or a game is cancelled.
 * Remainder coins go deterministically in sorted `playerId` order so total refunded === `refundTotal`.
 */
export function calculateProportionalRefunds(
  refundTotal: number,
  contributionsByPlayer: Record<string, number>,
): Record<string, number> {
  assertSafeNonNegativeInt(refundTotal, 'refundTotal');
  const entries = Object.entries(contributionsByPlayer)
    .filter(([, amt]) => amt > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const totalContributed = entries.reduce((sum, [, amt]) => sum + amt, 0);
  if (refundTotal === 0 || totalContributed === 0 || entries.length === 0) return {};

  let distributed = 0;
  const out: Record<string, number> = {};
  for (const [playerId, contributed] of entries) {
    const share = Math.floor((refundTotal * contributed) / totalContributed);
    out[playerId] = share;
    distributed += share;
  }

  let remainder = refundTotal - distributed;
  let i = 0;
  while (remainder > 0) {
    const [playerId] = entries[i % entries.length]!;
    out[playerId] = (out[playerId] ?? 0) + 1;
    remainder--;
    i++;
  }
  return out;
}

export function resolveUnclaimedCoins(
  unclaimedAmount: number,
  policy: UnclaimedPolicy,
  contributionsByPlayer: Record<string, number>,
  fullHouseWinnerPlayerIds: ReadonlyArray<string>,
): { refunds: Record<string, number>; bonuses: Record<string, number>; description: string } {
  assertSafeNonNegativeInt(unclaimedAmount, 'unclaimedAmount');
  if (unclaimedAmount === 0) {
    return { refunds: {}, bonuses: {}, description: 'All reward coins were awarded.' };
  }
  if (policy === 'allocate_to_full_house' && fullHouseWinnerPlayerIds.length > 0) {
    const split = splitRewardDeterministic(unclaimedAmount, fullHouseWinnerPlayerIds);
    return {
      refunds: {},
      bonuses: split,
      description: `Allocated ${unclaimedAmount} unclaimed coin(s) to Full House winner(s).`,
    };
  }
  const refunds = calculateProportionalRefunds(unclaimedAmount, contributionsByPlayer);
  return {
    refunds,
    bonuses: {},
    description: `Refunded ${unclaimedAmount} unclaimed coin(s) proportionally to contributors.`,
  };
}

/**
 * Verifies conservation of room coins given all ledger transactions.
 */
export function verifyLedgerConsistency(
  accounts: ReadonlyArray<CoinAccountDto>,
  transactions: ReadonlyArray<CoinTransactionDto>,
): { consistent: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenKeys = new Set<string>();
  const computedBalance = new Map<string, number>();

  for (const tx of transactions) {
    if (!Number.isSafeInteger(tx.amount)) {
      errors.push(`Non-integer transaction amount in tx ${tx.txId}`);
    }
    if (seenKeys.has(tx.idempotencyKey)) {
      errors.push(`Duplicate idempotencyKey ${tx.idempotencyKey}`);
    }
    seenKeys.add(tx.idempotencyKey);

    const prev = computedBalance.get(tx.playerId) ?? 0;
    let next = prev;
    switch (tx.type as CoinTransactionType) {
      case 'INITIAL_ALLOCATION':
      case 'REWARD':
      case 'REFUND':
      case 'RESERVATION_RELEASE':
        next = prev + tx.amount;
        break;
      case 'ENTRY_RESERVATION':
        next = prev - tx.amount;
        break;
      case 'ENTRY_COMMIT':
        next = prev;
        break;
      case 'ROOM_RESET':
        next = tx.balanceAfter;
        break;
    }
    if (next < 0) {
      errors.push(`Negative computed balance for player ${tx.playerId} at tx ${tx.txId}`);
    }
    computedBalance.set(tx.playerId, next);
  }

  for (const acc of accounts) {
    if (!Number.isSafeInteger(acc.balance) || acc.balance < 0) {
      errors.push(`Invalid negative/non-integer balance for player ${acc.playerId}`);
    }
    if (!Number.isSafeInteger(acc.reserved) || acc.reserved < 0) {
      errors.push(`Invalid reserved amount for player ${acc.playerId}`);
    }
    const ledgerBal = computedBalance.get(acc.playerId);
    if (ledgerBal !== undefined && ledgerBal !== acc.balance) {
      errors.push(
        `Balance mismatch for player ${acc.playerId}: account=${acc.balance}, ledger=${ledgerBal}`,
      );
    }
  }

  return { consistent: errors.length === 0, errors };
}
