export function KeyHint({ k, onDark = false }: { k: string; onDark?: boolean }) {
  return (
    <kbd
      aria-label={`key ${k}`}
      className={`inline-block min-w-5 rounded-sm border px-1 text-center font-sans text-xs leading-5 ${
        onDark ? 'border-paper-50/60 text-paper-50' : 'border-gold-500 bg-paper-50 text-ink-700'
      }`}
    >
      {k}
    </kbd>
  );
}
