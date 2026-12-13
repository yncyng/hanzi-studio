export function KeyHint({ k, onDark = false }: { k: string; onDark?: boolean }) {
  return (
    <kbd
      aria-label={`key ${k}`}
      className={`inline-block min-w-5 rounded-sm border px-1 text-center font-sans text-xs leading-5 ${
        onDark ? 'border-on-accent/60 text-on-accent' : 'border-gold-500 bg-paper-50 text-ink-700'
      }`}
    >
      {k}
    </kbd>
  );
}
