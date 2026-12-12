/** FSRS card exercises (SPEC §9.2): EX-MEANING, EX-TRAD-READ, EX-READING, EX-LISTEN. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { playClip, speak } from '../../audio/player';
import { wordAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { ChoiceGrid, type ChoiceState } from '../../design/components/ChoiceGrid';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import { PinyinInput } from '../../design/components/PinyinInput';
import type { Word } from '../../domain/content/types';
import type { Rating } from '../../domain/events/types';
import { listeningOptions } from '../../domain/grading/distractors';
import { gradeReading, type ReadingResult } from '../../domain/grading/pinyin';
import { markSyllable } from '../../domain/pinyin/marks';
import { listeningRating, readingRating, selfRating } from '../../domain/srs/ratings';
import { WordReveal } from './WordReveal';

export type Answer = {
  rating: Rating;
  grader: 'auto' | 'self';
  responseMs: number;
  answer?: string;
  errorTags: string[];
  correct: boolean;
  title: string;
  note?: string;
  /** Reading cards: per syllable [expected tone, given tone] (0 = missing). */
  tones?: [number, number][];
};

export type ExerciseProps = { word: Word; onAnswer: (a: Answer) => void; answered: Answer | null };

export function playWord(word: Word, region: 'global' | 'taiwan') {
  const src = wordAudio(word, region);
  if (src) void playClip(src).then((ok) => ok || speak(word.simp));
  else speak(word.simp, region === 'taiwan' ? 'zh-TW' : 'zh-CN');
}

function useStartTime(key: string) {
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
  }, [key]);
  return () => Math.round(performance.now() - start.current);
}

/** 长 is both cháng and zhǎng: such a card needs a cue to say which word it tests (§11.3). */
function useIsHomograph(word: Word) {
  const { content } = useApp();
  return useMemo(
    () => [...content.words.values()].some((w) => w.id !== word.id && w.simp === word.simp && w.lessonId),
    [content, word],
  );
}

/** EX-MEANING / EX-TRAD-READ: see the hanzi, recall, reveal, grade yourself. */
export function MeaningExercise({ word, onAnswer, trad = false }: ExerciseProps & { trad?: boolean }) {
  const { region } = usePrefs();
  const homograph = useIsHomograph(word);
  const [revealed, setRevealed] = useState(false); // components are keyed by card, so state resets per card
  const elapsed = useStartTime(word.id);
  const reveal = () => {
    if (revealed) return;
    setRevealed(true);
    playWord(word, region);
  };
  const grade = (c: 'forgot' | 'got' | 'easy') => {
    if (!revealed) return;
    const rating = selfRating(c);
    onAnswer({ rating, grader: 'self', responseMs: elapsed(), errorTags: [], correct: rating > 1, title: '' });
  };
  useKeys({
    ' ': reveal,
    '1': () => grade('forgot'),
    '2': () => grade('got'),
    '3': () => grade('easy'),
    r: () => revealed && playWord(word, region),
  });
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">{trad ? 'Traditional — what does it mean?' : 'What does it mean?'}</div>
      {trad ? (
        <span lang="zh-TW" className="font-hanzi-tc text-hero leading-none text-ink-900">
          {word.trad}
        </span>
      ) : (
        <HanziDisplay simp={word.simp} trad={word.trad} region={region} size="hero" />
      )}
      {homograph && !revealed && <Pinyin numbered={word.pinyin} className="text-2xl" />}
      {!revealed ? (
        <Button onClick={reveal} keyHint="Space">
          Show answer
        </Button>
      ) : (
        <>
          <WordReveal word={word} />
          <div className="flex gap-3">
            <Button variant="secondary" keyHint="1" onClick={() => grade('forgot')}>
              Forgot
            </Button>
            <Button keyHint="2" onClick={() => grade('got')}>
              Got it
            </Button>
            <Button variant="secondary" keyHint="3" onClick={() => grade('easy')}>
              Easy
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function SyllableFeedback({ result }: { result: ReadingResult }) {
  return (
    <div className="flex gap-3" aria-label="Syllable feedback">
      {result.syllables.map((s, i) => (
        <div
          key={i}
          className={`flex flex-col items-center rounded-sm border px-3 py-1 ${s.ok ? 'border-jade-600' : 'border-umber-600'}`}
        >
          <span className={s.ok ? 'text-jade-600' : 'text-umber-600'}>
            {s.ok ? '✓' : '✕'} {s.given ? markSyllable(s.given) : '—'}
          </span>
          {!s.ok && <span className="text-xs text-ink-700">{s.tags.join(', ')}</span>}
        </div>
      ))}
    </div>
  );
}

/** EX-READING: type the pinyin with tone numbers; each syllable and tone is marked (§11.3). */
export function ReadingExercise({ word, onAnswer, answered }: ExerciseProps) {
  const { region } = usePrefs();
  const homograph = useIsHomograph(word);
  const [raw, setRaw] = useState('');
  const [result, setResult] = useState<ReadingResult | null>(null);
  const elapsed = useStartTime(word.id);
  useKeys({ r: () => answered && playWord(word, region) });
  const submit = () => {
    if (answered || !raw.trim()) return;
    const r = gradeReading(raw, word);
    const ms = elapsed();
    setResult(r);
    playWord(word, region);
    const rating = readingRating(r.correct, ms);
    onAnswer({
      rating,
      grader: 'auto',
      responseMs: ms,
      answer: raw,
      errorTags: r.errorTags,
      correct: r.correct,
      title: r.correct ? (rating === 2 ? 'Correct — but slow' : 'Correct') : 'Not quite',
      note: r.note,
      tones: r.syllables.map((x) => [x.expected.tone, x.given?.tone ?? 0]),
    });
  };
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Type the pinyin with tone numbers</div>
      <HanziDisplay simp={word.simp} trad={word.trad} region={region} size="hero" />
      {homograph && !answered && <div className="text-xl text-ink-900">{word.meanings[0]}</div>}
      <div className="w-[420px]">
        <PinyinInput value={raw} onChange={setRaw} onSubmit={submit} disabled={!!answered} autoFocus />
      </div>
      {!answered && (
        <Button onClick={submit} keyHint="Enter">
          Check
        </Button>
      )}
      {result && answered && (
        <>
          <SyllableFeedback result={result} />
          {result.note && <div className="text-sm text-ink-700">{result.note}</div>}
          <WordReveal word={word} />
        </>
      )}
    </div>
  );
}

/** EX-LISTEN: audio only; pick the word from six sound-alike options (keys 1–6). */
export function ListenExercise({ word, onAnswer, answered, known }: ExerciseProps & { known: Word[] }) {
  const { region } = usePrefs();
  const elapsed = useStartTime(word.id);
  const options = useMemo(() => listeningOptions(word, known, Math.random), [word, known]);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => playWord(word, region), [word, region]);
  const pick = (i: number) => {
    if (answered || i >= options.length) return;
    const ms = elapsed();
    const correct = options[i]!.id === word.id;
    setPicked(i);
    onAnswer({
      rating: listeningRating(correct, ms),
      grader: 'auto',
      responseMs: ms,
      answer: options[i]!.simp,
      errorTags: correct ? [] : [`confused-with:${options[i]!.id}`],
      correct,
      title: correct ? 'Correct' : `Not quite — it was ${region === 'taiwan' ? word.trad : word.simp}`,
    });
  };
  useKeys(
    Object.fromEntries([...'123456'].map((k, i) => [k, () => pick(i)]).concat([['r', () => playWord(word, region)]])),
  );
  const states: ChoiceState[] = options.map((o, i) =>
    picked === null ? 'idle' : o.id === word.id ? 'correct' : i === picked ? 'wrong' : 'dim',
  );
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Which word do you hear?</div>
      <AudioButton src={wordAudio(word, region)} text={word.simp} keyHint="R" />
      <div className="w-[720px]">
        <ChoiceGrid
          options={options.map((o) => (
            <span key={o.id} lang="zh-CN" className="font-hanzi text-4xl text-ink-900">
              {region === 'taiwan' ? o.trad : o.simp}
            </span>
          ))}
          states={states}
          onPick={pick}
        />
      </div>
      {answered && (
        <div className="text-center">
          <Pinyin numbered={word.pinyin} className="text-xl" /> — {word.meanings.slice(0, 2).join('; ')}
        </div>
      )}
    </div>
  );
}

/** Words the learner has met (their meaning card exists), as the distractor pool for EX-LISTEN. */
export function useKnownWords(): Word[] {
  const { content, store } = useApp();
  return useMemo(
    () =>
      Object.values(store.state.cards)
        .filter((c) => c.facet === 'meaning')
        .map((c) => content.words.get(c.itemId)!)
        .filter(Boolean),
    // Recomputed per session; the pool barely changes within one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content],
  );
}
