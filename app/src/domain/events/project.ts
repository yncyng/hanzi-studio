/**
 * The projection reducer: folds one event into the projection state. Pure and deterministic — the same
 * events in the same (ts, id) order always produce the same state (SPEC §5.3, §6.3). The incremental path
 * (events.append) and rebuildProjections() both use it, so they cannot drift apart.
 */
import { studyDay } from '../studyDay';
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

export function applyEvent(s: ProjectionState, e: AppEvent, ctx: ProjectCtx = {}, t = new Touched()): Touched {
  const custom = ctx.handlers?.[e.type];
  if (custom) {
    custom(s, e, t);
    return t;
  }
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
      if (key) {
        const st = (s.toneStats[key] ??= { key, recent: [] });
        st.recent = [...st.recent, e.payload.correct].slice(-TONE_WINDOW);
        t.add('toneStats', key);
      }
      break;
    }
    default:
      // review, review.override, card.unlock, items.markKnown, content.migrate: handled via ctx (SRS, M5).
      break;
  }
  return t;
}

/** Full replay from an empty state, in (ts, id) order. */
export function replay(events: AppEvent[], init: ProjectionState, ctx: ProjectCtx = {}): ProjectionState {
  for (const e of [...events].sort(compareEvents)) applyEvent(init, e, ctx);
  return init;
}
