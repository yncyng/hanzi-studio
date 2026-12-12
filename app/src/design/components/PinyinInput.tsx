import { useEffect, useRef, type KeyboardEvent } from 'react';
import { displayFromRaw, PINYIN_KEY } from '../../domain/pinyin/input';

/**
 * The field keeps the raw typed text (letters + tone digits) and shows it with tone marks live (§11.3).
 * Editing is append/backspace only, so the shown and raw text never drift apart.
 */
export function PinyinInput({
  value,
  onChange,
  onSubmit,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (raw: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // Once answered, hand the keyboard back to the screen (Space continues).
  useEffect(() => {
    if (disabled) ref.current?.blur();
  }, [disabled]);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || disabled) return;
    // Keys typed here belong to the field: keep them from reaching the screen-level shortcuts (except Esc, which pauses).
    if (e.key !== 'Escape') e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      onChange(value.slice(0, -1));
    } else if (PINYIN_KEY.test(e.key)) {
      e.preventDefault();
      onChange(value + e.key.toLowerCase());
    } else if (e.key.length === 1) {
      e.preventDefault();
    }
  };
  return (
    <input
      ref={ref}
      aria-label="Pinyin with tone numbers"
      value={displayFromRaw(value)}
      onKeyDown={onKeyDown}
      onChange={() => {}}
      onPaste={(e) => {
        e.preventDefault();
        onChange(
          value +
            e.clipboardData
              .getData('text')
              .replace(/[^a-zA-Z0-5:' ]/g, '')
              .toLowerCase(),
        );
      }}
      disabled={disabled}
      autoFocus={autoFocus}
      spellCheck={false}
      autoComplete="off"
      className="w-full rounded-sm border border-gold-500 bg-paper-50 px-4 py-3 text-center text-2xl tracking-wide text-ink-900 outline-none focus:border-lacquer-700 disabled:bg-paper-100"
      placeholder="ni3hao3"
    />
  );
}
