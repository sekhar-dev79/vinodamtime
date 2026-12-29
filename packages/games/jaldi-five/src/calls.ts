/** Traditional things a caller shouts before some numbers */
const SAYINGS: Readonly<Record<number, string>> = {
  1: 'Lonely number one',
  2: 'One little duck',
  3: 'Cup of tea',
  4: 'Knock at the door',
  5: 'High five',
  7: 'Lucky seven',
  8: 'Garden gate',
  9: 'Cloud nine',
  11: 'Legs eleven',
  12: 'One dozen',
  13: 'Unlucky for some',
  16: 'Sweet sixteen',
  18: 'Now you can vote',
  21: 'Key of the door',
  22: 'Two little ducks',
  24: 'All day long',
  25: 'Silver jubilee',
  26: 'Republic Day',
  30: 'Thirty days of June',
  33: 'All the threes',
  36: 'Three dozen',
  44: 'All the fours',
  50: 'Half century',
  52: 'A full deck',
  55: 'All the fives',
  60: 'Diamond jubilee',
  64: 'A chessboard',
  66: 'All the sixes',
  77: 'All the sevens',
  88: 'All the eights',
  90: 'Top of the house',
};

/** What the caller says on screen: a saying where there is one, else the digits apart */
export function numberSaying(num: number): string {
  const saying = SAYINGS[num];
  if (saying) return saying;
  if (num < 10) return `Only number ${num}`;
  return num % 10 === 0 ? `Blind ${num}` : `${Math.floor(num / 10)} and ${num % 10}`;
}
