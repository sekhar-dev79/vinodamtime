import type { RandomSource } from '@vinodam/fairness';
import type { QuizQuestion } from '../index.js';

/* Questions about numbers are made up fresh every time, so there is no end to them and no learning them by heart. */

type Made = { prompt: string; right: number | string; near?: Array<number | string>; fact: string };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const show = (v: number | string) => (typeof v === 'number' ? (v < 0 ? `−${Math.abs(v).toLocaleString('en-US')}` : v.toLocaleString('en-US')) : v);
const isPrime = (n: number) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1; };

const MAKERS: Record<1 | 2 | 3 | 4, Array<(r: RandomSource) => Made>> = {
  1: [
    (r) => { const [a, b] = [r.int(12, 60), r.int(11, 39)]; return { prompt: `What is ${a} + ${b}?`, right: a + b, near: [a + b + 10, a + b - 10, a + b + 1], fact: `${a} and ${b} make ${a + b}.` }; },
    (r) => { const b = r.int(8, 40); const a = b + r.int(11, 50); return { prompt: `What is ${a} − ${b}?`, right: a - b, near: [a - b + 10, a - b + 1, a - b - 2], fact: `Check it: ${a - b} + ${b} = ${a}.` }; },
    (r) => { const [a, b] = [r.int(3, 10), r.int(3, 10)]; return { prompt: `What is ${a} × ${b}?`, right: a * b, near: [a * (b + 1), a * b - b, a * b + 2], fact: `${b} × ${a} gives the same.` }; },
    (r) => { const [s, d] = [r.int(2, 12), r.int(2, 9)]; const l = [0, 1, 2, 3].map((i) => s + d * i); return { prompt: `Which number comes next: ${l.join(', ')}, ...?`, right: s + d * 4, near: [s + d * 4 + 1, s + d * 5, s + d * 4 - 1], fact: `Each number is ${d} more than the one before.` }; },
    (r) => { const n = r.int(12, 48) * 2; return { prompt: `What is half of ${n}?`, right: n / 2, near: [n / 2 + 1, n / 2 - 2, n / 2 + 10], fact: `Twice ${n / 2} is ${n}.` }; },
  ],
  2: [
    (r) => { const [a, b] = [r.int(13, 39), r.int(4, 10)]; return { prompt: `What is ${a} × ${b}?`, right: a * b, near: [a * b + 10, a * b - b, a * b + b], fact: `${Math.floor(a / 10) * 10} × ${b} plus ${a % 10} × ${b}.` }; },
    (r) => { const p = [10, 20, 25, 50, 75][r.int(0, 5)]!; const n = r.int(3, 20) * 20; return { prompt: `What is ${p}% of ${n}?`, right: (n * p) / 100, near: [(n * p) / 100 + n / 20, (n * p) / 50, (n * p) / 100 - n / 20], fact: `1% of ${n} is ${n / 100}.` }; },
    (r) => { const n = r.int(11, 20); return { prompt: `What is ${n} squared?`, right: n * n, near: [n * n + n, n * n - n, n * n + 10], fact: `${n} × ${n} = ${n * n}.` }; },
    (r) => { const s = r.int(2, 6); const k = r.int(2, 4); const l = [0, 1, 2, 3].map((i) => s * k ** i); return { prompt: `Which number comes next: ${l.join(', ')}, ...?`, right: s * k ** 4, near: [s * k ** 4 + s, s * k ** 3 * (k + 1), s * k ** 4 - s], fact: `Each number is ${k} times the one before.` }; },
    (r) => { const [v, t] = [r.int(4, 13) * 5, r.int(2, 6)]; return { prompt: `A bus drives ${v} km an hour. How far does it get in ${t} hours?`, right: `${v * t} km`, near: [`${v * t + v} km`, `${v * t - 10} km`, `${v + t} km`], fact: 'Distance is speed times time.' }; },
    (r) => { const [a, b] = [r.int(6, 16), r.int(4, 12)]; return { prompt: `A rectangle is ${a} cm long and ${b} cm wide. What is its area?`, right: `${a * b} cm²`, near: [`${2 * (a + b)} cm²`, `${a * b + a} cm²`, `${a * b - b} cm²`], fact: `The way round it is ${2 * (a + b)} cm.` }; },
  ],
  3: [
    (r) => { const [a, b, c, d] = [r.int(5, 20), r.int(3, 9), r.int(4, 9), r.int(2, 9)]; return { prompt: `What is ${a} + ${b} × ${c} − ${d}?`, right: a + b * c - d, near: [(a + b) * c - d, a + b * (c - d), a + b * c + d], fact: 'Multiplication comes before adding and taking away.' }; },
    (r) => { const [x, k, m] = [r.int(3, 15), r.int(3, 9), r.int(4, 30)]; return { prompt: `${k}x + ${m} = ${k * x + m}. What is x?`, right: x, near: [x + 1, x - 1, x + k], fact: `Take away ${m}, then divide by ${k}.` }; },
    (r) => { const n = [r.int(10, 30), r.int(10, 30), r.int(10, 30), 0]; n[3] = 4 * r.int(16, 26) - n[0]! - n[1]! - n[2]!; const avg = n.reduce((p, q) => p + q, 0) / 4; return { prompt: `What is the average of ${n.join(', ')}?`, right: avg, near: [avg + 2, avg - 1, avg + 4], fact: `Together they make ${avg * 4}.` }; },
    (r) => { const [a, b] = [r.int(3, 10) * 2, r.int(3, 9) * 3]; const l = (a * b) / gcd(a, b); return { prompt: `What is the smallest number that both ${a} and ${b} divide?`, right: l, near: [a * b === l ? l * 2 : a * b, l + a, l + b], fact: `${l} is ${l / a} × ${a} and ${l / b} × ${b}.` }; },
    (r) => { const from = r.int(20, 90); const p = Array.from({ length: 40 }, (_, i) => from + i).filter(isPrime)[0]!; const odd = Array.from({ length: 60 }, (_, i) => from + 1 + i).filter((v) => v % 2 && v % 5 && !isPrime(v)).slice(0, 3); return { prompt: 'Which of these is a prime number?', right: p, near: odd, fact: `${odd[0]} is ${[3, 7, 11, 13].find((d) => odd[0]! % d === 0)} × ${odd[0]! / [3, 7, 11, 13].find((d) => odd[0]! % d === 0)!}.` }; },
    (r) => { const [c, p] = [r.int(4, 20) * 50, [10, 20, 30, 40][r.int(0, 4)]!]; return { prompt: `A shirt for ₹${c} is reduced by ${p}%. What does it cost now?`, right: `₹${(c * (100 - p)) / 100}`, near: [`₹${(c * (100 - p)) / 100 + 25}`, `₹${(c * p) / 100}`, `₹${c - p}`], fact: `${p}% of ₹${c} is ₹${(c * p) / 100}.` }; },
    (r) => { const n = r.int(5, 13); const a = 180 - 360 / n; return a % 1 ? { prompt: `What do the outer angles of a figure with ${n} sides add up to?`, right: '360°', near: ['180°', `${(n - 2) * 180}°`, '540°'], fact: 'However many sides it has, walking round it is one full turn.' } : { prompt: `How large is each inner angle of a regular figure with ${n} sides?`, right: `${a}°`, near: [`${a - 12}°`, `${360 / n}°`, `${a + 12}°`], fact: `All of them together are ${(n - 2) * 180}°.` }; },
  ],
  4: [
    (r) => { const n = r.int(2, 5) * 20 + 10 * r.int(0, 2); return { prompt: `What is 1 + 2 + 3 + ... + ${n}?`, right: (n * (n + 1)) / 2, near: [(n * n) / 2, (n * (n - 1)) / 2, n * (n + 1)], fact: `Pair the ends: ${n / 2} times ${n + 1}.` }; },
    (r) => { const s = r.int(5, 10); const ways = 6 - Math.abs(7 - s); const g = gcd(ways, 36); return { prompt: `Two dice are thrown. How likely is a sum of ${s}?`, right: `${ways / g}/${36 / g}`, near: ['1/11', `${ways + 1}/36`, ways === 6 ? '7/36' : '1/6'], fact: `${ways} of the 36 throws give ${s}.` }; },
    (r) => { const n = r.int(7, 14); return { prompt: `How many diagonals does a figure with ${n} corners have?`, right: (n * (n - 3)) / 2, near: [(n * (n - 1)) / 2, n * (n - 3), (n * (n - 3)) / 2 + n - 4], fact: `From each corner go ${n - 3}, and each one is counted twice.` }; },
    (r) => { const [a, b] = [r.int(2, 9), r.int(2, 9)]; return { prompt: `What do the two solutions of x² − ${a + b}x + ${a * b} = 0 add up to?`, right: a + b, near: [a * b === a + b ? a * b + 3 : a * b, -(a + b), Math.abs(a - b) + 1 === a + b ? a + b + 2 : Math.abs(a - b) + 1], fact: `They are ${a} and ${b}.` }; },
    (r) => { const n = r.int(5, 13) * 5; let z = 0; for (let k = 5; k <= n; k *= 5) z += Math.floor(n / k); return { prompt: `With how many zeros does ${n}! end?`, right: z, near: [z + 1, Math.floor(n / 10), z + 3], fact: 'Count how often 5 is a factor. There are always enough twos.' }; },
    (r) => { const b = [2, 3, 7, 8][r.int(0, 4)]!; const e = r.int(20, 100); const cyc = [1, 2, 3, 4].map((k) => b ** k % 10); const d = cyc[(e - 1) % 4]!; return { prompt: `What is the last digit of ${b} to the power of ${e}?`, right: d, near: [...cyc.filter((x) => x !== d)], fact: `The last digits go round: ${cyc.join(', ')}.` }; },
    (r) => { const p = [10, 20, 50][r.int(0, 3)]!; return { prompt: `A price goes up by ${p}% and then down by ${p}%. How does it compare with before?`, right: `${(p * p) / 100}% lower`, near: ['Just the same', `${(p * p) / 100}% higher`, `${p}% lower`], fact: 'The second change is taken from the larger price.' }; },
    (r) => { const [n, k] = [r.int(6, 11), r.int(2, 4)]; const c = k === 2 ? (n * (n - 1)) / 2 : (n * (n - 1) * (n - 2)) / 6; return { prompt: `In how many ways can you choose ${k} out of ${n} friends?`, right: c, near: [k === 2 ? n * (n - 1) : n * (n - 1) * (n - 2), c + n, c - k], fact: 'The order in which you choose them does not matter.' }; },
    (r) => { const a = r.int(2, 6); const e = r.int(2, 5); return { prompt: `If log to the base ${a} of x is ${e}, what is x?`, right: a ** e, near: [a * e === a ** e ? a * e + 1 : a * e, e ** a === a ** e ? e ** a + a : e ** a, a ** e + a], fact: `${a} to the power of ${e} is ${a ** e}.` }; },
  ],
};

export function makeMaths(level: 1 | 2 | 3 | 4, rng: RandomSource, id: string): QuizQuestion {
  const makers = MAKERS[level];
  for (;;) {
    const m = makers[rng.int(0, makers.length)]!(rng);
    const options = [...new Set([m.right, ...(m.near ?? [])].map(show))];
    // Two of the wrong answers fell together, or on the right one: fill up with numbers close by
    for (let k = 3; options.length < 4 && typeof m.right === 'number' && k < 40; k++) { const v = show(m.right + (k % 2 ? k : -k)); if (!options.includes(v)) options.push(v); }
    if (options.length < 4) continue;
    return { id, category: 'maths', level, prompt: m.prompt, options: options.slice(0, 4) as QuizQuestion['options'], correctIndex: 0, fact: m.fact };
  }
}
