import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { KeyHint } from './KeyHint';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  keyHint?: string;
  children: ReactNode;
};

const styles = {
  primary: 'bg-lacquer-700 text-on-accent hover:bg-lacquer-800 active:bg-lacquer-800 border border-lacquer-700',
  secondary: 'bg-paper-50 text-ink-900 border border-gold-500 hover:bg-paper-100',
  ghost: 'bg-transparent text-ink-700 border border-transparent hover:bg-paper-100 hover:text-ink-900',
};

export function Button({ variant = 'primary', keyHint, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 rounded-sm px-4 py-2 text-base font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:border-paper-200 disabled:bg-paper-200 disabled:text-ink-500 ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
      {keyHint && <KeyHint k={keyHint} onDark={variant === 'primary'} />}
    </button>
  );
}
