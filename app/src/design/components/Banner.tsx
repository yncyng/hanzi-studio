import type { ReactNode } from 'react';

const kinds = {
  info: 'border-gold-500 bg-paper-100 text-ink-900',
  warning: 'border-gold-500 bg-gold-300/40 text-ink-900',
  error: 'border-lacquer-800 bg-lacquer-700 text-on-accent',
};

export function Banner({
  kind = 'info',
  title,
  children,
}: {
  kind?: keyof typeof kinds;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-md border px-5 py-3 ${kinds[kind]}`}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-1 text-sm">{children}</div>}
    </div>
  );
}
