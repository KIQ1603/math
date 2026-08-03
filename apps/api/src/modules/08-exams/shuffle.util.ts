import * as crypto from 'crypto';

/** Fisher-Yates using crypto randomness — used for question/option order and matrix sampling. */
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Random sample of `count` items without replacement. */
export function sample<T>(items: T[], count: number): T[] {
  return shuffle(items).slice(0, count);
}
