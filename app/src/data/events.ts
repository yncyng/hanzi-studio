/**
 * The only write path for user data (SPEC §5.3): append() writes the event and updates the touched
 * projection rows in one transaction. The in-memory state mirrors the projection tables for fast reads.
 */
import { uuidv7 } from '../domain/ids';
import { applyEvent, compareEvents, type ProjectCtx, replay, Touched } from '../domain/events/project';
import {
  type AppEvent,
  emptyState,
  type EventDraft,
  PROJECTION_TABLES,
  type ProjectionState,
} from '../domain/events/types';
import { type HanziDb, PROJECTION_KEYS } from './db';

type Listener = () => void;

/**
 * A new state whose rows can be changed without touching the old one, so a failed save changes nothing. Values
 * inside a row are shared: handlers replace them, never change them in place (replay.test.ts freezes them to check).
 */
function copyRows(s: ProjectionState): ProjectionState {
  const next = emptyState();
  for (const table of PROJECTION_TABLES)
    for (const [k, row] of Object.entries(s[table])) (next[table] as Record<string, object>)[k] = { ...row };
  return next;
}

export class EventStore {
  state: ProjectionState = emptyState();
  version = 0; // bumps on every change, for React subscriptions
  /** Why a save failed. Stays set until dismissed: later saves may work, but that answer still has to be redone. */
  saveError: string | null = null;
  private lastTs = 0;
  private listeners = new Set<Listener>();
  private tail: Promise<unknown> = Promise.resolve();

  constructor(
    readonly db: HanziDb,
    readonly deviceId: string,
    readonly contentVersion: number,
    public ctx: ProjectCtx = {},
    private now: () => number = () => Date.now(),
  ) {}

  /** Load the projection tables into memory (fast start; no replay). */
  async load() {
    const s = emptyState();
    for (const table of PROJECTION_TABLES) {
      const rows = (await this.db.table(table).toArray()) as { [k: string]: unknown }[];
      const key = PROJECTION_KEYS[table];
      for (const r of rows) (s[table] as Record<string, unknown>)[r[key] as string] = r;
    }
    this.state = s;
    const last = await this.db.events.orderBy('ts').last();
    this.lastTs = last?.ts ?? 0;
    this.emit();
  }

  makeEvent(draft: EventDraft): AppEvent {
    // Strictly increasing ts keeps append order equal to (ts, id) replay order, even within one batch
    // and even if the clock steps back.
    const ts = Math.max(this.now(), this.lastTs + 1);
    this.lastTs = ts;
    const rnd = crypto.getRandomValues(new Uint8Array(10));
    return {
      id: uuidv7(ts, rnd),
      ts,
      tzOffsetMin: -new Date(ts).getTimezoneOffset(),
      deviceId: this.deviceId,
      contentVersion: this.contentVersion,
      ...draft,
    } as AppEvent;
  }

  /** One write at a time: each starts from the state the previous one left. A failed write doesn't block the next. */
  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.tail.then(job);
    this.tail = run.catch(() => {});
    return run;
  }

  append(...drafts: EventDraft[]): Promise<AppEvent[]> {
    return this.enqueue(() =>
      this.write(drafts).catch((e: unknown) => {
        this.saveError = e instanceof Error ? e.message : String(e);
        this.emit();
        throw e;
      }),
    );
  }

  private async write(drafts: EventDraft[]): Promise<AppEvent[]> {
    const events = drafts.map((d) => this.makeEvent(d));
    const next = copyRows(this.state);
    const touched = new Touched();
    for (const e of events) applyEvent(next, e, this.ctx, touched);
    await this.db.transaction('rw', [this.db.events, ...PROJECTION_TABLES.map((t) => this.db.table(t))], async () => {
      await this.db.events.bulkAdd(events);
      for (const [table, keys] of touched.keys) {
        const rows = [...keys].map((k) => (next[table] as Record<string, unknown>)[k]).filter(Boolean);
        const gone = [...keys].filter((k) => !(next[table] as Record<string, unknown>)[k]);
        if (rows.length) await this.db.table(table).bulkPut(rows);
        if (gone.length) await this.db.table(table).bulkDelete(gone);
      }
    });
    this.state = next;
    this.emit();
    return events;
  }

  /** Clear every projection and replay `events` in (ts, id) order (SPEC §6.3 rebuild rule). */
  rebuild(): Promise<void> {
    return this.enqueue(() => this.replayAll());
  }

  private async replayAll() {
    const events = (await this.db.events.toArray()).sort(compareEvents);
    const s = replay(events, emptyState(), this.ctx);
    await this.db.transaction(
      'rw',
      PROJECTION_TABLES.map((t) => this.db.table(t)),
      async () => {
        for (const table of PROJECTION_TABLES) {
          await this.db.table(table).clear();
          await this.db.table(table).bulkPut(Object.values(s[table]));
        }
      },
    );
    this.state = s;
    this.lastTs = events.at(-1)?.ts ?? 0;
    this.emit();
  }

  dismissSaveError() {
    this.saveError = null;
    this.emit();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private emit() {
    this.version++;
    this.listeners.forEach((f) => f());
  }
}
