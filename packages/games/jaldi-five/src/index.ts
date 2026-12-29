import type {
  JaldiFiveConfig,
  JaldiPatternConfig,
  JaldiTicketDto,
  JaldiWinnerDto,
} from '@vinodam/shared-types';
import { evaluatePattern, isFullHouseType } from './patterns.js';
import { extractTicketNumbers } from './ticket.js';

export * from './ticket.js';
export * from './patterns.js';
export * from './calls.js';
export * from './hall.js';

/**
 * Validates toggling a manual mark on a player's ticket.
 * Rejects numbers not present on the ticket OR not yet called by the server.
 */
export function validateMarkToggle(
  ticket: Pick<JaldiTicketDto, 'grid' | 'marks'>,
  number: number,
  marked: boolean,
  calledNumbers: ReadonlySet<number>,
): { valid: boolean; nextMarks: number[]; reason?: string } {
  const nums = extractTicketNumbers(ticket.grid);
  if (!nums.includes(number)) {
    return { valid: false, nextMarks: ticket.marks, reason: 'Number is not on this ticket.' };
  }
  if (marked && !calledNumbers.has(number)) {
    return {
      valid: false,
      nextMarks: ticket.marks,
      reason: `Number ${number} has not been called yet.`,
    };
  }
  const set = new Set(ticket.marks);
  if (marked) set.add(number);
  else set.delete(number);
  return {
    valid: true,
    nextMarks: Array.from(set).sort((a, b) => a - b),
  };
}

export interface ClaimValidationContext {
  config: JaldiFiveConfig;
  ticket: JaldiTicketDto;
  pattern: JaldiPatternConfig;
  calledNumbers: ReadonlyArray<number>;
  existingWinners: ReadonlyArray<JaldiWinnerDto>;
  isPaused: boolean;
  /** The ticket already made a wrong claim in this game */
  hasBogey?: boolean;
}

export interface ClaimValidationOutcome {
  valid: boolean;
  reason?: string;
  /** The pattern itself was not complete, as opposed to being too late or not allowed */
  bogey?: boolean;
}

/**
 * Authoritative backend claim validator for Jaldi Five.
 */
export function validateJaldiClaim(ctx: ClaimValidationContext): ClaimValidationOutcome {
  const { config, ticket, pattern, calledNumbers, existingWinners, isPaused } = ctx;

  if (isPaused && !config.allowClaimsDuringPause) {
    return { valid: false, reason: 'Game is paused. Claims resume when the host resumes play.' };
  }
  if (ctx.hasBogey && config.bogeyRule === 'ticket_out') {
    return { valid: false, reason: 'This ticket is out after a wrong claim.' };
  }
  if (!pattern.enabled) {
    return { valid: false, reason: 'This winning pattern is not enabled for this game.' };
  }

  const alreadyWonThisPatternByTicket = existingWinners.some(
    (w) => w.patternId === pattern.id && w.ticketId === ticket.ticketId,
  );
  if (alreadyWonThisPatternByTicket) {
    return { valid: false, reason: 'This ticket has already won this pattern.' };
  }

  if (!config.allowMultiPatternPerTicket) {
    const wonAny = existingWinners.some((w) => w.ticketId === ticket.ticketId);
    if (wonAny) {
      return { valid: false, reason: 'This ticket has already claimed a winning pattern.' };
    }
  }

  if (isFullHouseType(pattern) && !config.allowPriorFullHouseTicket) {
    const priorFh = existingWinners.some(
      (w) =>
        w.ticketId === ticket.ticketId &&
        (w.patternId === 'full_house' ||
          w.patternId === 'second_full_house' ||
          w.patternId === 'third_full_house'),
    );
    if (priorFh) {
      return { valid: false, reason: 'This ticket already won a prior Full House reward.' };
    }
  }

  const drawIndex = calledNumbers.length;
  const patternWinners = existingWinners.filter((w) => w.patternId === pattern.id);

  if (config.tiePolicy === 'same_draw_shared') {
    const earlierDrawWon = patternWinners.some((w) => w.drawIndex < drawIndex);
    if (earlierDrawWon) {
      return { valid: false, reason: `${pattern.label} was already claimed on an earlier number.` };
    }
  } else if (config.tiePolicy === 'first_valid_claim') {
    if (patternWinners.length >= 1) {
      return { valid: false, reason: `${pattern.label} has already been claimed.` };
    }
  } else if (config.tiePolicy === 'multiple_winners') {
    if (patternWinners.length >= pattern.maxWinners) {
      return { valid: false, reason: `All winner slots for ${pattern.label} are filled.` };
    }
  }

  const calledSet = new Set(calledNumbers);
  const evalResult = evaluatePattern(ticket.grid, pattern, calledSet);
  if (!evalResult.eligible) {
    return { valid: false, reason: evalResult.reason ?? 'Ticket is not eligible for this pattern.' };
  }
  if (!evalResult.satisfied) {
    return {
      valid: false,
      bogey: true,
      reason: evalResult.reason ? `Only ${evalResult.reason}` : `${pattern.label} is not complete yet.`,
    };
  }

  // Note: For manual mode we still accept verified called numbers even if the player forgot to tap one cell,
  // unless strictly checking marks. Actually check that marked numbers are valid subset of called numbers.
  return { valid: true };
}

export function shouldGameComplete(
  config: JaldiFiveConfig,
  drawnCount: number,
  claimedPatternIds: ReadonlySet<string>,
): boolean {
  if (drawnCount >= 90) return true;
  if (config.finishCondition === 'all_90') return false;

  const enabled = config.patterns.filter((p) => p.enabled);
  if (config.finishCondition === 'full_house_or_90') {
    const fhPatterns = enabled.filter(isFullHouseType);
    return fhPatterns.length > 0 && fhPatterns.every((p) => claimedPatternIds.has(p.id));
  }
  return enabled.length > 0 && enabled.every((p) => claimedPatternIds.has(p.id));
}
