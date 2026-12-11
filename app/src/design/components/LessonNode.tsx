export type LessonState = 'locked' | 'available' | 'completed' | 'weak';

const marker: Record<LessonState, string> = {
  locked: 'border-paper-200 text-ink-500',
  available: 'border-lacquer-700 text-lacquer-700',
  completed: 'border-gold-500 bg-gold-300 text-ink-900',
  weak: 'border-gold-500 bg-gold-300 text-ink-900',
};

const stateText: Record<LessonState, string> = {
  locked: 'Locked',
  available: 'Available',
  completed: 'Completed',
  weak: 'Has weak items',
};

export function LessonNode({
  index,
  title,
  state,
  preview,
  onOpen,
}: {
  index: number;
  title: string;
  state: LessonState;
  preview?: string;
  onOpen?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={state === 'locked'}
      onClick={onOpen}
      className="flex w-full items-center gap-4 border-b border-paper-200 py-3 text-left hover:bg-paper-100 disabled:cursor-default disabled:hover:bg-transparent"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border text-sm tabular-nums ${marker[state]}`}
      >
        {index}
      </span>
      <span className="flex-1">
        <span className={`block ${state === 'locked' ? 'text-ink-500' : 'text-ink-900'}`}>{title}</span>
        {preview && <span className="block font-hanzi text-sm text-ink-700">{preview}</span>}
      </span>
      <span className="text-sm text-ink-700">
        {state === 'weak' && (
          <span aria-hidden className="mr-1 text-umber-600">
            ●
          </span>
        )}
        {stateText[state]}
      </span>
    </button>
  );
}
