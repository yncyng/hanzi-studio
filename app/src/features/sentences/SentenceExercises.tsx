import { useEffect } from 'react';
import type { Lesson } from '../../domain/content/types';

/** Lesson step 5 (sentence exercises) lands in M9; until then the step passes straight through. */
export function SentenceStep({ onDone }: { lesson: Lesson; onDone: () => void }) {
  useEffect(onDone, [onDone]);
  return null;
}
