export function ModeBadge({ region }: { region: 'global' | 'taiwan' }) {
  return (
    <span className="inline-block rounded-sm border border-gold-500 px-1.5 text-xs font-semibold tracking-wider text-ink-700">
      {region === 'taiwan' ? 'TW' : 'CN'}
    </span>
  );
}
