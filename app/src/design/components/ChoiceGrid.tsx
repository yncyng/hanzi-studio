import type { ReactNode } from 'react';
import { KeyHint } from './KeyHint';

export type ChoiceState = 'idle' | 'correct' | 'wrong' | 'dim';

/** Options numbered 1..n; pressing the digit picks (the parent handles the key, see useKeys). */
export function ChoiceGrid({
  options,
  states,
  onPick,
  columns = 3,
}: {
  options: ReactNode[];
  states?: ChoiceState[];
  onPick: (i: number) => void;
  columns?: number;
}) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map((o, i) => {
        const s = states?.[i] ?? 'idle';
        const cls =
          s === 'correct'
            ? 'border-jade-600 bg-paper-100 ring-2 ring-jade-600'
            : s === 'wrong'
              ? 'border-umber-600 bg-paper-100 ring-2 ring-umber-600'
              : s === 'dim'
                ? 'border-paper-200 opacity-60'
                : 'border-gold-500 hover:bg-paper-100';
        return (
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            disabled={s !== 'idle'}
            className={`relative flex min-h-24 items-center justify-center rounded-md border bg-paper-50 p-4 ${cls}`}
          >
            <span className="absolute left-2 top-2">
              <KeyHint k={String(i + 1)} />
            </span>
            {s === 'correct' && (
              <span className="absolute right-2 top-2 text-jade-600" aria-label="correct">
                ✓
              </span>
            )}
            {s === 'wrong' && (
              <span className="absolute right-2 top-2 text-umber-600" aria-label="wrong">
                ✕
              </span>
            )}
            {o}
          </button>
        );
      })}
    </div>
  );
}
