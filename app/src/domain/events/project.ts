/**
 * The projection reducer: folds one event into the projection state. Pure and deterministic — the same
 * events in the same (ts, id) order always produce the same state (SPEC §5.3, §6.3). The incremental path
 * (events.append) and rebuildProjections() both use it, so they cannot drift apart.
 */
import { recordTone, singleKey } from '../remediation/weak';
import { SYMBOL_WINDOW, symbolKey } from '../zhuyin/zhuyin';
import { studyDay, studyDayEnd } from '../studyDay';
import type { AppEvent, DailyStat, ProjectionState, ProjectionTable } from './types';

/** Extension points for handlers that need content or the scheduler (added by later milestones). */
export type ProjectCtx = {
  handlers?: Partial<Record<AppEvent['type'], (s: ProjectionState, e: AppEvent, t: Touched) => void>>;
};

/** Records which rows changed, so the incremental path writes only those. */
export class Touched {
  readonly keys = new Map<ProjectionTable, Set<string>>();
  add(table: ProjectionTable, key: string) {
    let s = this.keys.get(table);
    if (!s) this.keys.set(table, (s = new Set()));
    s.add(key);
  }
}

export const TONE_WINDOW = 40;

export function dailyStat(s: ProjectionState, day: string, t: Touched): DailyStat {
  t.add('dailyStats', day);
  return (s.dailyStats[day] ??= {
    studyDay: day,
    activeMs: 0,
    reviews: 0,
    newCards: 0,
    dueAtStart: 0,
    dueCleared: false,
    streakCredit: false,
  });
}

export function eventDay(e: AppEvent): string {
  return studyDay(e.ts, e.tzOffsetMin);
}

/** Events sort by (ts, id): the replay order. */
export function compareEvents(a: AppEvent, b: AppEvent): number {
  return a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export const STREAK_ACTIVE_MS = 30 * 60_000;

/**
 * The first event of a study day opens its row and records which cards were due at the day’s start
 * (04:00 local), so the day can later count as “due cleared” (§14).
 */
function openDay(s: ProjectionState, e: AppEvent, t: Touched) {
  const day = eventDay(e);
  if (s.dailyStats[day]) return;
  const start = studyDayEnd(e.ts, e.tzOffsetMin) - 86_400_000;
  const pending = Object.values(s.cards)
    .filter((c) => !c.suspended && c.fsrs.due <= start)
    .map((c) => c.id);
  const d = dailyStat(s, day, t);
  d.dueAtStart = pending.length;
  d.pendingDue = pending;
}

/** Bookkeeping that every event shares: day credit, practice counts. Runs after the event’s handler. */
function closeEvent(s: ProjectionState, e: AppEvent, t: Touched) {
  const day = eventDay(e);
  const d = s.dailyStats[day]!;
  const pending = e.type === 'review' ? (d.pendingDue?.indexOf(e.payload.cardId) ?? -1) : -1;
  if (pending >= 0) {
    d.pendingDue = d.pendingDue!.toSpliced(pending, 1);
    if (d.pendingDue.length === 0) d.dueCleared = true;
  }
  if (e.type === 'practice.attempt')
    d.practice = { ...d.practice, [e.payload.kind]: (d.practice?.[e.payload.kind] ?? 0) + 1 };
  if (e.type === 'lesson.complete') d.lessonsCompleted = (d.lessonsCompleted ?? 0) + 1;
  // Credit: every card due at the start was reviewed, or ≥ 30 active minutes; a day with nothing due
  // earns it with any review.
  d.streakCredit =
    (d.dueAtStart > 0 && d.dueCleared) || d.activeMs >= STREAK_ACTIVE_MS || (d.dueAtStart === 0 && d.reviews > 0);
  t.add('dailyStats', day);
}

export function applyEvent(s: ProjectionState, e: AppEvent, ctx: ProjectCtx = {}, t = new Touched()): Touched {
  openDay(s, e, t);
  const custom = ctx.handlers?.[e.type];
  if (custom) custom(s, e, t);
  else applyBase(s, e, t);
  closeEvent(s, e, t);
  return t;
}

/** The handlers that need no content or scheduler. */
export function applyBase(s: ProjectionState, e: AppEvent, t: Touched) {
  switch (e.type) {
    case 'settings.change':
      s.settings[e.payload.key] = { key: e.payload.key, value: e.payload.value };
      t.add('settings', e.payload.key);
      break;
    case 'lesson.start': {
      const p = (s.lessonProgress[e.payload.lessonId] ??= { lessonId: e.payload.lessonId });
      p.startedAt ??= e.ts;
      t.add('lessonProgress', e.payload.lessonId);
      break;
    }
    case 'lesson.complete': {
      const p = (s.lessonProgress[e.payload.lessonId] ??= { lessonId: e.payload.lessonId });
      p.startedAt ??= e.ts;
      p.completedAt ??= e.ts;
      t.add('lessonProgress', e.payload.lessonId);
      break;
    }
    case 'activity.tick':
      dailyStat(s, eventDay(e), t).activeMs += e.payload.activeMs;
      break;
    case 'card.suspend':
    case 'card.unsuspend': {
      const c = s.cards[e.payload.cardId];
      if (c) {
        c.suspended = e.type === 'card.suspend';
        t.add('cards', c.id);
      }
      break;
    }
    case 'practice.attempt': {
      // §9.4: a wrong sentence answer marks its words weak (reason `sentence`); FSRS is never touched.
      if (!e.payload.correct && e.payload.kind.startsWith('sentence'))
        for (const id of e.payload.wordIds ?? []) {
          const w = (s.weakItems[id] ??= { itemId: id, reasons: [], since: e.ts });
          if (!w.reasons.includes('sentence')) w.reasons = [...w.reasons, 'sentence'];
          w.lastTrigger = e.ts;
          w.streak = 0;
          t.add('weakItems', id);
        }
      const key = e.payload.toneKey;
      const touch = (k: string) => t.add('toneStats', k);
      const single = key && /^T(\d)>T(\d)$/.exec(key);
      if (single) {
        // A single-syllable drill: the heard tone’s accuracy, plus the heard>answered confusion count.
        recordTone(s, singleKey(Number(single[1])), single[1] === single[2], touch, TONE_WINDOW);
        recordTone(s, key!, true, touch, TONE_WINDOW);
      } else if (key) recordTone(s, key, e.payload.correct, touch, TONE_WINDOW);
      for (const [g, ok] of e.payload.symbols ?? []) recordTone(s, symbolKey(g), ok, touch, SYMBOL_WINDOW);
      break;
    }
    default:
      // review, review.override, card.unlock, items.markKnown, content.migrate: handled via ctx (SRS).
      break;
  }
}

/** Full replay from an empty state, in (ts, id) order. */
export function replay(events: AppEvent[], init: ProjectionState, ctx: ProjectCtx = {}): ProjectionState {
  for (const e of [...events].sort(compareEvents)) applyEvent(init, e, ctx);
  return init;
}
