/** Path (SPEC §18.2): an editorial table of contents, HSK 1 → 2 → 3 as chapters; lessons are strictly sequential. */
import { useNavigate } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { LessonNode, type LessonState } from '../../design/components/LessonNode';

const CHAPTERS = [
  { stage: 1, title: 'HSK 1', sub: '≈ 500 words · the foundations' },
  { stage: 2, title: 'HSK 2', sub: '≈ 750 words · everyday life' },
  { stage: 3, title: 'HSK 3', sub: 'Arrives in v2' },
];

export function Path() {
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const firstOpen = content.lessons.find((l) => !s.lessonProgress[l.id]?.completedAt);
  const stateOf = (id: string, wordIds: string[]): LessonState => {
    if (s.lessonProgress[id]?.completedAt)
      return wordIds.some((w) => s.weakItems[w]?.reasons.length) ? 'weak' : 'completed';
    return firstOpen?.id === id ? 'available' : 'locked';
  };
  return (
    <div>
      <PageHeader eyebrow="Your path" title="Contents" />
      {CHAPTERS.map((ch) => {
        const lessons = content.lessons.filter((l) => l.stage === ch.stage);
        const done = lessons.filter((l) => s.lessonProgress[l.id]?.completedAt).length;
        return (
          <section key={ch.stage} className="mb-12" aria-label={ch.title}>
            <div className="flex items-baseline justify-between">
              <h2 className="font-hanzi text-2xl text-ink-900">
                {ch.title} <span className="text-base text-ink-700">· {ch.sub}</span>
              </h2>
              <span className="text-sm text-ink-700 tabular-nums">
                {lessons.length ? `${done} / ${lessons.length} lessons` : 'Locked'}
              </span>
            </div>
            <hr className="rule-gold mb-2 mt-3" />
            {lessons.length === 0 ? (
              <p className="py-4 text-ink-700">
                {ch.stage === 2 ? 'Unlocks when HSK 1 is complete (content arrives with M14).' : 'Not part of v1.'}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-x-10">
                {lessons.map((l) => {
                  const state = stateOf(l.id, l.wordIds);
                  return (
                    <LessonNode
                      key={l.id}
                      index={l.index}
                      title={l.title}
                      state={state}
                      preview={l.wordIds
                        .slice(0, 6)
                        .map((w) => content.words.get(w)!.simp)
                        .join(' ')}
                      onOpen={() => nav(state === 'available' ? `/lesson/${l.id}` : `/library?lesson=${l.id}`)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
