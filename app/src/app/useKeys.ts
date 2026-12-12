import { useEffect, useRef } from 'react';

/** True when typing in a field, so single-key shortcuts don't fire. */
export function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t || (t as HTMLInputElement).disabled) return false;
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
}

/** Bind single keys (by `e.key`, case-insensitive) while mounted. Handlers read the latest closure. */
export function useKeys(map: Record<string, (e: KeyboardEvent) => void>) {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // Esc still pauses from a text field, unless it is cancelling a Chinese-keyboard (IME) entry.
      if (isTyping(e) && (k !== 'Escape' || e.isComposing)) return;
      // A focused button already activates on Space/Enter; handling it here too would act twice. A disabled one
      // (a tile just placed with the mouse keeps the focus) does nothing, so the key is ours.
      const t = e.target as HTMLButtonElement | null;
      if ((k === ' ' || k === 'Enter') && t?.tagName === 'BUTTON' && !t.disabled) return;
      const fn = ref.current[k];
      if (fn) {
        e.preventDefault(); // also for repeats, or a held Space would scroll the page
        if (!e.repeat) fn(e);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
