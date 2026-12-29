import type {
  JaldiFiveConfig,
  JaldiPatternConfig,
  TambolaGrid,
} from '@vinodam/shared-types';
import { extractTicketNumbers } from './ticket.js';

export const PATTERN_LIBRARY: ReadonlyArray<JaldiPatternConfig> = [
  {
    id: 'early_five',
    type: 'early_five',
    label: 'Early Five',
    description: 'First 5 called numbers present on your ticket.',
    enabled: true,
    rewardCoins: 10,
    order: 1,
    maxWinners: 1,
  },
  {
    id: 'top_line',
    type: 'top_line',
    label: 'Top Line',
    description: 'All 5 numbers in the top row.',
    enabled: true,
    rewardCoins: 10,
    order: 2,
    maxWinners: 1,
  },
  {
    id: 'middle_line',
    type: 'middle_line',
    label: 'Middle Line',
    description: 'All 5 numbers in the middle row.',
    enabled: true,
    rewardCoins: 10,
    order: 3,
    maxWinners: 1,
  },
  {
    id: 'bottom_line',
    type: 'bottom_line',
    label: 'Bottom Line',
    description: 'All 5 numbers in the bottom row.',
    enabled: true,
    rewardCoins: 10,
    order: 4,
    maxWinners: 1,
  },
  {
    id: 'four_corners',
    type: 'four_corners',
    label: 'Four Corners',
    description: 'First and last occupied numbers of the top and bottom rows.',
    enabled: false,
    rewardCoins: 0,
    order: 5,
    maxWinners: 1,
  },
  {
    id: 'early_seven',
    type: 'early_seven',
    label: 'Early Seven',
    description: 'First 7 called numbers present on your ticket.',
    enabled: false,
    rewardCoins: 0,
    order: 6,
    maxWinners: 1,
  },
  {
    id: 'early_ten',
    type: 'early_ten',
    label: 'Early Ten',
    description: 'First 10 called numbers present on your ticket.',
    enabled: false,
    rewardCoins: 0,
    order: 7,
    maxWinners: 1,
  },
  {
    id: 'top_corners',
    type: 'top_corners',
    label: 'Top Corners',
    description: 'First and last occupied numbers of the top row.',
    enabled: false,
    rewardCoins: 0,
    order: 8,
    maxWinners: 1,
  },
  {
    id: 'bottom_corners',
    type: 'bottom_corners',
    label: 'Bottom Corners',
    description: 'First and last occupied numbers of the bottom row.',
    enabled: false,
    rewardCoins: 0,
    order: 9,
    maxWinners: 1,
  },
  {
    id: 'breakfast',
    type: 'breakfast',
    label: 'Breakfast (1–30)',
    description: 'All ticket numbers between 1 and 30 (minimum 1 number required).',
    enabled: false,
    rewardCoins: 0,
    order: 10,
    maxWinners: 1,
  },
  {
    id: 'lunch',
    type: 'lunch',
    label: 'Lunch (31–60)',
    description: 'All ticket numbers between 31 and 60 (minimum 1 number required).',
    enabled: false,
    rewardCoins: 0,
    order: 11,
    maxWinners: 1,
  },
  {
    id: 'dinner',
    type: 'dinner',
    label: 'Dinner (61–90)',
    description: 'All ticket numbers between 61 and 90 (minimum 1 number required).',
    enabled: false,
    rewardCoins: 0,
    order: 12,
    maxWinners: 1,
  },
  {
    id: 'center_number',
    type: 'center_number',
    label: 'Center Number',
    description: 'The 3rd (middle) occupied number in the middle row.',
    enabled: false,
    rewardCoins: 0,
    order: 13,
    maxWinners: 1,
  },
  {
    id: 'first_column',
    type: 'first_column',
    label: 'First Column (1–9)',
    description: 'All ticket numbers in the first column (1–9).',
    enabled: false,
    rewardCoins: 0,
    order: 14,
    maxWinners: 1,
  },
  {
    id: 'last_column',
    type: 'last_column',
    label: 'Last Column (80–90)',
    description: 'All ticket numbers in the last column (80–90).',
    enabled: false,
    rewardCoins: 0,
    order: 15,
    maxWinners: 1,
  },
  {
    id: 'top_and_middle',
    type: 'top_and_middle',
    label: 'Top & Middle Lines',
    description: 'All 10 numbers in the top and middle rows.',
    enabled: false,
    rewardCoins: 0,
    order: 16,
    maxWinners: 1,
  },
  {
    id: 'middle_and_bottom',
    type: 'middle_and_bottom',
    label: 'Middle & Bottom Lines',
    description: 'All 10 numbers in the middle and bottom rows.',
    enabled: false,
    rewardCoins: 0,
    order: 17,
    maxWinners: 1,
  },
  {
    id: 'top_and_bottom',
    type: 'top_and_bottom',
    label: 'Top & Bottom Lines',
    description: 'All 10 numbers in the top and bottom rows.',
    enabled: false,
    rewardCoins: 0,
    order: 18,
    maxWinners: 1,
  },
  {
    id: 'odd_numbers',
    type: 'odd_numbers',
    label: 'Odd Numbers',
    description: 'All odd numbers on your ticket (minimum 1 required).',
    enabled: false,
    rewardCoins: 0,
    order: 19,
    maxWinners: 1,
  },
  {
    id: 'even_numbers',
    type: 'even_numbers',
    label: 'Even Numbers',
    description: 'All even numbers on your ticket (minimum 1 required).',
    enabled: false,
    rewardCoins: 0,
    order: 20,
    maxWinners: 1,
  },
  {
    id: 'full_house',
    type: 'full_house',
    label: 'Full House',
    description: 'All 15 numbers on your ticket.',
    enabled: true,
    rewardCoins: 20,
    order: 21,
    maxWinners: 1,
  },
  {
    id: 'second_full_house',
    type: 'second_full_house',
    label: '2nd Full House',
    description: 'Second qualifying Full House ticket.',
    enabled: false,
    rewardCoins: 0,
    order: 22,
    maxWinners: 1,
  },
  {
    id: 'third_full_house',
    type: 'third_full_house',
    label: '3rd Full House',
    description: 'Third qualifying Full House ticket.',
    enabled: false,
    rewardCoins: 0,
    order: 23,
    maxWinners: 1,
  },
];

export function createDefaultJaldiFiveConfig(): JaldiFiveConfig {
  return {
    mode: 'classic',
    hostMode: 'play_and_call',
    paymentMode: 'postpaid',
    ticketsPerPlayer: 1,
    playerTicketOverrides: {},
    coinsPerTicket: 10,
    coinFree: false,
    rewardDistributionMode: 'preset',
    unclaimedPolicy: 'refund_proportional',
    tiePolicy: 'same_draw_shared',
    claimMode: 'manual',
    callingMode: 'manual',
    autoIntervalSeconds: 8,
    voiceEnabled: true,
    voiceLocale: 'en',
    autoMark: false,
    allowMultiPatternPerTicket: true,
    allowPriorFullHouseTicket: false,
    allowClaimsDuringPause: false,
    autoPauseOnClaimReview: false,
    bogeyRule: 'warn',
    finishCondition: 'full_house_or_90',
    distributionConfirmed: false,
    patterns: PATTERN_LIBRARY.map((p) => ({ ...p })),
  };
}

function rowNumbers(grid: TambolaGrid, row: 0 | 1 | 2): number[] {
  return grid[row]!.filter((v): v is number => v !== null);
}

function colNumbers(grid: TambolaGrid, col: number): number[] {
  const nums: number[] = [];
  for (let r = 0; r < 3; r++) {
    const val = grid[r]![col]!;
    if (val !== null) nums.push(val);
  }
  return nums;
}

export interface PatternEvaluationResult {
  eligible: boolean;
  satisfied: boolean;
  requiredNumbers: number[];
  matchedCount: number;
  targetCount: number;
  reason?: string;
}

/**
 * Evaluates a pattern purely against `grid` and `calledNumbersSet`.
 * Enforces non-empty eligibility requirements so an empty range/set can NEVER auto-win.
 * Zero dynamic code execution for custom patterns.
 */
export function evaluatePattern(
  grid: TambolaGrid,
  pattern: JaldiPatternConfig,
  calledNumbers: ReadonlySet<number>,
): PatternEvaluationResult {
  const allNums = extractTicketNumbers(grid);
  const top = rowNumbers(grid, 0);
  const mid = rowNumbers(grid, 1);
  const bot = rowNumbers(grid, 2);

  const checkAllRequired = (req: number[], minRequired = 1): PatternEvaluationResult => {
    if (req.length < minRequired) {
      return {
        eligible: false,
        satisfied: false,
        requiredNumbers: req,
        matchedCount: 0,
        targetCount: minRequired,
        reason: `Ticket has fewer than ${minRequired} eligible number(s) for ${pattern.label}.`,
      };
    }
    const matched = req.filter((n) => calledNumbers.has(n)).length;
    return {
      eligible: true,
      satisfied: matched === req.length,
      requiredNumbers: req,
      matchedCount: matched,
      targetCount: req.length,
      reason: matched === req.length ? undefined : `${matched} of ${req.length} have been called.`,
    };
  };

  const checkCountTarget = (target: number): PatternEvaluationResult => {
    const matched = allNums.filter((n) => calledNumbers.has(n)).length;
    return {
      eligible: allNums.length >= target,
      satisfied: allNums.length >= target && matched >= target,
      requiredNumbers: allNums,
      matchedCount: Math.min(matched, target),
      targetCount: target,
      reason: matched >= target ? undefined : `${matched} of ${target} have been called.`,
    };
  };

  switch (pattern.type) {
    case 'early_five':
      return checkCountTarget(5);
    case 'early_seven':
      return checkCountTarget(7);
    case 'early_ten':
      return checkCountTarget(10);
    case 'top_line':
      return checkAllRequired(top, 5);
    case 'middle_line':
      return checkAllRequired(mid, 5);
    case 'bottom_line':
      return checkAllRequired(bot, 5);
    case 'top_corners':
      return checkAllRequired(top.length >= 2 ? [top[0]!, top[top.length - 1]!] : [], 2);
    case 'bottom_corners':
      return checkAllRequired(bot.length >= 2 ? [bot[0]!, bot[bot.length - 1]!] : [], 2);
    case 'four_corners': {
      const req =
        top.length >= 2 && bot.length >= 2
          ? [top[0]!, top[top.length - 1]!, bot[0]!, bot[bot.length - 1]!]
          : [];
      return checkAllRequired(req, 4);
    }
    case 'breakfast':
      return checkAllRequired(allNums.filter((n) => n >= 1 && n <= 30), 1);
    case 'lunch':
      return checkAllRequired(allNums.filter((n) => n >= 31 && n <= 60), 1);
    case 'dinner':
      return checkAllRequired(allNums.filter((n) => n >= 61 && n <= 90), 1);
    case 'center_number':
      return checkAllRequired(mid.length >= 3 ? [mid[2]!] : [], 1);
    case 'first_column':
      return checkAllRequired(colNumbers(grid, 0), 1);
    case 'last_column':
      return checkAllRequired(colNumbers(grid, 8), 1);
    case 'top_and_middle':
      return checkAllRequired([...top, ...mid], 10);
    case 'middle_and_bottom':
      return checkAllRequired([...mid, ...bot], 10);
    case 'top_and_bottom':
      return checkAllRequired([...top, ...bot], 10);
    case 'odd_numbers':
      return checkAllRequired(allNums.filter((n) => n % 2 === 1), 1);
    case 'even_numbers':
      return checkAllRequired(allNums.filter((n) => n % 2 === 0), 1);
    case 'full_house':
    case 'second_full_house':
    case 'third_full_house':
      return checkAllRequired(allNums, 15);
    case 'custom': {
      const rule = pattern.customRule;
      if (!rule) {
        return {
          eligible: false,
          satisfied: false,
          requiredNumbers: [],
          matchedCount: 0,
          targetCount: 0,
          reason: 'Custom pattern rule is missing.',
        };
      }
      if (rule.kind === 'count') {
        return checkCountTarget(rule.targetCount ?? 5);
      }
      if (rule.kind === 'range') {
        const min = rule.rangeMin ?? 1;
        const max = rule.rangeMax ?? 90;
        return checkAllRequired(
          allNums.filter((n) => n >= min && n <= max),
          rule.minEligibleCells ?? 1,
        );
      }
      if (rule.kind === 'positions') {
        const vals: number[] = [];
        for (const pos of rule.positions ?? []) {
          const val = grid[pos.row]?.[pos.col] ?? null;
          if (val !== null) vals.push(val);
        }
        return checkAllRequired(vals, rule.minEligibleCells ?? 1);
      }
      return {
        eligible: false,
        satisfied: false,
        requiredNumbers: [],
        matchedCount: 0,
        targetCount: 0,
        reason: 'Unsupported custom pattern kind.',
      };
    }
  }
}

export function isFullHouseType(pattern: JaldiPatternConfig): boolean {
  return (
    pattern.type === 'full_house' ||
    pattern.type === 'second_full_house' ||
    pattern.type === 'third_full_house'
  );
}
