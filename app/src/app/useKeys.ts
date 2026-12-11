import { useEffect, useRef } from 'react';

/** True when typing in a field, so single-key shortcuts don't fire. */
export function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t || (t as HTMLInputElement).disabled) return false;
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
}

/** Bind single keys (by `e.key`, case-insensitive) while mounted. Handlers read the latest closure. */
export function useKeys(map: Record<string, (e: KeyboardEvent) => void>, opts: { allowInInputs?: string[] } = {}) {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (isTyping(e) && !opts.allowInInputs?.includes(k)) return;
      // A focused button already activates on Space/Enter; handling it here too would act twice.
      if ((k === ' ' || k === 'Enter') && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return;
      const fn = ref.current[k];
      if (fn) {
        e.preventDefault();
        fn(e);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
