import { useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { Banner } from '../../design/components/Banner';
import { Button } from '../../design/components/Button';
import { StatCard } from '../../design/components/StatCard';
import { backlogThrottle } from '../../domain/planner/plan';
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

export function Today() {
  const nav = useNavigate();
  const s = useProjection();
  const { now, today } = useToday();
  const due = useDueCounts(now);
  const next = useNextLesson();
  const throttle = backlogThrottle(due.reviews, s.dailyStats, today);
  if (s.settings.onboarded?.value !== true) return <Navigate to="/welcome" replace />;
  const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div>
      <PageHeader eyebrow={`Study day ${today}`} title={date} />
      {throttle.blocked && next && (
        <div className="mb-6">
          <Banner kind="warning" title="New lessons are paused">
            {due.reviews} reviews are due. Clear {throttle.reviewsToUnlock} more to unlock today’s lesson — this keeps
            tomorrow’s load manageable (§8.3).
          </Banner>
        </div>
      )}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Reviews due" value={due.reviews} sub={`≈ ${Math.ceil((due.reviews * 8) / 60)} min`} />
        <StatCard label="Writing due" value={due.writing} />
        <StatCard label="Next lesson" value={next ? `${next.index}. ${next.title}` : 'All done'} />
      </div>
      <div className="mt-8 flex gap-4">
        <Button onClick={() => nav('/session/reviews')} disabled={!due.reviews} keyHint="1">
          Start reviews
        </Button>
        <Button
          variant="secondary"
          onClick={() => next && nav(`/lesson/${next.id}`)}
          disabled={!next || throttle.blocked}
          keyHint="2"
        >
          Next lesson
        </Button>
        <Button variant="secondary" onClick={() => nav('/session/writing')} disabled={!due.writing} keyHint="3">
          Writing
        </Button>
        <Button variant="secondary" onClick={() => nav('/practice/sentences')} keyHint="4">
          Sentences
        </Button>
      </div>
    </div>
  );
}
