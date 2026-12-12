/** The Session screen (SPEC §18.3): full-screen, thin progress bar, FeedbackBar, keyboard-driven, pausable. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useApp, useProjection } from '../../app/AppData';
import { useKeys } from '../../app/useKeys';
import { Button } from '../../design/components/Button';
import { FeedbackBar } from '../../design/components/FeedbackBar';
import { KeyHint } from '../../design/components/KeyHint';
import type { CardRow } from '../../domain/events/types';
import { pickNext } from '../../domain/srs/queue';
import { srs } from '../../data/ctx';
import {
  ListenExercise,
  MeaningExercise,
  ReadingExercise,
  useKnownWords,
  type Answer,
} from '../exercises/CardExercises';
import { WriteCardExercise } from '../writing/WriteExercises';

/** Pausing keeps the session's history (for sibling spacing) until the tab closes. */
const histories = new Map<string, string[]>();
const WAIT_MS = 15 * 60_000;

export function SessionFrame({
  title,
  progress,
  onPause,
  children,
}: {
  title: string;
  progress: number;
  onPause: () => void;
  children: ReactNode;
}) {
  useKeys({ Escape: onPause });
  return (
    <div className="flex min-h-screen min-w-[1280px] flex-col bg-paper-50">
      <header>
        <div
          className="h-1 bg-paper-200"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${title} progress`}
        >
          <div
            className="h-full bg-gold-500 transition-[width] duration-200"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between px-10 py-4">
          <h1 className="label-caps">{title}</h1>
          <Button variant="ghost" onClick={onPause} keyHint="Esc">
            Pause
          </Button>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-10 pb-40 pt-6">{children}</main>
    </div>
  );
}

function blockFilter(block: string) {
  return block === 'writing' ? (c: CardRow) => c.facet === 'writing' : (c: CardRow) => c.facet !== 'writing';
}

export function Session() {
  const { block = 'reviews' } = useParams();
  const nav = useNavigate();
  const { content, store, backUp } = useApp();
  const state = useProjection();
  const known = useKnownWords();
  const history = useMemo(() => histories.get(block) ?? (histories.set(block, []), histories.get(block)!), [block]);
  const [current, setCurrent] = useState<CardRow | null>(null);
  const [answered, setAnswered] = useState<Answer | null>(null);
  // The pending review append: an override (O) can arrive before it resolves.
  const reviewEvent = useRef<Promise<string> | null>(null);
  const [overridden, setOverridden] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [done, setDone] = useState(0);

  const pool = useMemo(() => Object.values(state.cards).filter(blockFilter(block)), [state.cards, block]);
  const dueLeft = pool.filter((c) => !c.suspended && c.fsrs.due <= now).length;

  const next = useCallback(() => {
    const t = Date.now();
    setNow(t);
    const hist = history.map((id) => store.state.cards[id]!).filter(Boolean);
    const cards = Object.values(store.state.cards).filter(blockFilter(block));
    setCurrent(pickNext(cards, hist, t, (c) => srs.retrievability(c.fsrs, t)));
    setAnswered(null);
    reviewEvent.current = null;
    setOverridden(false);
  }, [block, history, store]);

  useEffect(next, [next]);

  // Waiting for a learning step: tick until something is due.
  const nextDue = useMemo(
    () => Math.min(...pool.filter((c) => !c.suspended && c.fsrs.due > now).map((c) => c.fsrs.due)),
    [pool, now],
  );
  useEffect(() => {
    if (current || !(nextDue - now < WAIT_MS)) return;
    const id = setInterval(() => (Date.now() >= nextDue ? next() : setNow(Date.now())), 1000);
    return () => clearInterval(id);
  }, [current, nextDue, now, next]);

  const onAnswer = async (a: Answer) => {
    if (!current || answered) return;
    setAnswered(a);
    const pending = store
      .append({
        type: 'review',
        payload: {
          cardId: current.id,
          rating: a.rating,
          grader: a.grader,
          responseMs: a.responseMs,
          answer: a.answer,
          errorTags: a.errorTags,
          tones: a.tones,
          fsrsVersion: srs.version,
          weightsHash: srs.weightsHash,
        },
      })
      .then(([e]) => e!.id);
    reviewEvent.current = pending;
    // A failed save shows the red banner; the card is still due, so it comes back.
    if (
      await pending.then(
        () => true,
        () => false,
      )
    )
      setDone((d) => d + 1);
    if (a.grader === 'self') {
      history.push(current.id);
      next();
    }
  };

  const advance = () => {
    if (!current || !answered) return;
    history.push(current.id);
    next();
  };
  const override = async () => {
    if (!answered || answered.correct || answered.grader !== 'auto' || overridden || !reviewEvent.current) return;
    setOverridden(true);
    await store.append({
      type: 'review.override',
      payload: { reviewEventId: await reviewEvent.current, newRating: 3 },
    });
  };
  useKeys({
    ' ': () => answered && answered.grader === 'auto' && advance(),
    Enter: () => answered && advance(),
    o: override,
  });

  // Nothing to show: all done, or a short break (many sessions end there), so back up now.
  const finished = done > 0 && !current;
  useEffect(() => {
    if (finished) backUp(true);
  }, [finished, backUp]);
  const pause = () => {
    if (done > 0 && !finished) backUp(true);
    nav('/');
  };
  const title = block === 'writing' ? 'Writing' : 'Reviews';
  const progress = done / Math.max(1, done + dueLeft);

  // Changes on every step, so a card that comes straight back starts fresh.
  const cardKey = `${current?.id}:${history.length}`;
  let body: ReactNode;
  if (!current) {
    const waiting = nextDue - now < WAIT_MS;
    body = waiting ? (
      <div className="mt-24 text-center">
        <div className="font-hanzi text-3xl text-ink-900">Short break</div>
        <p className="mt-3 text-ink-700">
          The next learning card is due in {Math.max(0, Math.ceil((nextDue - now) / 1000))} s.
        </p>
      </div>
    ) : (
      <div className="mt-24 text-center">
        <div className="font-hanzi text-3xl text-ink-900">{done ? 'All done for now' : 'Nothing due'}</div>
        <p className="mt-3 text-ink-700">{done ? `You reviewed ${done} cards.` : 'No cards are due in this block.'}</p>
        <div className="mt-6">
          <Button onClick={() => nav('/')} keyHint="Esc">
            Back to Today
          </Button>
        </div>
      </div>
    );
  } else if (current.facet === 'writing') {
    const ch = content.chars.get(current.itemId)!;
    body = <WriteCardExercise key={cardKey} char={ch} onAnswer={onAnswer} answered={answered} />;
  } else {
    const word = content.words.get(current.itemId)!;
    const props = { word, onAnswer, answered };
    body =
      current.facet === 'meaning' ? (
        <MeaningExercise key={cardKey} {...props} />
      ) : current.facet === 'tradReading' ? (
        <MeaningExercise key={cardKey} {...props} trad />
      ) : current.facet === 'reading' ? (
        <ReadingExercise key={cardKey} {...props} />
      ) : (
        <ListenExercise key={cardKey} {...props} known={known} />
      );
  }

  return (
    <SessionFrame title={title} progress={progress} onPause={pause}>
      <div className="w-full max-w-[960px]">{body}</div>
      {answered && answered.grader === 'auto' && (
        <FeedbackBar
          kind={answered.correct || overridden ? 'correct' : 'wrong'}
          title={overridden ? 'Counted as known' : answered.title}
        >
          {answered.note && <span className="text-sm text-ink-700">{answered.note}</span>}
          {!answered.correct && !overridden && (
            <Button variant="ghost" keyHint="O" onClick={override}>
              I knew that
            </Button>
          )}
          <Button onClick={advance} keyHint="Space">
            Continue
          </Button>
        </FeedbackBar>
      )}
      <div className="sr-only">
        <KeyHint k="Esc" /> pauses
      </div>
    </SessionFrame>
  );
}
