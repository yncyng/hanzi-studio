/** Library (SPEC §18.6): search, filters, and a detail page per word or character with cards, history and actions. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { wordAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import type { AppEvent, CardRow } from '../../domain/events/types';
import { search } from '../../domain/library/search';
import { isWeakItem } from '../../domain/remediation/weak';
import { WritingPad } from '../writing/WritingPad';

const STATE = ['New', 'Learning', 'Review', 'Relearning'];
const select = 'rounded-sm border border-gold-500 bg-paper-50 px-3 py-1.5 text-ink-900';

export function Library() {
  const nav = useNavigate();
  const { content } = useApp();
  const s = useProjection();
  const { toneColors } = usePrefs();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const stage = params.get('stage') ?? '';
  const lesson = params.get('lesson') ?? '';
  const filter = params.get('filter') ?? '';
  const [now] = useState(() => Date.now());
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const results = useMemo(() => {
    let ws = [...content.words.values()];
    if (stage) ws = ws.filter((w) => String(w.hsk3) === stage);
    if (lesson) ws = ws.filter((w) => w.lessonId === lesson);
    if (filter === 'weak') ws = ws.filter((w) => isWeakItem(s.weakItems[w.id], now));
    if (filter === 'learned') ws = ws.filter((w) => s.cards[`meaning:${w.id}`]);
    if (filter === 'new') ws = ws.filter((w) => !s.cards[`meaning:${w.id}`]);
    if (filter === 'suspended')
      ws = ws.filter((w) => Object.values(s.cards).some((c) => c.itemId === w.id && c.suspended));
    if (q.trim()) return search(ws, q, 200);
    return ws
      .sort(
        (a, b) =>
          (content.lessonById.get(a.lessonId ?? '')?.index ?? 999) -
          (content.lessonById.get(b.lessonId ?? '')?.index ?? 999),
      )
      .slice(0, 200);
  }, [content, s, q, stage, lesson, filter, now]);

  return (
    <div>
      <PageHeader eyebrow="Hanzi Studio" title="Library" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          aria-label="Search the library"
          placeholder="Search: 妈, ma1, ma, mother, ㄇㄚ"
          value={q}
          autoFocus
          onChange={(e) => set('q', e.target.value)}
          className="w-96 rounded-sm border border-gold-500 bg-paper-50 px-4 py-2 text-lg text-ink-900 outline-none focus:border-lacquer-700"
        />
        <select aria-label="Stage" className={select} value={stage} onChange={(e) => set('stage', e.target.value)}>
          <option value="">All stages</option>
          <option value="1">HSK 1</option>
          <option value="2">HSK 2</option>
          <option value="3">HSK 3</option>
        </select>
        <select aria-label="Lesson" className={select} value={lesson} onChange={(e) => set('lesson', e.target.value)}>
          <option value="">All lessons</option>
          {content.lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.index}. {l.title}
            </option>
          ))}
        </select>
        <select aria-label="Filter" className={select} value={filter} onChange={(e) => set('filter', e.target.value)}>
          <option value="">Any state</option>
          <option value="learned">Learned</option>
          <option value="new">Not yet learned</option>
          <option value="weak">Weak</option>
          <option value="suspended">Has suspended cards</option>
        </select>
        <span className="text-sm text-ink-700">{results.length} shown</span>
      </div>
      <table className="w-full text-left">
        <tbody>
          {results.map((w) => {
            const weak = isWeakItem(s.weakItems[w.id], now);
            return (
              <tr
                key={w.id}
                className="cursor-pointer border-b border-paper-200 hover:bg-paper-100"
                onClick={() => nav(`/library/${w.id}`)}
              >
                <td className="w-32 py-2 font-hanzi text-2xl text-ink-900">
                  <Link to={`/library/${w.id}`}>{w.simp}</Link>
                </td>
                <td className="w-40">
                  <Pinyin numbered={w.pinyin} toneColors={toneColors} className="text-base" />
                </td>
                <td className="text-ink-900">{w.meanings.slice(0, 3).join('; ')}</td>
                <td className="w-28 text-sm text-ink-700">HSK {w.hsk3}</td>
                <td className="w-32 text-sm">
                  {weak ? (
                    <span className="text-umber-600">● weak</span>
                  ) : s.cards[`meaning:${w.id}`] ? (
                    <span className="text-jade-600">learned</span>
                  ) : (
                    <span className="text-ink-500">new</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CardTable({ cards }: { cards: CardRow[] }) {
  const { store } = useApp();
  if (!cards.length) return <p className="text-ink-700">No cards yet — they unlock when the lesson is completed.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead className="label-caps">
        <tr>
          <th className="py-1">Card</th>
          <th>State</th>
          <th>Due</th>
          <th>Stability</th>
          <th>Difficulty</th>
          <th>Reps / lapses</th>
          <td />
        </tr>
      </thead>
      <tbody>
        {cards.map((c) => (
          <tr key={c.id} className="border-t border-paper-200 tabular-nums">
            <td className="py-2 capitalize">{c.facet === 'tradReading' ? 'Traditional reading' : c.facet}</td>
            <td>{c.suspended ? 'Suspended' : STATE[c.fsrs.state]}</td>
            <td>{new Date(c.fsrs.due).toLocaleDateString('en-GB')}</td>
            <td>{c.fsrs.stability.toFixed(1)} d</td>
            <td>{c.fsrs.difficulty.toFixed(1)}</td>
            <td>
              {c.fsrs.reps} / {c.fsrs.lapses}
            </td>
            <td className="text-right">
              <Button
                variant="ghost"
                onClick={() =>
                  void store.append({
                    type: c.suspended ? 'card.unsuspend' : 'card.suspend',
                    payload: { cardId: c.id },
                  })
                }
              >
                {c.suspended ? 'Unsuspend' : 'Suspend'}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function History({ cardIds }: { cardIds: string[] }) {
  const { store } = useApp();
  const [rows, setRows] = useState<AppEvent[]>([]);
  useEffect(() => {
    const ids = new Set(cardIds);
    store.db.events
      .where('type')
      .equals('review')
      .filter((e) => e.type === 'review' && ids.has(e.payload.cardId))
      .toArray()
      .then((r) => setRows(r.sort((a, b) => b.ts - a.ts).slice(0, 30)));
  }, [store, cardIds, store.version]);
  if (!rows.length) return <p className="text-ink-700">No reviews yet.</p>;
  return (
    <ul className="text-sm text-ink-900">
      {rows.map((e) =>
        e.type === 'review' ? (
          <li key={e.id} className="border-b border-paper-200 py-1 tabular-nums">
            {new Date(e.ts).toLocaleString('en-GB')} · {e.payload.cardId.split(':')[0]} ·{' '}
            {['', 'Again', 'Hard', 'Good', 'Easy'][e.payload.rating]}
            {e.payload.answer ? ` · “${e.payload.answer}”` : ''}
          </li>
        ) : null,
      )}
    </ul>
  );
}

export function LibraryDetail() {
  const { id = '' } = useParams();
  const { content, store } = useApp();
  const s = useProjection();
  const { region, pron, toneColors } = usePrefs();
  const w = content.words.get(id);
  const flags = (s.settings.itemFlags?.value as string[] | undefined) ?? [];
  if (!w) return <p>Not found.</p>;
  const cards = Object.values(s.cards).filter((c) => c.itemId === w.id || w.charIds.includes(c.itemId));
  const lesson = content.lessonById.get(w.lessonId ?? '');
  const flagged = flags.includes(w.id);
  const sentences = content.sentencesByWord.get(w.id) ?? [];
  return (
    <div>
      <PageHeader eyebrow={`HSK ${w.hsk3}${lesson ? ` · lesson ${lesson.index}, ${lesson.title}` : ''}`} title={w.simp}>
        <div className="mt-3 flex gap-3">
          <Button
            variant="secondary"
            onClick={() =>
              void store.append({
                type: 'settings.change',
                payload: { key: 'itemFlags', value: flagged ? flags.filter((f) => f !== w.id) : [...flags, w.id] },
              })
            }
          >
            {flagged ? 'Flagged ✓' : 'Flag for review'}
          </Button>
          {!s.cards[`meaning:${w.id}`] && (
            <Button
              variant="secondary"
              onClick={() => void store.append({ type: 'items.markKnown', payload: { itemIds: [w.id] } })}
            >
              Mark as known
            </Button>
          )}
        </div>
      </PageHeader>
      <div className="grid grid-cols-[auto_1fr] gap-12">
        <div className="flex flex-col items-center gap-4">
          {region === 'taiwan' && w.twVariant && (
            <div className="flex flex-col items-center gap-2 border-b border-paper-200 pb-4">
              <HanziDisplay simp={w.twVariant.simp} trad={w.twVariant.trad} region={region} size="hero" />
              <Pinyin numbered={w.twVariant.pinyin} toneColors={toneColors} className="text-2xl" />
              <span className="label-caps mt-2">Mainland term</span>
            </div>
          )}
          <HanziDisplay
            simp={w.simp}
            trad={w.trad}
            region={region}
            size={region === 'taiwan' && w.twVariant ? 'card' : 'hero'}
          />
          <div className="flex items-center gap-3">
            <Pinyin numbered={w.pinyin} zhuyin={w.zhuyin} display={pron} toneColors={toneColors} className="text-2xl" />
            <AudioButton src={wordAudio(w, region)} text={w.simp} />
          </div>
          {w.pinyinTW && (
            <div className="text-sm text-ink-700">
              Taiwan reading: <Pinyin numbered={w.pinyinTW} className="text-sm" />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-ink-900">
            <dt className="label-caps">Meanings</dt>
            <dd>{w.meanings.join('; ')}</dd>
            <dt className="label-caps">Part of speech</dt>
            <dd>{w.pos.join(', ') || '—'}</dd>
            <dt className="label-caps">Measure word</dt>
            <dd className="font-hanzi">{w.classifiers.join('、') || '—'}</dd>
            <dt className="label-caps">Traditional</dt>
            <dd className="font-hanzi-tc">{w.trad}</dd>
            <dt className="label-caps">Zhuyin</dt>
            <dd>{w.zhuyin}</dd>
            {w.twVariant && (
              <>
                <dt className="label-caps">Taiwan term</dt>
                <dd>
                  <span className="font-hanzi-tc">{w.twVariant.trad}</span> ({w.twVariant.pinyin})
                  {w.twVariant.note ? ` — ${w.twVariant.note}` : ''}
                </dd>
              </>
            )}
            <dt className="label-caps">HSK 2.0 level</dt>
            <dd>{w.hsk2 ?? '—'}</dd>
          </dl>
          <div>
            <h2 className="label-caps mb-2">Characters</h2>
            <div className="flex flex-wrap gap-4">
              {[...new Set(w.charIds)].map((cid) => {
                const ch = content.chars.get(cid)!;
                return (
                  <div key={cid} className="flex items-start gap-3 rounded-md border border-gold-500 p-3">
                    <WritingPad char={ch.char} mode="animate" size={110} />
                    <div className="text-sm text-ink-900">
                      <div>
                        {ch.strokeCount} strokes · radical {ch.radical}
                      </div>
                      <div>{ch.decomposition}</div>
                      {ch.etymology?.hint && <div className="max-w-[240px] text-ink-700">{ch.etymology.hint}</div>}
                      {ch.handwriting && <div className="text-jade-600">Handwriting list</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <h2 className="label-caps mb-2">Cards</h2>
            <CardTable cards={cards} />
          </div>
          <div>
            <h2 className="label-caps mb-2">Sentences</h2>
            <ul>
              {sentences.slice(0, 6).map((x) => (
                <li key={x.id} className="border-b border-paper-200 py-1">
                  <span className="font-hanzi text-lg">{region === 'taiwan' ? x.trad : x.simp}</span>{' '}
                  <span className="text-sm text-ink-700">{x.en}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="label-caps mb-2">History</h2>
            <History cardIds={cards.map((c) => c.id)} />
          </div>
        </div>
      </div>
    </div>
  );
}
