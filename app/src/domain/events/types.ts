/** Event log and projection row types (SPEC §6.3). Pure types only. */

export type Facet = 'meaning' | 'reading' | 'listening' | 'writing' | 'tradReading';
export type Rating = 1 | 2 | 3 | 4;
export type Grader = 'auto' | 'self';

export type ReviewPayload = {
  cardId: string;
  rating: Rating;
  grader: Grader;
  responseMs: number;
  answer?: string;
  errorTags: string[];
  /** Reading cards: per syllable [expected tone, given tone], feeding ToneStat (§13.2). */
  tones?: [number, number][];
  /** Recorded so replay is exact (§7.1). */
  fsrsVersion?: string;
  weightsHash?: string;
};

export type PracticeKind =
  | 'sentence-bank'
  | 'sentence-fill'
  | 'sentence-trans'
  | 'tone-single'
  | 'tone-pair'
  | 'trace'
  | 'word-reading'
  | 'word-listen'
  | 'zhuyin-symbol'
  | 'zhuyin-spell'
  | 'zhuyin-type';

export type PayloadByType = {
  review: ReviewPayload;
  'review.override': { reviewEventId: string; newRating: Rating };
  'card.unlock': { cardId: string; reason: string };
  'card.suspend': { cardId: string };
  'card.unsuspend': { cardId: string };
  'lesson.start': { lessonId: string };
  'lesson.complete': { lessonId: string };
  'items.markKnown': { itemIds: string[] };
  'practice.attempt': {
    kind: PracticeKind;
    itemId: string;
    correct: boolean;
    errorTags: string[];
    responseMs: number;
    /** For tone drills: "T3>T2" (heard>answered) or "P3-3". */
    toneKey?: string;
    /** For zhuyin drills: each symbol or tone mark asked for, and whether it was right (§12.4). */
    symbols?: [string, boolean][];
    wordIds?: string[];
  };
  'activity.tick': { activeMs: number };
  'settings.change': { key: string; value: unknown };
  'content.migrate': { from: number; to: number; remap: Record<string, string> };
};

export type EventType = keyof PayloadByType;

type EventOf<T extends EventType> = {
  id: string; // UUIDv7
  ts: number; // epoch ms (UTC)
  tzOffsetMin: number; // local offset east of UTC, for study-day maths
  deviceId: string;
  contentVersion: number;
  type: T;
  payload: PayloadByType[T];
};

export type AppEvent = { [T in EventType]: EventOf<T> }[EventType];
export type EventDraft = { [T in EventType]: { type: T; payload: PayloadByType[T] } }[EventType];

/** FSRS card memory state as stored: plain JSON, times as epoch ms. */
export type FsrsCardState = {
  stability: number;
  stabilityFast: number;
  difficulty: number;
  state: 0 | 1 | 2 | 3; // New, Learning, Review, Relearning
  scheduleStatus?: string;
  due: number;
  lastReview: number | null;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
};

export type CardRow = {
  id: string; // `${facet}:${itemId}`
  facet: Facet;
  itemId: string;
  fsrs: FsrsCardState;
  unlockedAt: number;
  suspended: boolean;
  /** Times of the last few lapses (Again on a card in review), for the weak-item rule (§13.1). */
  lapseTimes?: number[];
};

export type DailyStat = {
  studyDay: string;
  activeMs: number;
  reviews: number;
  newCards: number;
  dueAtStart: number;
  dueCleared: boolean;
  streakCredit: boolean;
  /** Cards due at the start of the day that are not yet reviewed (for dueCleared). */
  pendingDue?: string[];
  /** Practice attempts that day by kind (sentence-bank, tone-single, …). */
  practice?: Record<string, number>;
  lessonsCompleted?: number;
  /** Words first taught by a lesson that day; words marked as known don't count (§8.1). */
  newWords?: number;
  /** Per facet: [Good-or-better, total] over reviews of cards in the Review state (true retention, §14). */
  retention?: Partial<Record<Facet, [number, number]>>;
};

export type ToneStat = { key: string; recent: boolean[] };
export type WeakReason = 'difficulty' | 'lapses' | 'sentence';
export type WeakItem = { itemId: string; reasons: WeakReason[]; since: number; streak?: number; lastTrigger?: number };
export type LessonProgress = { lessonId: string; startedAt?: number; completedAt?: number };
export type SettingRow = { key: string; value: unknown };

/** The last review of a card, kept so an override can re-schedule from the pre-review state. */
export type LastReview = {
  cardId: string;
  /** Study day of the review and whether it counted toward retention (so an override can fix the count). */
  day?: string;
  inRetention?: boolean;
  /** The item's weak state before the review (absent = not weak), restored by an override. */
  weakBefore?: WeakItem;
  /** The review's tone observations, taken back by an override. */
  tones?: [number, number][];
  eventId: string;
  before: FsrsCardState;
  rating: Rating;
  ts: number;
  overridden: boolean;
};

export type ProjectionState = {
  cards: Record<string, CardRow>;
  dailyStats: Record<string, DailyStat>;
  toneStats: Record<string, ToneStat>;
  weakItems: Record<string, WeakItem>;
  lessonProgress: Record<string, LessonProgress>;
  settings: Record<string, SettingRow>;
  lastReviews: Record<string, LastReview>;
};

export const PROJECTION_TABLES = [
  'cards',
  'dailyStats',
  'toneStats',
  'weakItems',
  'lessonProgress',
  'settings',
  'lastReviews',
] as const satisfies readonly (keyof ProjectionState)[];
export type ProjectionTable = (typeof PROJECTION_TABLES)[number];

export function emptyState(): ProjectionState {
  return { cards: {}, dailyStats: {}, toneStats: {}, weakItems: {}, lessonProgress: {}, settings: {}, lastReviews: {} };
}
