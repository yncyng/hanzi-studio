import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { isTyping } from './useKeys';
import { APP_ORIGIN, useApp } from './AppData';
import { Banner } from '../design/components/Banner';

const NAV = [
  { to: '/', label: 'Today', key: 't' },
  { to: '/path', label: 'Path', key: 'p' },
  { to: '/practice', label: 'Practice' },
  { to: '/library', label: 'Library', key: 'l' },
  { to: '/stats', label: 'Stats', key: 's' },
  { to: '/settings', label: 'Settings' },
];

/** `G` then T/P/L/S navigates (§17.5). */
function useGoKeys() {
  const nav = useNavigate();
  const armed = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'g') {
        armed.current = e.timeStamp;
        return;
      }
      if (e.timeStamp - armed.current < 1500) {
        const item = NAV.find((n) => n.key === k);
        if (item) nav(item.to);
        armed.current = 0;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);
}

export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-lacquer-700 font-hanzi text-2xl text-on-accent">
        学
      </span>
      <span className="leading-tight">
        <span className="block font-hanzi text-lg text-ink-900">Hanzi Studio</span>
        <span className="block text-xs tracking-[0.2em] text-ink-700">汉字工作室</span>
      </span>
    </div>
  );
}

/** §16.1: data lives at one origin; anywhere else it looks like it vanished. §16.2: storage persistence. */
function GlobalBanners() {
  const { persisted, backup } = useApp();
  const wrongOrigin = location.origin !== APP_ORIGIN && !import.meta.env.DEV;
  return (
    <div className="mb-6 flex flex-col gap-3 empty:hidden">
      {wrongOrigin && (
        <Banner kind="error" title={`Wrong address: ${location.origin}`}>
          Your progress lives at {APP_ORIGIN}. Open the app there (or from the Start menu).
        </Banner>
      )}
      {persisted === false && (
        <Banner kind="warning" title="Storage is not persistent">
          Edge may clear your progress under storage pressure. Settings → Setup explains how to fix it.
        </Banner>
      )}
      {backup === 'needs-permission' && (
        <Banner kind="info" title="Today’s backup is waiting">
          Open Settings → Data and press “Back up now”.
        </Banner>
      )}
    </div>
  );
}

export function Layout() {
  useGoKeys();
  return (
    <div className="flex min-h-screen min-w-[1280px]">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-gold-500 bg-paper-50 px-5 py-6">
        <BrandMark />
        <hr className="rule-gold my-6" />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-sm px-3 py-2 text-base ${
                  isActive
                    ? 'bg-lacquer-50 font-semibold text-lacquer-700'
                    : 'text-ink-700 hover:bg-paper-100 hover:text-ink-900'
                }`
              }
            >
              {n.label}
              {n.key && <span className="text-xs text-ink-500">G {n.key.toUpperCase()}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 px-12 py-10">
        <div className="mx-auto max-w-[1200px]">
          <GlobalBanners />
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      {eyebrow && <div className="label-caps">{eyebrow}</div>}
      <h1 className="mt-1 font-hanzi text-3xl text-ink-900">{title}</h1>
      {children}
      <hr className="rule-gold mt-6" />
    </header>
  );
}
