import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Content } from '../domain/content/types';
import type { ProjectionState } from '../domain/events/types';
import { studyDay } from '../domain/studyDay';
import { runDailyBackup, type BackupResult } from '../data/backup';
import { loadContent, CONTENT_VERSION } from '../data/content';
import { HanziDb } from '../data/db';
import { EventStore } from '../data/events';
import { buildCtx } from '../data/ctx';
import { Banner } from '../design/components/Banner';
import { Button } from '../design/components/Button';
import { useActivityTracker } from './activity';

export const APP_ORIGIN = 'http://localhost:5317';

type Booted = { content: Content; store: EventStore };
type AppData = Booted & {
  backup: BackupResult | 'pending';
  persisted: boolean | null;
  /** Write the daily backup; `force` rewrites today's file (used when a lesson or session ends). */
  backUp: (force?: boolean) => void;
};

const BACKUP_CHECK_MS = 60_000;

const Ctx = createContext<AppData | null>(null);

async function deviceId(db: HanziDb): Promise<string> {
  const row = await db.meta.get('deviceId');
  if (row) return row.value as string;
  const id = crypto.randomUUID();
  await db.meta.put({ key: 'deviceId', value: id });
  return id;
}

async function boot(): Promise<Booted> {
  const db = new HanziDb();
  const [content, dev] = await Promise.all([loadContent(), deviceId(db)]);
  const ctx = await buildCtx(content);
  const store = new EventStore(db, dev, CONTENT_VERSION, ctx);
  await store.load();
  return { content, store };
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Booted | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backup, setBackup] = useState<BackupResult | 'pending'>('pending');
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useActivityTracker(data?.store ?? null);

  useEffect(() => {
    boot().then(setData, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    navigator.storage?.persisted?.().then(async (p) => {
      // §16.2: ask once on first run; the status shows in Settings.
      setPersisted(p || (await navigator.storage.persist?.()) || false);
    });
  }, []);

  useEffect(() => {
    // Dev/test hook (localStorage hs.dev = 1): lets e2e tests seed and read state.
    if (data && localStorage.getItem('hs.dev') === '1') (window as unknown as { __hanzi: unknown }).__hanzi = data;
  }, [data]);

  const backUp = useCallback(
    (force = false) => {
      if (!data) return;
      const now = Date.now();
      runDailyBackup(data.store, studyDay(now, -new Date(now).getTimezoneOffset()), { force }).then(setBackup, () =>
        setBackup('needs-permission'),
      );
    },
    [data],
  );

  // At start, then every minute so a new study day is noticed while the app stays open (no-op once today is done).
  useEffect(() => {
    backUp();
    const id = setInterval(backUp, BACKUP_CHECK_MS);
    return () => clearInterval(id);
  }, [backUp]);

  if (error)
    return (
      <div role="alert" className="m-10 rounded-md border border-lacquer-800 bg-lacquer-700 p-6 text-on-accent">
        <div className="text-lg font-semibold">Hanzi Studio couldn’t start</div>
        <div className="mt-1">{error}</div>
      </div>
    );
  if (!data) return <div className="p-10 text-ink-700">Loading…</div>;
  return (
    <Ctx.Provider value={{ ...data, backup, persisted, backUp }}>
      <SaveErrorBanner />
      <ThemeSync />
      {children}
    </Ctx.Provider>
  );
}

export type Theme = 'light' | 'dark' | 'system';

/** v2-M3: puts the theme on <html>. The localStorage copy lets index.html apply it before the data loads. */
function ThemeSync() {
  const theme = useSetting<Theme>('theme', 'light');
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = t;
      localStorage.setItem('hs.theme', t);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  return null;
}

/** Above every screen, because lessons and sessions are full-screen. */
function SaveErrorBanner() {
  const { store } = useApp();
  useProjection();
  if (!store.saveError) return null;
  return (
    // Clear of the Pause button (top right) and the feedback bar (bottom edge).
    <div className="fixed bottom-24 left-4 z-50 max-w-sm">
      <Banner kind="error" title="Your last answer wasn’t saved">
        <p>Free some space, then open the lesson or card again. ({store.saveError})</p>
        <Button variant="secondary" className="mt-3" onClick={() => store.dismissSaveError()}>
          Dismiss
        </Button>
      </Banner>
    </div>
  );
}

export function useApp(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppDataProvider');
  return v;
}

/** The live projection state; re-renders on every append/rebuild. */
export function useProjection(): ProjectionState {
  const { store } = useApp();
  useSyncExternalStore(
    (f) => store.subscribe(f),
    () => store.version,
  );
  return store.state;
}

export function useSetting<T>(key: string, fallback: T): T {
  const s = useProjection();
  return (s.settings[key]?.value as T | undefined) ?? fallback;
}
