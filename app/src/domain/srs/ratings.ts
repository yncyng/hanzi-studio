/** Rating maps for the automatic graders (SPEC §7.3). Easy (4) only ever comes from an override. */
import type { Rating } from '../events/types';

export const READING_SLOW_MS = 15_000;
export const LISTENING_SLOW_MS = 10_000;

export function readingRating(allCorrect: boolean, responseMs: number): Rating {
  if (!allCorrect) return 1;
  return responseMs > READING_SLOW_MS ? 2 : 3;
}

export function listeningRating(correct: boolean, responseMs: number): Rating {
  if (!correct) return 1;
  return responseMs > LISTENING_SLOW_MS ? 2 : 3;
}

export function writingRating(mistakes: number, hintUsed: boolean): Rating {
  if (hintUsed || mistakes >= 3) return 1;
  return mistakes >= 1 ? 2 : 3;
}

/** Self-graded meaning / trad-reading: 1 Forgot, 2 Got it, 3 Easy (keys) → Again / Good / Easy. */
export function selfRating(choice: 'forgot' | 'got' | 'easy'): Rating {
  return choice === 'forgot' ? 1 : choice === 'got' ? 3 : 4;
}

/** "I knew that" turns an automatic Again into Good (one per review). */
export const OVERRIDE_RATING: Rating = 3;
