/** 米字格 guide, used only under writing areas (§17.3). */
export function RiceGrid({ size }: { size: number }) {
  const dash = { stroke: 'var(--gold-300)', strokeWidth: 1, strokeDasharray: '6 6' };
  return (
    <svg width={size} height={size} className="pointer-events-none absolute inset-0" aria-hidden>
      <rect x="0.5" y="0.5" width={size - 1} height={size - 1} fill="none" stroke="var(--gold-500)" />
      <line x1="0" y1={size / 2} x2={size} y2={size / 2} {...dash} />
      <line x1={size / 2} y1="0" x2={size / 2} y2={size} {...dash} />
      <line x1="0" y1="0" x2={size} y2={size} {...dash} />
      <line x1={size} y1="0" x2="0" y2={size} {...dash} />
    </svg>
  );
}
