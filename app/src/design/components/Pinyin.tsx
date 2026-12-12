import { markSyllable, splitNumbered } from '../../domain/pinyin/marks';

export type PronDisplay = 'pinyin' | 'both' | 'zhuyin';

/** Pinyin in tone colours; colour is never the only signal because marks are always shown (§11.2). */
export function Pinyin({
  numbered,
  zhuyin,
  display = 'pinyin',
  toneColors = true,
  className = 'text-xl',
}: {
  numbered: string;
  zhuyin?: string;
  display?: PronDisplay;
  toneColors?: boolean;
  className?: string;
}) {
  const syls = splitNumbered(numbered);
  const zy = zhuyin?.split(/\s+/) ?? [];
  const showPy = display !== 'zhuyin' || !zhuyin;
  const showZy = display !== 'pinyin' && !!zhuyin;
  return (
    <span className={`inline-flex flex-col ${className}`}>
      {showPy && (
        <span>
          {syls.map((s, i) => (
            <span
              key={i}
              style={toneColors ? { color: `var(--tone-${s.tone})` } : undefined}
              className={toneColors ? '' : 'text-ink-700'}
            >
              {markSyllable(s)}
              {i < syls.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      )}
      {showZy && (
        <span className={showPy ? 'text-[0.7em] text-ink-700' : ''} lang="zh-TW">
          {zy.map((z, i) => (
            <span key={i} style={toneColors && syls[i] ? { color: `var(--tone-${syls[i]!.tone})` } : undefined}>
              {z}
              {i < zy.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
