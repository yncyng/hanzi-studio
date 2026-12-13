/** Today (SPEC §18.1): greeting, active-minutes ring, the day's 5 plan blocks with their state, streak, backlog banner. */
import { useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { Banner } from '../../design/components/Banner';
import { Button } from '../../design/components/Button';
import { ProgressRing } from '../../design/components/ProgressRing';
import { SealStamp } from '../../design/components/SealStamp';
import { StatCard } from '../../design/components/StatCard';
import type { DailyStat } from '../../domain/events/types';
import { BLOCKS, backlogThrottle, PRESETS, type BlockId } from '../../domain/planner/plan';
import { currentStreak, STREAK_MILESTONES } from '../../domain/progress/streak';
import { studyDay } from '../../domain/studyDay';

export function useToday() {
  const now = Date.now();
  return { now, today: studyDay(now, -new Date(now).getTimezoneOffset()) };
}

/** The next lesson in global order that is not yet complete. */
export function useNextLesson() {
  const { content } = useApp();
  const s = useProjection();
  return content.lessons.find((l) => !s.lessonProgress[l.id]?.completedAt);
}

export function useDueCounts(now: number) {
  const s = useProjection();
  return useMemo(() => {
    let reviews = 0;
    let writing = 0;
    for (const c of Object.values(s.cards))
      if (!c.suspended && c.fsrs.due <= now) {
        if (c.facet === 'writing') writing++;
        else reviews++;
      }
    return { reviews, writing };
  }, [s.cards, now]);
}

export type BlockState = 'pending' | 'in progress' | 'done';
export const SENTENCE_TARGET = 8;
export const WEAK_TARGET = 10;

const sum = (d: DailyStat | undefined, prefix: string) =>
  Object.entries(d?.practice ?? {})
    .filter(([k]) => k.startsWith(prefix))
    .reduce((a, [, v]) => a + v, 0);

/** Block states from today's stats and what is still due (§18.1). */
export function blockStates(
  d: DailyStat | undefined,
  due: { reviews: number; writing: number },
  lessonStartedToday: boolean,
): Record<BlockId, BlockState> {
  const st = (done: boolean, started: boolean): BlockState => (done ? 'done' : started ? 'in progress' : 'pending');
  const reviewed = (d?.reviews ?? 0) > 0;
  return {
    reviews: st(due.reviews === 0, reviewed),
    lesson: st((d?.lessonsCompleted ?? 0) > 0, lessonStartedToday),
    writing: st(due.writing === 0 && ((d?.practice?.trace ?? 0) > 0 || reviewed), (d?.practice?.trace ?? 0) > 0),
    sentences: st(sum(d, 'sentence') >= SENTENCE_TARGET, sum(d, 'sentence') > 0),
    weak: st(sum(d, 'tone') >= WEAK_TARGET, sum(d, 'tone') > 0),
  };
}

const ROUTE: Record<BlockId, (lessonId?: string) => string> = {
  reviews: () => '/session/reviews',
  lesson: (id) => (id ? `/lesson/${id}` : '/path'),
  writing: () => '/session/writing',
  sentences: () => '/practice/sentences',
  weak: () => '/practice/weak',
};

export function Today() {
  const nav = useNavigate();
  const s = useProjection();
  const { content } = useApp();
  const { preset, newPerDay } = usePrefs();
  const { now, today } = useToday();
  const due = useDueCounts(now);
  const next = useNextLesson();
  const d = s.dailyStats[today];
  const throttle = backlogThrottle(due.reviews, s.dailyStats, today);
  const streak = currentStreak(s.dailyStats, today);
  const plan = PRESETS[preset];
  const lessonStartedToday = !!next && (s.lessonProgress[next.id]?.startedAt ?? 0) > now - 86_400_000;
  const states = blockStates(d, due, lessonStartedToday);
  const atLimit = (d?.newWords ?? 0) >= newPerDay; // §8.1; Path still lets the learner run ahead
  const lessonPaused = !next || throttle.blocked || atLimit;
  const nextBlock = BLOCKS.find((b) => states[b.id] !== 'done' && !(b.id === 'lesson' && lessonPaused));
  const start = () => nextBlock && nav(ROUTE[nextBlock.id](next?.id));
  useKeys({ Enter: start });
  if (s.settings.onboarded?.value !== true) return <Navigate to="/welcome" replace />;

  const activeMin = Math.round((d?.activeMs ?? 0) / 60_000);
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const words = Object.values(s.cards).filter((c) => c.facet === 'meaning').length;

  return (
    <div>
      <PageHeader eyebrow={`${date} · study day ${today}`} title={greeting} />
      {throttle.blocked && next && (
        <div className="mb-6">
          <Banner kind="warning" title="New lessons are paused">
            {due.reviews} reviews are due. Clear {throttle.reviewsToUnlock} more to unlock today’s lesson — this keeps
            tomorrow’s load manageable.
          </Banner>
        </div>
      )}
      <div className="grid grid-cols-[auto_1fr] items-center gap-10">
        <div className="relative">
          <ProgressRing value={activeMin / preset} size={168} label={`${activeMin} of ${preset} active minutes`} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl text-ink-900 tabular-nums">{activeMin}</span>
            <span className="text-xs text-ink-700">of {preset} min</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4">
          <StatCard
            label="Streak"
            value={`${streak} day${streak === 1 ? '' : 's'}`}
            sub={
              STREAK_MILESTONES.includes(streak)
                ? 'Milestone!'
                : d?.streakCredit
                  ? 'Today counts ✓'
                  : 'Clear your reviews or study 30 min'
            }
          />
          <StatCard label="Reviews due" value={due.reviews} sub={`≈ ${Math.ceil((due.reviews * 8) / 60)} min`} />
          <StatCard
            label="Next lesson"
            value={next ? `${next.index}. ${next.title}` : 'All done'}
            sub={`${words} of ${content.taughtWords} words learned`}
          />
          {STREAK_MILESTONES.includes(streak) ? (
            <div className="flex items-center justify-center">
              <SealStamp size={72} />
            </div>
          ) : (
            <StatCard label="Writing due" value={due.writing} />
          )}
        </div>
      </div>
      <hr className="rule-gold my-8" />
      <h2 className="label-caps mb-4">Today’s plan · {preset} minutes</h2>
      <ol className="grid grid-cols-5 gap-4" aria-label="Today’s plan">
        {BLOCKS.map((b, i) => {
          const state = states[b.id];
          const blocked = b.id === 'lesson' && lessonPaused;
          return (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => nav(ROUTE[b.id](next?.id))}
                disabled={blocked}
                className={`flex h-full w-full flex-col gap-2 rounded-md border p-4 text-left ${state === 'done' ? 'border-gold-500 bg-gold-300/40' : nextBlock?.id === b.id ? 'border-lacquer-700 bg-paper-100' : 'border-gold-500 bg-paper-50 hover:bg-paper-100'} disabled:opacity-60`}
              >
                <span className="label-caps">
                  {i + 1} · {b.title}
                </span>
                <span className="text-xl text-ink-900 tabular-nums">{plan[b.id]} min</span>
                <span className={`text-sm ${state === 'done' ? 'text-jade-600' : 'text-ink-700'}`}>
                  {state === 'done'
                    ? '✓ Done'
                    : blocked
                      ? next
                        ? throttle.blocked
                          ? 'Paused (backlog)'
                          : 'Paused (daily limit)'
                        : 'All lessons done'
                      : state === 'in progress'
                        ? 'In progress'
                        : 'Pending'}
                </span>
                <span className="text-xs text-ink-700">
                  {b.id === 'reviews'
                    ? `${due.reviews} due`
                    : b.id === 'writing'
                      ? `${due.writing} due`
                      : b.id === 'lesson' && next
                        ? `${next.index}. ${next.title}`
                        : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-8">
        <Button onClick={start} disabled={!nextBlock} keyHint="Enter">
          {nextBlock ? `Start: ${nextBlock.title}` : 'All done for today'}
        </Button>
      </div>
    </div>
  );
}
