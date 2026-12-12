/**
 * The lesson flow (SPEC §9.1): intro cards → trace each new character → grammar → quick check
 * (one meaning + one reading pass per word) → sentences (M9) → lesson.complete. The quick-check results
 * become the cards' first reviews, appended in the same batch right after lesson.complete.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useApp, useProjection } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { sentenceAudio, wordAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { FeedbackBar } from '../../design/components/FeedbackBar';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import { RecordCompare } from '../../design/components/RecordCompare';
import { SealStamp } from '../../design/components/SealStamp';
import type { Character, Lesson as LessonT, Word } from '../../domain/content/types';
import type { EventDraft } from '../../domain/events/types';
import { srs } from '../../data/ctx';
import { MeaningExercise, playWord, ReadingExercise, type Answer } from '../exercises/CardExercises';
import { SentenceStep } from '../sentences/SentenceExercises';
import { SessionFrame } from '../session/Session';
import { TraceExercise } from '../writing/WriteExercises';
import { WritingPad } from '../writing/WritingPad';

type Step =
  | { kind: 'intro'; word: Word }
  | { kind: 'trace'; char: Character }
  | { kind: 'grammar' }
  | { kind: 'check-meaning'; word: Word }
  | { kind: 'check-reading'; word: Word }
  | { kind: 'sentences' }
  | { kind: 'done' };

/** Components and etymology hint for a character (§9.1). */
function CharNote({ char }: { char: Character }) {
  const { content } = useApp();
  const e = char.etymology;
  const parts = [...char.decomposition].filter((c) => content.charByHanzi.has(c) && c !== char.char);
  return (
    <div className="flex items-start gap-4 rounded-md border border-gold-500 bg-paper-100 p-3">
      <WritingPad char={char.char} mode="animate" size={140} />
      <div className="text-sm text-ink-900">
        <div className="font-hanzi text-2xl">{char.char}</div>
        <div className="text-ink-700">
          {char.strokeCount} strokes · radical {char.radical}
        </div>
        {parts.length > 0 && (
          <div>
            Parts: <span className="font-hanzi">{parts.join(' + ')}</span>
          </div>
        )}
        {e?.hint && (
          <div className="mt-1 max-w-[260px] text-ink-700">
            {e.type}: {e.hint}
          </div>
        )}
        {e?.semantic && (
          <div className="text-ink-700">
            meaning part <span className="font-hanzi">{e.semantic}</span>
            {e.phonetic && (
              <>
                {' '}
                · sound part <span className="font-hanzi">{e.phonetic}</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function IntroCard({ word, lesson, onNext }: { word: Word; lesson: LessonT; onNext: () => void }) {
  const { content } = useApp();
  const { region, pron, toneColors } = usePrefs();
  useEffect(() => playWord(word, region), [word, region]);
  useKeys({ ' ': onNext, r: () => playWord(word, region) });
  // A Set, because words like 谢谢 repeat a character.
  const newChars = [...new Set(word.charIds)]
    .filter((c) => lesson.newCharIds.includes(c))
    .map((c) => content.chars.get(c)!);
  const ex =
    content.sentencesByWord.get(word.id)?.find((s) => s.lessonId === lesson.id) ??
    content.sentencesByWord.get(word.id)?.[0];
  return (
    <div className="grid grid-cols-[1fr_1fr] gap-12">
      <div className="flex flex-col items-center gap-5">
        <HanziDisplay simp={word.simp} trad={word.trad} region={region} size="hero" />
        <div className="flex items-center gap-4">
          <Pinyin
            numbered={region === 'taiwan' && word.pinyinTW ? word.pinyinTW : word.pinyin}
            zhuyin={word.zhuyin}
            display={pron}
            toneColors={toneColors}
            className="text-3xl"
          />
          <AudioButton src={wordAudio(word, region)} text={word.simp} keyHint="R" />
        </div>
        <ul className="text-center text-lg text-ink-900">
          {word.meanings.slice(0, 4).map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        {word.classifiers.length > 0 && (
          <div className="text-sm text-ink-700">
            Measure word: <span className="font-hanzi">{word.classifiers.join('、')}</span>
          </div>
        )}
        {word.sandhiNote && <div className="text-sm text-ink-700">{word.sandhiNote}</div>}
        {word.twVariant && (
          <div className="text-sm text-ink-700">
            TW: <span className="font-hanzi-tc">{word.twVariant.trad}</span> ({word.twVariant.pinyin})
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {newChars.map((c) => (
          <CharNote key={c.id} char={c} />
        ))}
        {ex && (
          <div className="rounded-md border border-paper-200 p-3">
            <div className="flex items-center gap-2">
              <span lang="zh-CN" className="font-hanzi text-xl">
                {region === 'taiwan' ? ex.trad : ex.simp}
              </span>
              <AudioButton size="sm" src={sentenceAudio(ex, region)} text={ex.simp} />
            </div>
            <div className="text-sm text-ink-700">{ex.en}</div>
          </div>
        )}
        <div>
          <div className="label-caps mb-2">Say it, then compare</div>
          <RecordCompare refSrc={wordAudio(word, region)} onPlayReference={() => playWord(word, region)} />
        </div>
        <div className="pt-2">
          <Button onClick={onNext} keyHint="Space">
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

function GrammarCard({ lesson, onNext }: { lesson: LessonT; onNext: () => void }) {
  const { content } = useApp();
  const { region } = usePrefs();
  const g = content.grammar.get(lesson.grammarId!)!;
  useKeys({ ' ': onNext });
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="label-caps">Grammar</div>
      <h2 className="mt-1 font-hanzi text-3xl text-ink-900">{g.title}</h2>
      <div className="mt-4 rounded-sm border border-gold-500 bg-paper-100 px-4 py-3 font-hanzi text-xl text-ink-900">
        {g.pattern}
      </div>
      <p className="mt-4 text-lg leading-relaxed text-ink-900">{g.explanation}</p>
      <div className="mt-6 flex flex-col gap-3">
        {g.exampleIds.map((id) => {
          const s = content.sentences.get(id)!;
          return (
            <div key={id} className="flex items-center gap-3 border-b border-paper-200 pb-2">
              <AudioButton size="sm" src={sentenceAudio(s, region)} text={s.simp} />
              <div>
                <div lang="zh-CN" className="font-hanzi text-xl">
                  {region === 'taiwan' ? s.trad : s.simp}
                </div>
                <div className="text-sm text-ink-700">{s.en}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-8">
        <Button onClick={onNext} keyHint="Space">
          Next
        </Button>
      </div>
    </div>
  );
}

/** Lessons paused mid-way: the step to resume at and the quick-check answers so far (until the tab closes). */
const paused = new Map<string, { i: number; checks: { cardId: string; a: Answer }[] }>();

export function Lesson() {
  const { id } = useParams();
  const nav = useNavigate();
  const { content, store, backUp } = useApp();
  const state = useProjection();
  const lesson = content.lessonById.get(id!);
  const steps = useMemo<Step[]>(() => {
    if (!lesson) return [];
    const words = lesson.wordIds.map((w) => content.words.get(w)!);
    return [
      ...words.map((word) => ({ kind: 'intro' as const, word })),
      ...lesson.newCharIds.map((c) => ({ kind: 'trace' as const, char: content.chars.get(c)! })),
      ...(lesson.grammarId ? [{ kind: 'grammar' as const }] : []),
      ...words.flatMap((word) => [
        { kind: 'check-meaning' as const, word },
        { kind: 'check-reading' as const, word },
      ]),
      { kind: 'sentences' as const },
      { kind: 'done' as const },
    ];
  }, [lesson, content]);
  const [i, setI] = useState(() => paused.get(id!)?.i ?? 0);
  const [answered, setAnswered] = useState<Answer | null>(null);
  const [traceDone, setTraceDone] = useState<string | null>(null);
  const checks = useRef(paused.get(id!)?.checks ?? []);
  const completed = useRef(false);

  useEffect(() => {
    if (lesson && !state.lessonProgress[lesson.id]?.startedAt)
      void store.append({ type: 'lesson.start', payload: { lessonId: lesson.id } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id]);

  const step = steps[i];
  const next = () => {
    setAnswered(null);
    setTraceDone(null);
    setI((x) => Math.min(x + 1, steps.length - 1));
  };

  // Completing the lesson: unlock the cards, then the quick-check answers as their first reviews.
  useEffect(() => {
    if (step?.kind !== 'done' || completed.current || !lesson) return;
    completed.current = true;
    const already = !!state.lessonProgress[lesson.id]?.completedAt;
    const drafts: EventDraft[] = [{ type: 'lesson.complete', payload: { lessonId: lesson.id } }];
    if (!already)
      for (const { cardId, a } of checks.current)
        drafts.push({
          type: 'review',
          payload: {
            cardId,
            rating: a.rating,
            grader: a.grader,
            responseMs: a.responseMs,
            answer: a.answer,
            errorTags: a.errorTags,
            tones: a.tones,
            fsrsVersion: srs.version,
            weightsHash: srs.weightsHash,
          },
        });
    // Kept until the save lands: if it fails (the red banner shows), reopening the lesson retries it.
    paused.set(lesson.id, { i, checks: checks.current });
    void store.append(...drafts).then(
      () => {
        paused.delete(lesson.id);
        backUp(true);
      },
      () => {},
    );
  }, [step, i, lesson, store, state.lessonProgress, backUp]);

  const onQuick = (cardId: string, a: Answer) => {
    checks.current.push({ cardId, a });
    setAnswered(a);
    if (a.grader === 'self') next();
  };
  useKeys({
    ' ': () => (traceDone || answered?.grader === 'auto') && next(),
    Enter: () => answered && next(),
  });

  if (!lesson) return <div className="p-10">Lesson not found.</div>;
  const pause = () => {
    // An answered check is already in `checks`, so resume on the step after it.
    if (step?.kind !== 'done') paused.set(lesson.id, { i: answered ? i + 1 : i, checks: checks.current });
    nav('/');
  };
  const progress = i / Math.max(1, steps.length - 1);

  let body;
  switch (step?.kind) {
    case 'intro':
      body = <IntroCard key={step.word.id} word={step.word} lesson={lesson} onNext={next} />;
      break;
    case 'trace':
      body = (
        <div className="flex flex-col items-center gap-3">
          <div className="label-caps">Trace {step.char.char}</div>
          <TraceExercise
            key={step.char.id}
            char={step.char}
            onDone={(r) => {
              setTraceDone(step.char.id);
              void store.append({
                type: 'practice.attempt',
                payload: {
                  kind: 'trace',
                  itemId: step.char.id,
                  correct: r.mistakes === 0,
                  errorTags: r.mistakes ? ['stroke-shape'] : [],
                  responseMs: 0,
                },
              });
            }}
          />
          {traceDone === step.char.id && (
            <Button onClick={next} keyHint="Space">
              Next
            </Button>
          )}
        </div>
      );
      break;
    case 'grammar':
      body = <GrammarCard lesson={lesson} onNext={next} />;
      break;
    case 'check-meaning':
      body = (
        <MeaningExercise
          key={`m${step.word.id}`}
          word={step.word}
          onAnswer={(a) => onQuick(`meaning:${step.word.id}`, a)}
          answered={answered}
        />
      );
      break;
    case 'check-reading':
      body = (
        <ReadingExercise
          key={`r${step.word.id}`}
          word={step.word}
          onAnswer={(a) => onQuick(`reading:${step.word.id}`, a)}
          answered={answered}
        />
      );
      break;
    case 'sentences':
      body = <SentenceStep lesson={lesson} onDone={next} />;
      break;
    case 'done':
      body = (
        <div className="mt-16 flex flex-col items-center gap-6 text-center">
          <SealStamp size={120} />
          <h2 className="font-hanzi text-3xl text-ink-900">Lesson {lesson.index} complete</h2>
          <p className="text-ink-700">
            {lesson.wordIds.length} words are now in your reviews. {lesson.title}.
          </p>
          <Button onClick={() => nav('/')}>Back to Today</Button>
        </div>
      );
      break;
  }

  return (
    <SessionFrame title={`Lesson ${lesson.index} · ${lesson.title}`} progress={progress} onPause={pause}>
      <div className="w-full max-w-[1100px]">{body}</div>
      {answered && answered.grader === 'auto' && (
        <FeedbackBar kind={answered.correct ? 'correct' : 'wrong'} title={answered.title}>
          <Button onClick={next} keyHint="Space">
            Continue
          </Button>
        </FeedbackBar>
      )}
    </SessionFrame>
  );
}
