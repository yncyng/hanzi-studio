import { KeyHint } from './KeyHint';

/** Word-bank tiles: `placed` holds tile indices in answer order. */
export function TileBank({
  tiles,
  placed,
  onPlace,
  onRemoveLast,
}: {
  tiles: string[];
  placed: number[];
  onPlace: (i: number) => void;
  onRemoveLast: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div
        role="group"
        aria-label="Your answer"
        className="flex min-h-20 flex-wrap items-center gap-2 border-b border-gold-500 pb-3"
      >
        {placed.map((t, i) => (
          <button
            key={i}
            type="button"
            onClick={i === placed.length - 1 ? onRemoveLast : undefined}
            className="rounded-sm border border-ink-700 bg-paper-50 px-3 py-2 font-hanzi text-2xl text-ink-900"
          >
            {tiles[t]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {tiles.map((t, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used}
              onClick={() => onPlace(i)}
              className="flex items-center gap-2 rounded-sm border border-gold-500 bg-paper-100 px-3 py-2 font-hanzi text-2xl text-ink-900 hover:bg-paper-200 disabled:border-paper-200 disabled:bg-paper-50 disabled:text-paper-200"
            >
              <KeyHint k={String(i + 1)} />
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}
