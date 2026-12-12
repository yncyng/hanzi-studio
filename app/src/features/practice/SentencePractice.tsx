/** The Sentences block (SPEC §8.2 block 4): exercises for the current and recent lessons. Practice only. */
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useApp, useProjection } from '../../app/AppData';
import { Button } from '../../design/components/Button';
import { planSentences, SentenceRunner } from '../sentences/SentenceExercises';
import { SessionFrame } from '../session/Session';

export const RECENT_LESSONS = 5;

export function SentencePractice() {
  const nav = useNavigate();
  const { content } = useApp();
  const state = useProjection();
  const items = useMemo(() => {
    const done = content.lessons.filter((l) => state.lessonProgress[l.id]?.completedAt).slice(-RECENT_LESSONS);
    return planSentences(
      done.flatMap((l) => l.sentenceIds.map((id) => content.sentences.get(id)!)),
      10,
    );
    // Planned once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);
  return (
    <SessionFrame title="Sentences" progress={0} onPause={() => nav('/')}>
      <div className="w-full max-w-[960px]">
        {items.length ? (
          <SentenceRunner items={items} onDone={() => nav('/')} />
        ) : (
          <div className="mt-24 text-center">
            <p className="text-ink-700">Finish a lesson first — sentence practice uses the words you have learned.</p>
            <div className="mt-6">
              <Button onClick={() => nav('/')}>Back to Today</Button>
            </div>
          </div>
        )}
      </div>
    </SessionFrame>
  );
}
