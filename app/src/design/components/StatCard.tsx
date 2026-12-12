import type { ReactNode } from 'react';

export function StatCard({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-md border border-gold-500 bg-paper-100 px-5 py-4">
      <div className="label-caps">{label}</div>
      <div className="mt-1 text-2xl text-ink-900 tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-sm text-ink-700">{sub}</div>}
    </div>
  );
}
