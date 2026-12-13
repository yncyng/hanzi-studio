import type { ReactNode } from 'react';

/** Slides up from the bottom. Wrong is umber with ✕ and text, never red (§17.1). */
export function FeedbackBar({
  kind,
  title,
  children,
}: {
  kind: 'correct' | 'wrong';
  title: string;
  children?: ReactNode;
}) {
  const ok = kind === 'correct';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 bottom-0 z-40 border-t-2 bg-paper-100 px-10 py-5 ${ok ? 'border-jade-600' : 'border-umber-600'}`}
      style={{ animation: 'slide-up 200ms var(--ease-out)' }}
    >
      <div className="mx-auto flex max-w-[1200px] items-center gap-6">
        <span
          aria-hidden
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-on-accent ${ok ? 'bg-jade-600' : 'bg-umber-600'}`}
        >
          {ok ? '✓' : '✕'}
        </span>
        <div className="flex-1">
          <div className={`text-lg font-semibold ${ok ? 'text-jade-600' : 'text-umber-600'}`}>{title}</div>
        </div>
        <div className="flex items-center gap-3">{children}</div>
      </div>
    </div>
  );
}
