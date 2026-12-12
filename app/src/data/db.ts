import Dexie, { type EntityTable } from 'dexie';
import type {
  AppEvent,
  CardRow,
  DailyStat,
  LastReview,
  LessonProgress,
  SettingRow,
  ToneStat,
  WeakItem,
} from '../domain/events/types';

export type MetaKey =
  'deviceId' | 'backupDirHandle' | 'lastBackupDay' | 'schemaVersion' | 'contentVersion' | 'persistAsked';
export type MetaRow = { key: MetaKey; value: unknown };

/** IndexedDB schema (SPEC §6.3). `events` is the source of truth; every other table is a rebuildable projection. */
export class HanziDb extends Dexie {
  events!: EntityTable<AppEvent, 'id'>;
  cards!: EntityTable<CardRow, 'id'>;
  dailyStats!: EntityTable<DailyStat, 'studyDay'>;
  toneStats!: EntityTable<ToneStat, 'key'>;
  weakItems!: EntityTable<WeakItem, 'itemId'>;
  lessonProgress!: EntityTable<LessonProgress, 'lessonId'>;
  settings!: EntityTable<SettingRow, 'key'>;
  lastReviews!: EntityTable<LastReview, 'cardId'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor(name = 'hanzi-studio') {
    super(name);
    // Migrations only ever add tables or indexes; `events` is never modified (ROADMAP standing rule 3).
    this.version(1).stores({
      events: 'id, ts, type, [type+ts]',
      cards: 'id, facet, itemId, fsrs.due, [facet+fsrs.due]',
      dailyStats: 'studyDay',
      toneStats: 'key',
      weakItems: 'itemId',
      lessonProgress: 'lessonId',
      settings: 'key',
      lastReviews: 'cardId',
      meta: 'key',
    });
  }
}

export const PROJECTION_KEYS = {
  cards: 'id',
  dailyStats: 'studyDay',
  toneStats: 'key',
  weakItems: 'itemId',
  lessonProgress: 'lessonId',
  settings: 'key',
  lastReviews: 'cardId',
} as const;
