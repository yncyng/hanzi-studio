/**
 * Sentence exercises (SPEC §9.4): EX-SENT-BANK, EX-SENT-FILL, EX-SENT-TRANS. Each result is a
 * practice.attempt; a wrong answer marks the involved words weak. They never change an FSRS card.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useProjection } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { playClip, speak } from '../../audio/player';
import { sentenceAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { ChoiceGrid, type ChoiceState } from '../../design/components/ChoiceGrid';
import { FeedbackBar } from '../../design/components/FeedbackBar';
import { TileBank } from '../../design/components/TileBank';
import { Pinyin } from '../../design/components/Pinyin';
import type { Lesson, Sentence, Word } from '../../domain/content/types';
import type { PracticeKind } from '../../domain/events/types';
import { bankTiles, fillQuestion, orderCorrect, shuffle, tradTile } from '../../domain/grading/sentences';

export type SentenceKind = 'bank' | 'fill' | 'trans';
type Result = { correct: boolean; wordIds: string[]; detail: string };

function playSentence(s: Sentence, region: 'global' | 'taiwan') {
  const src = sentenceAudio(s, region);
  if (src) void playClip(src).then((ok) => ok || speak(s.simp));
  else speak(s.simp, region === 'taiwan' ? 'zh-TW' : 'zh-CN');
}

/** Words the learner has been taught, up to a lesson index (the distractor pool). */
function useTaught(maxIndex: number): Word[] {
  const { content } = useApp();
  return useMemo(
    () =>
      content.lessons.filter((l) => l.index <= maxIndex).flatMap((l) => l.wordIds.map((w) => content.words.get(w)!)),
    [content, maxIndex],
  );
}

function SentenceLine({ s }: { s: Sentence }) {
  const { region, toneColors } = usePrefs();
  return (
    <div className="text-center">
      <div lang="zh-CN" className="font-hanzi text-3xl text-ink-900">
        {region === 'taiwan' ? s.trad : s.simp}
      </div>
      <Pinyin numbered={s.pinyin.replace(/[，。？！、：；“”]/g, '')} toneColors={toneColors} className="text-base" />
    </div>
  );
}

export function BankExercise({ s, onResult }: { s: Sentence; onResult: (r: Result) => void }) {
  const { content } = useApp();
  const { region } = usePrefs();
  const lessonIndex = content.lessonById.get(s.lessonId)!.index;
  const taught = useTaught(lessonIndex);
  const tiles = useMemo(() => bankTiles(s, taught, Math.random), [s, taught]);
  const label = (t: string) => (region === 'taiwan' ? tradTile(t, s, taught) : t);
  const [placed, setPlaced] = useState<number[]>([]);
  const [done, setDone] = useState<boolean | null>(null);
  const pyOf = (t: string) => [...content.words.values()].find((w) => w.simp === t)?.pinyin ?? '';
  const check = () => {
    if (done !== null || !placed.length) return;
    const ok = orderCorrect(
      placed.map((i) => tiles[i]!),
      s,
    );
    setDone(ok);
    playSentence(s, region);
    onResult({
      correct: ok,
      wordIds: s.wordIds,
      detail: ok ? 'Correct' : `Not quite — ${region === 'taiwan' ? s.trad : s.simp}`,
    });
  };
  const place = (i: number) => done === null && i < tiles.length && !placed.includes(i) && setPlaced((p) => [...p, i]);
  // Keys: the tile number, or a tile's pinyin initial (first unplaced match); Backspace undoes; Enter checks.
  useKeys(
    Object.fromEntries([
      ...tiles.map((_, i) => [String(i + 1), () => place(i)] as const),
      ...[...'abcdefghjklmnopqrstwxyz'].map(
        (k) => [k, () => place(tiles.findIndex((t, i) => !placed.includes(i) && pyOf(t).startsWith(k)))] as const,
      ),
      ['Backspace', () => done === null && setPlaced((p) => p.slice(0, -1))],
      ['Enter', check],
    ]),
  );
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Build the sentence</div>
      <div className="text-2xl text-ink-900">{s.en}</div>
      <div className="w-[760px]">
        <TileBank
          tiles={tiles.map(label)}
          placed={placed}
          onPlace={place}
          onRemoveLast={() => done === null && setPlaced((p) => p.slice(0, -1))}
        />
      </div>
      {done === null ? (
        <Button onClick={check} keyHint="Enter" disabled={!placed.length}>
          Check
        </Button>
      ) : (
        <SentenceLine s={s} />
      )}
    </div>
  );
}

export function FillExercise({
  s,
  onResult,
  prefer,
}: {
  s: Sentence;
  onResult: (r: Result) => void;
  prefer: Set<string>;
}) {
  const { content } = useApp();
  const { region } = usePrefs();
  const lessonIndex = content.lessonById.get(s.lessonId)!.index;
  const taught = useTaught(lessonIndex);
  // Made once per mount (the runner keys by item): picking an answer re-renders, and must not reshuffle the options.
  const [q] = useState(() => {
    const recent = taught.filter((w) => {
      const l = content.lessonById.get(w.lessonId!);
      return l && l.index > lessonIndex - 8;
    });
    return fillQuestion(s, content.words, recent, Math.random, prefer);
  });
  const label = (t: string) => (region === 'taiwan' ? tradTile(t, s, taught) : t);
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (!q || picked !== null || i >= q.options.length) return;
    setPicked(i);
    const ok = q.options[i]!.id === q.answer.id;
    playSentence(s, region);
    onResult({
      correct: ok,
      wordIds: ok ? [] : [q.answer.id],
      detail: ok ? 'Correct' : `It was ${label(q.answer.simp)}`,
    });
  };
  useKeys(Object.fromEntries([...'1234'].map((k, i) => [k, () => pick(i)])));
  if (!q) return <BankExercise s={s} onResult={onResult} />;
  const shown = s.tokens.map((t, i) => (i === q.blank ? (picked === null ? '＿＿' : label(t)) : label(t))).join('');
  const states: ChoiceState[] = q.options.map((o, i) =>
    picked === null ? 'idle' : o.id === q.answer.id ? 'correct' : i === picked ? 'wrong' : 'dim',
  );
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Fill the blank</div>
      <div lang={region === 'taiwan' ? 'zh-TW' : 'zh-CN'} className="font-hanzi text-3xl text-ink-900">
        {shown}
      </div>
      <div className="text-ink-700">{s.en}</div>
      <div className="w-[640px]">
        <ChoiceGrid
          columns={4}
          options={q.options.map((o) => (
            <span key={o.id} lang={region === 'taiwan' ? 'zh-TW' : 'zh-CN'} className="font-hanzi text-3xl">
              {label(o.simp)}
            </span>
          ))}
          states={states}
          onPick={pick}
        />
      </div>
    </div>
  );
}

export function TransExercise({ s, onResult }: { s: Sentence; onResult: (r: Result) => void }) {
  const { region } = usePrefs();
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  const [graded, setGraded] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ta.current?.focus(), []);
  const grade = (g: 'matched' | 'partly' | 'missed') => {
    if (!shown || graded) return;
    setGraded(true);
    onResult({
      correct: g === 'matched',
      wordIds: g === 'missed' ? s.wordIds : [],
      detail: { matched: 'Matched', partly: 'Partly', missed: 'Missed' }[g],
    });
  };
  useKeys({
    '1': () => grade('matched'),
    '2': () => grade('partly'),
    '3': () => grade('missed'),
    r: () => playSentence(s, region),
  });
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="label-caps">Translate into English</div>
      <div className="flex items-center gap-3">
        <span lang="zh-CN" className="font-hanzi text-3xl text-ink-900">
          {region === 'taiwan' ? s.trad : s.simp}
        </span>
        <AudioButton src={sentenceAudio(s, region)} text={s.simp} keyHint="R" />
      </div>
      <textarea
        ref={ta}
        aria-label="Your translation"
        value={text}
        disabled={shown}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') e.stopPropagation();
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            setShown(true);
          }
        }}
        className="h-24 w-[640px] rounded-sm border border-gold-500 bg-paper-50 p-3 text-lg text-ink-900 outline-none focus:border-lacquer-700"
      />
      {!shown ? (
        <Button onClick={() => setShown(true)} keyHint="Enter">
          Show reference
        </Button>
      ) : (
        <>
          <div className="text-xl text-ink-900">{s.en}</div>
          <SentenceLine s={s} />
          {!graded && (
            <div className="flex gap-3">
              <Button keyHint="1" onClick={() => grade('matched')}>
                Matched
              </Button>
              <Button variant="secondary" keyHint="2" onClick={() => grade('partly')}>
                Partly
              </Button>
              <Button variant="secondary" keyHint="3" onClick={() => grade('missed')}>
                Missed
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const KIND: Record<SentenceKind, PracticeKind> = {
  bank: 'sentence-bank',
  fill: 'sentence-fill',
  trans: 'sentence-trans',
};

/** Runs a list of sentence exercises; records each as a practice.attempt; E flags the sentence for review. */
export function SentenceRunner({
  items,
  onDone,
  prefer = new Set(),
}: {
  items: { s: Sentence; kind: SentenceKind }[];
  onDone: () => void;
  prefer?: Set<string>;
}) {
  const { store } = useApp();
  const state = useProjection();
  const [i, setI] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
  }, [i]);
  const item = items[i];
  const flags = (state.settings.sentenceFlags?.value as string[] | undefined) ?? [];
  const flagged = !!item && flags.includes(item.s.id);
  const next = () => {
    setResult(null);
    if (i + 1 >= items.length) onDone();
    else setI(i + 1);
  };
  const record = (r: Result) => {
    setResult(r);
    void store.append({
      type: 'practice.attempt',
      payload: {
        kind: KIND[item!.kind],
        itemId: item!.s.id,
        correct: r.correct,
        errorTags: r.correct ? [] : ['sentence'],
        responseMs: Math.round(performance.now() - start.current),
        wordIds: r.wordIds,
      },
    });
  };
  const flag = () =>
    item &&
    void store.append({
      type: 'settings.change',
      payload: { key: 'sentenceFlags', value: flagged ? flags.filter((f) => f !== item.s.id) : [...flags, item.s.id] },
    });
  useKeys({ ' ': () => result && next(), e: flag });
  if (!item) return null;
  const props = { s: item.s, onResult: record };
  return (
    <div>
      <div className="mb-4 flex justify-end text-sm text-ink-700">
        <Button variant="ghost" keyHint="E" onClick={flag}>
          {flagged ? 'Flagged for review' : 'Flag sentence'}
        </Button>
      </div>
      {item.kind === 'bank' ? (
        <BankExercise key={i} {...props} />
      ) : item.kind === 'fill' ? (
        <FillExercise key={i} {...props} prefer={prefer} />
      ) : (
        <TransExercise key={i} {...props} />
      )}
      {result && (
        <FeedbackBar kind={result.correct ? 'correct' : 'wrong'} title={result.detail}>
          <Button onClick={next} keyHint="Space">
            Continue
          </Button>
        </FeedbackBar>
      )}
    </div>
  );
}

/** Pick n sentence exercises from `pool`, rotating bank → fill → translate. */
export function planSentences(pool: Sentence[], n: number): { s: Sentence; kind: SentenceKind }[] {
  const kinds: SentenceKind[] = ['bank', 'fill', 'trans'];
  return shuffle(pool, Math.random)
    .slice(0, n)
    .map((s, i) => ({ s, kind: kinds[i % 3]! }));
}

/** Lesson step 5: 3–5 sentence exercises using this lesson's words. */
export function SentenceStep({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const { content } = useApp();
  const items = useMemo(
    () =>
      planSentences(
        lesson.sentenceIds.map((id) => content.sentences.get(id)!).filter((s) => !s.grammarId),
        4,
      ),
    [lesson, content],
  );
  const prefer = useMemo(() => new Set(lesson.wordIds), [lesson]);
  return (
    <div>
      <div className="label-caps mb-6 text-center">Sentences</div>
      <SentenceRunner items={items} onDone={onDone} prefer={prefer} />
    </div>
  );
}
