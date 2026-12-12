/**
 * Practice (SPEC §18.5): free writing, tone drills, weak spots, sentence practice, zhuyin.
 * Everything here is a practice attempt; nothing creates or changes an FSRS review.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { useKeys } from '../../app/useKeys';
import { Button } from '../../design/components/Button';
import { FeedbackBar } from '../../design/components/FeedbackBar';
import type { Character, Syllable, Word } from '../../domain/content/types';
import type { EventDraft, PayloadByType, PracticeKind } from '../../domain/events/types';
import { type DrillItem, planToneDrills, planWeakWords } from '../../domain/remediation/plan';
import { isWeakItem, weakTones } from '../../domain/remediation/weak';
import { ListenExercise, ReadingExercise, type Answer } from '../exercises/CardExercises';
import { SessionFrame } from '../session/Session';
import { TraceExercise } from '../writing/WriteExercises';
import { WritingPad } from '../writing/WritingPad';
import { isMastered, itemsWith, SYMBOLS, TONE_MARKS, weakestSymbols } from '../../domain/zhuyin/zhuyin';
import { TonePair, ToneSingle, drillSyllables, type ToneResult } from './ToneDrills';
import { ZhuyinSpell, ZhuyinSymbol, ZhuyinType, type ZhuyinResult } from './ZhuyinDrills';
import { Section } from '../settings/Settings';

/** Learned words: those with a meaning card. */
function useLearned(): Word[] {
  const { content } = useApp();
  const s = useProjection();
  return useMemo(
    () =>
      Object.values(s.cards)
        .filter((c) => c.facet === 'meaning')
        .map((c) => content.words.get(c.itemId)!)
        .filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content],
  );
}

type PracticePayload = PayloadByType['practice.attempt'];

/** Runs drill items; each answer becomes one practice.attempt. */
export function DrillRunner({ title, items, onDone }: { title: string; items: DrillItem[]; onDone: () => void }) {
  const { store } = useApp();
  const learned = useLearned();
  const [i, setI] = useState(0);
  const [res, setRes] = useState<{ ok: boolean; title: string } | null>(null);
  const [ans, setAns] = useState<Answer | null>(null);
  const item = items[i];
  const next = () => {
    setRes(null);
    setAns(null);
    if (i + 1 >= items.length) onDone();
    else setI(i + 1);
  };
  useKeys({ ' ': () => res && next() });
  const record = (draft: EventDraft, ok: boolean, label: string) => {
    setRes({ ok, title: label });
    void store.append(draft);
  };
  const attempt = (
    kind: PracticeKind,
    itemId: string,
    correct: boolean,
    extra: Partial<Pick<PracticePayload, 'toneKey' | 'errorTags' | 'responseMs' | 'wordIds' | 'symbols'>> = {},
  ): EventDraft => ({
    type: 'practice.attempt',
    payload: {
      kind,
      itemId,
      correct,
      errorTags: extra.errorTags ?? [],
      responseMs: extra.responseMs ?? 0,
      toneKey: extra.toneKey,
      wordIds: extra.wordIds,
      symbols: extra.symbols,
    },
  });
  const onTone = (kind: 'tone-single' | 'tone-pair') => (r: ToneResult) =>
    record(
      attempt(kind, r.itemId, r.correct, { toneKey: r.toneKey, errorTags: r.correct ? [] : ['tone'] }),
      r.correct,
      r.correct ? 'Correct' : 'Not quite',
    );
  const onWord = (kind: PracticeKind, w: Word) => (a: Answer) => {
    setAns(a);
    record(attempt(kind, w.id, a.correct, { errorTags: a.errorTags, responseMs: a.responseMs }), a.correct, a.title);
  };

  const onZhuyin = (kind: PracticeKind) => (r: ZhuyinResult) =>
    record(attempt(kind, r.itemId, r.correct, { symbols: r.symbols }), r.correct, r.correct ? 'Correct' : 'Not quite');

  let body: ReactNode = null;
  if (item?.kind === 'single') body = <ToneSingle key={i} syl={item.syl as never} onResult={onTone('tone-single')} />;
  else if (item?.kind === 'pair') body = <TonePair key={i} word={item.word as Word} onResult={onTone('tone-pair')} />;
  else if (item?.kind === 'word-reading')
    body = (
      <ReadingExercise
        key={i}
        word={item.word as Word}
        onAnswer={onWord('word-reading', item.word as Word)}
        answered={ans}
      />
    );
  else if (item?.kind === 'word-listen')
    body = (
      <ListenExercise
        key={i}
        word={item.word as Word}
        known={learned}
        onAnswer={onWord('word-listen', item.word as Word)}
        answered={ans}
      />
    );
  else if (item?.kind === 'zhuyin-symbol')
    body = <ZhuyinSymbol key={i} glyph={item.glyph} onResult={onZhuyin('zhuyin-symbol')} />;
  else if (item?.kind === 'zhuyin-spell')
    body = <ZhuyinSpell key={i} syl={item.syl as Syllable} onResult={onZhuyin('zhuyin-spell')} />;
  else if (item?.kind === 'zhuyin-type')
    body = <ZhuyinType key={i} word={item.word as Word} onResult={onZhuyin('zhuyin-type')} />;

  return (
    <SessionFrame title={title} progress={i / Math.max(1, items.length)} onPause={onDone}>
      <div className="w-full max-w-[960px]">
        {item ? (
          body
        ) : (
          <div className="mt-24 text-center text-ink-700">
            Nothing to practise yet — learn a few words first.
            <div className="mt-6">
              <Button onClick={onDone}>Back</Button>
            </div>
          </div>
        )}
      </div>
      {res && (
        <FeedbackBar kind={res.ok ? 'correct' : 'wrong'} title={res.title}>
          <Button onClick={next} keyHint="Space">
            Continue
          </Button>
        </FeedbackBar>
      )}
    </SessionFrame>
  );
}

/** /practice/tones/:mode — single, pair or weighted. */
export function ToneDrillPage() {
  const { mode = 'weighted' } = useParams();
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const learned = useLearned();
  // Planned once: every save re-renders this page, and a new random list would swap the question mid-answer.
  const [items] = useState(() => {
    const syllables = drillSyllables(content.syllables, learned);
    const weak = mode === 'weighted' ? weakTones(s.toneStats).map((w) => w.key) : [];
    const all = planToneDrills(weak, syllables, learned, 12, Math.random);
    return mode === 'single'
      ? planToneDrills([], syllables, [], 12, Math.random)
      : mode === 'pair'
        ? planToneDrills([], [], learned, 12, Math.random)
        : all;
  });
  return <DrillRunner title="Tone drills" items={items} onDone={() => nav('/practice')} />;
}

/** /practice/zhuyin/:mode — symbol, spell or type (§12.4), aimed at the symbols with the fewest right answers. */
export function ZhuyinDrillPage() {
  const { mode } = useParams();
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const learned = useLearned();
  const [items] = useState((): DrillItem[] => {
    const targets = weakestSymbols(s.toneStats, [...SYMBOLS, ...TONE_MARKS], 12, Math.random);
    if (mode === 'symbol') return targets.map((glyph) => ({ kind: 'zhuyin-symbol', glyph }));
    if (mode === 'spell')
      return itemsWith(targets, drillSyllables(content.syllables, learned), Math.random).map((syl) => ({
        kind: 'zhuyin-spell',
        syl,
      }));
    // 儿化 endings are not typed as a syllable of their own.
    const words = learned.filter((w) => !w.pinyin.includes(' r5'));
    return itemsWith(targets, words, Math.random).map((word) => ({ kind: 'zhuyin-type', word }));
  });
  return <DrillRunner title="Zhuyin & 大千" items={items} onDone={() => nav('/practice')} />;
}

/** /practice/weak — the Weak spots block (§13.3). */
export function WeakSpotsPage() {
  const nav = useNavigate();
  const [now] = useState(() => Date.now());
  const { content } = useApp();
  const s = useProjection();
  const learned = useLearned();
  const [items] = useState(() => {
    const weakWords = Object.values(s.weakItems)
      .filter((w) => isWeakItem(w, now))
      .map((w) => content.words.get(w.itemId))
      .filter((w): w is Word => !!w);
    return [
      ...planToneDrills(
        weakTones(s.toneStats).map((w) => w.key),
        drillSyllables(content.syllables, learned),
        learned,
        10,
        Math.random,
      ),
      ...planWeakWords(weakWords, 10),
    ];
  });
  return <DrillRunner title="Weak spots" items={items} onDone={() => nav('/')} />;
}

/** /practice/write/:charId — trace or write any known character (practice only). */
export function FreeWritingPage() {
  const { charId = '' } = useParams();
  const nav = useNavigate();
  const { content, store } = useApp();
  const ch = content.chars.get(charId);
  const [mode, setMode] = useState<'trace' | 'write'>('trace');
  const [msg, setMsg] = useState<string | null>(null);
  if (!ch) return null;
  const done = (r: { mistakes: number; hintUsed: boolean }) => {
    setMsg(r.mistakes ? `${r.mistakes} mistake${r.mistakes > 1 ? 's' : ''}` : 'Clean!');
    void store.append({
      type: 'practice.attempt',
      payload: {
        kind: 'trace',
        itemId: ch.id,
        correct: r.mistakes === 0 && !r.hintUsed,
        errorTags: r.mistakes ? ['stroke-shape'] : [],
        responseMs: 0,
      },
    });
  };
  return (
    <SessionFrame title={`Free writing · ${ch.char}`} progress={0} onPause={() => nav('/practice')}>
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-3">
          <Button variant={mode === 'trace' ? 'primary' : 'secondary'} onClick={() => (setMode('trace'), setMsg(null))}>
            Trace
          </Button>
          <Button variant={mode === 'write' ? 'primary' : 'secondary'} onClick={() => (setMode('write'), setMsg(null))}>
            From memory
          </Button>
        </div>
        {mode === 'trace' ? (
          <TraceExercise key={`t${ch.id}`} char={ch} onDone={done} />
        ) : (
          <WritingPad key={`w${ch.id}${msg}`} char={ch.char} mode="write" onComplete={done} />
        )}
        {msg && <div className="text-lg text-ink-900">{msg}</div>}
      </div>
    </SessionFrame>
  );
}

function Card({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-gold-500 bg-paper-50 p-5">
      <div>
        <div className="font-hanzi text-xl text-ink-900">{title}</div>
        <div className="text-sm text-ink-700">{sub}</div>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** The optional zhuyin module: unlocked once HSK 1 is done, complete when all 37 symbols are mastered (§12.4). */
function ZhuyinCard() {
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const unlocked = content.lessons.every((l) => l.stage !== 1 || s.lessonProgress[l.id]?.completedAt);
  if (!unlocked)
    return (
      <Card title="Zhuyin & 大千" sub="Optional. Unlocks after HSK 1.">
        <Button variant="secondary" disabled>
          Locked
        </Button>
      </Card>
    );
  const mastered = SYMBOLS.filter((g) => isMastered(s.toneStats, g));
  return (
    <Card
      title="Zhuyin & 大千"
      sub={
        mastered.length === SYMBOLS.length
          ? '✓ Module complete: all 37 symbols mastered.'
          : `${mastered.length} of 37 symbols mastered (last 10 answers all right).`
      }
    >
      <ul className="mb-1 flex w-full flex-wrap gap-1 font-hanzi" aria-label="Symbols">
        {SYMBOLS.map((g) => (
          <li
            key={g}
            aria-label={mastered.includes(g) ? `${g} mastered` : g}
            className={`h-7 w-7 rounded-sm border text-center text-ink-900 ${mastered.includes(g) ? 'border-gold-500 bg-gold-300' : 'border-paper-200'}`}
          >
            {g}
          </li>
        ))}
      </ul>
      <Button onClick={() => nav('/practice/zhuyin/symbol')}>Hear symbols</Button>
      <Button variant="secondary" onClick={() => nav('/practice/zhuyin/spell')}>
        Spell
      </Button>
      <Button variant="secondary" onClick={() => nav('/practice/zhuyin/type')}>
        Type
      </Button>
    </Card>
  );
}

export function Practice() {
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const learned = useLearned();
  const chars = useMemo(() => {
    const ids = new Set(learned.flatMap((w) => w.charIds));
    return [...ids].map((id) => content.chars.get(id)).filter((c): c is Character => !!c);
  }, [learned, content]);
  const [now] = useState(() => Date.now());
  const weakCount = Object.values(s.weakItems).filter((w) => isWeakItem(w, now)).length;
  const weakToneKeys = weakTones(s.toneStats);
  return (
    <div>
      <PageHeader eyebrow="Hanzi Studio" title="Practice" />
      <p className="-mt-4 mb-8 text-ink-700">Practice never changes your review schedule.</p>
      <div className="grid grid-cols-2 gap-5">
        <Card
          title="Tone drills"
          sub={
            weakToneKeys.length
              ? `Weak: ${weakToneKeys.map((w) => w.key).join(', ')}`
              : 'Hear a syllable or word, pick its tones.'
          }
        >
          <Button onClick={() => nav('/practice/tones/weighted')}>Weighted by weakness</Button>
          <Button variant="secondary" onClick={() => nav('/practice/tones/single')}>
            Single tones
          </Button>
          <Button variant="secondary" onClick={() => nav('/practice/tones/pair')}>
            Tone pairs
          </Button>
        </Card>
        <Card title="Weak spots" sub={`${weakCount} weak word${weakCount === 1 ? '' : 's'} · tone patterns`}>
          <Button onClick={() => nav('/practice/weak')}>Start weak spots</Button>
        </Card>
        <Card title="Sentence practice" sub="Build, fill and translate sentences from recent lessons.">
          <Button onClick={() => nav('/practice/sentences')}>Start sentences</Button>
        </Card>
        <ZhuyinCard />
      </div>
      <Section title={`Free writing · ${chars.length} characters`}>
        {chars.length === 0 ? (
          <p className="text-ink-700">Characters appear here once you have learned them.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {chars.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => nav(`/practice/write/${c.id}`)}
                className="h-14 w-14 rounded-sm border border-gold-500 bg-paper-50 font-hanzi text-3xl text-ink-900 hover:bg-paper-100"
              >
                {c.char}
              </button>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
