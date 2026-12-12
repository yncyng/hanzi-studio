import { useApp } from '../../app/AppData';
import type { Character } from '../../domain/content/types';

/** Strokes, components and etymology hint for a character (§9.1). */
export function CharFacts({ char }: { char: Character }) {
  const { content } = useApp();
  const e = char.etymology;
  const parts = [...char.decomposition].filter((c) => content.charByHanzi.has(c) && c !== char.char);
  return (
    <div className="text-sm text-ink-900">
      <div className="text-ink-700">
        {char.strokeCount} strokes · radical {char.radical}
      </div>
      {parts.length > 0 && (
        <div>
          Parts: <span className="font-hanzi">{parts.join(' + ')}</span>
        </div>
      )}
      {e?.hint && (
        <div className="mt-1 max-w-[260px] text-ink-700">
          {e.type}: {e.hint}
        </div>
      )}
      {e?.semantic && (
        <div className="text-ink-700">
          meaning part <span className="font-hanzi">{e.semantic}</span>
          {e.phonetic && (
            <>
              {' '}
              · sound part <span className="font-hanzi">{e.phonetic}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
