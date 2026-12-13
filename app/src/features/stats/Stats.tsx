/**
 * Stats (SPEC §14): streak calendar, active minutes vs the 60–120 band, true retention per facet,
 * 30-day forecast, words learned vs the 6-month target, tone heatmaps, top weak items, override count.
 * Charts are single-series (lacquer), with reference lines dashed in the secondary text ink, hover titles,
 * and a table view under each.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { Heatmap } from '../../design/components/Heatmap';
import { StatCard } from '../../design/components/StatCard';
import type { DailyStat, Facet } from '../../domain/events/types';
import { currentStreak } from '../../domain/progress/streak';
import { isWeakItem, toneErrorRate } from '../../domain/remediation/weak';
import { addDays, studyDay } from '../../domain/studyDay';

const FACETS: { id: Facet; name: string }[] = [
  { id: 'meaning', name: 'Meaning' },
  { id: 'reading', name: 'Reading' },
  { id: 'listening', name: 'Listening' },
  { id: 'writing', name: 'Writing' },
  { id: 'tradReading', name: 'Traditional' },
];
const TARGET_DAYS = 182; // 6 months

function Panel({
  title,
  sub,
  table,
  children,
}: {
  title: string;
  sub?: string;
  table?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md border border-gold-500 bg-paper-50 p-5">
      <h2 className="label-caps">{title}</h2>
      {sub && <p className="text-sm text-ink-700">{sub}</p>}
      <div className="mt-3">{children}</div>
      {table && (
        <details className="mt-3 text-sm text-ink-700">
          <summary className="cursor-pointer">Table view</summary>
          <div className="mt-2 max-h-48 overflow-auto">{table}</div>
        </details>
      )}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full tabular-nums">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} className="text-left font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-paper-200">
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Vertical bars from one baseline, ≤ 24px wide, 4px rounded tops; optional dashed reference band/lines. */
function Bars({
  data,
  max,
  refs = [],
  band,
  label,
}: {
  data: { x: string; y: number; tip: string }[];
  max: number;
  refs?: { y: number; name: string }[];
  band?: [number, number];
  label: string;
}) {
  const W = 560,
    H = 160,
    pad = 24;
  const bw = Math.min(24, (W - pad) / Math.max(1, data.length) - 2);
  const yOf = (v: number) => H - pad - ((H - 2 * pad) * v) / Math.max(1, max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
      <line x1={pad} x2={W} y1={H - pad} y2={H - pad} stroke="var(--paper-200)" />
      {band && (
        <rect
          x={pad}
          width={W - pad}
          y={yOf(band[1])}
          height={yOf(band[0]) - yOf(band[1])}
          fill="var(--lacquer-700)"
          opacity={0.07}
        />
      )}
      {data.map((d, i) => {
        const x = pad + i * ((W - pad) / data.length) + 1;
        const h = H - pad - yOf(d.y);
        return (
          <g key={d.x}>
            <title>{d.tip}</title>
            <rect x={x - 1} y={pad} width={bw + 2} height={H - 2 * pad} fill="transparent" />
            {h > 0 && (
              <path
                d={`M${x},${H - pad} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`}
                fill="var(--lacquer-700)"
              />
            )}
          </g>
        );
      })}
      {refs.map((r) => (
        <g key={r.name}>
          <line
            x1={pad}
            x2={W}
            y1={yOf(r.y)}
            y2={yOf(r.y)}
            stroke="var(--ink-500)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
          <text x={W - 2} y={yOf(r.y) - 4} textAnchor="end" fontSize={11} fill="var(--ink-700)">
            {r.name}
          </text>
        </g>
      ))}
      <text x={pad} y={H - 6} fontSize={11} fill="var(--ink-700)">
        {data[0]?.x}
      </text>
      <text x={W} y={H - 6} fontSize={11} textAnchor="end" fill="var(--ink-700)">
        {data.at(-1)?.x}
      </text>
    </svg>
  );
}

/** One series line plus a dashed target reference line; both named at their ends. */
function Progress({ actual, total, label }: { actual: { day: number; v: number }[]; total: number; label: string }) {
  const W = 560,
    H = 180,
    pad = 28;
  const xOf = (d: number) => pad + ((W - 2 * pad) * d) / TARGET_DAYS;
  const yOf = (v: number) => H - pad - ((H - 2 * pad) * v) / total;
  const path = actual.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.day)},${yOf(p.v)}`).join(' ');
  const last = actual.at(-1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
      <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="var(--paper-200)" />
      <line
        x1={xOf(0)}
        y1={yOf(0)}
        x2={xOf(TARGET_DAYS)}
        y2={yOf(total)}
        stroke="var(--ink-500)"
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
      <text x={xOf(TARGET_DAYS)} y={yOf(total) - 6} textAnchor="end" fontSize={11} fill="var(--ink-700)">
        Target: {total} words in 6 months
      </text>
      {actual.length > 1 && (
        <path
          d={path}
          fill="none"
          stroke="var(--lacquer-700)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {last && (
        <g>
          <title>{`Day ${last.day}: ${last.v} words`}</title>
          <circle
            cx={xOf(last.day)}
            cy={yOf(last.v)}
            r={4}
            fill="var(--lacquer-700)"
            stroke="var(--paper-50)"
            strokeWidth={2}
          />
          <text x={xOf(last.day) + 8} y={yOf(last.v) + 4} fontSize={12} fill="var(--ink-900)">
            {last.v} learned
          </text>
        </g>
      )}
    </svg>
  );
}

/** Streak calendar: weeks as columns, a cell per study day, shaded by active minutes; credited days ringed. */
function Calendar({ stats, today }: { stats: Record<string, DailyStat>; today: string }) {
  const days = Array.from({ length: 18 * 7 }, (_, i) => addDays(today, i - 18 * 7 + 1));
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-[3px]" role="img" aria-label="Study calendar, last 18 weeks">
      {days.map((d) => {
        const s = stats[d];
        const m = (s?.activeMs ?? 0) / 60_000;
        const v = Math.min(1, m / 90);
        return (
          <div
            key={d}
            title={`${d}: ${Math.round(m)} min${s?.streakCredit ? ' · counts for the streak' : ''}`}
            className={`h-3.5 w-3.5 rounded-[2px] ${s?.streakCredit ? 'ring-1 ring-ink-700' : ''}`}
            style={{
              background: m
                ? `color-mix(in oklab, var(--lacquer-700) ${Math.round(20 + 80 * v)}%, var(--paper-200))`
                : 'var(--paper-100)',
            }}
          />
        );
      })}
    </div>
  );
}

export function Stats() {
  const { content, store } = useApp();
  const s = useProjection();
  const [now] = useState(() => Date.now());
  const today = studyDay(now, -new Date(now).getTimezoneOffset());
  const [overrides, setOverrides] = useState<number | null>(null);
  useEffect(() => {
    store.db.events.where('type').equals('review.override').count().then(setOverrides);
  }, [store, store.version]);

  const last30 = useMemo(() => Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)), [today]);
  const active = last30.map((d) => ({
    x: d.slice(5),
    y: Math.round((s.dailyStats[d]?.activeMs ?? 0) / 60_000),
    tip: `${d}: ${Math.round((s.dailyStats[d]?.activeMs ?? 0) / 60_000)} active min`,
  }));
  const retention = (days: number) =>
    FACETS.map((f) => {
      let good = 0,
        total = 0;
      for (let i = 0; i < days; i++) {
        const r = s.dailyStats[addDays(today, -i)]?.retention?.[f.id];
        if (r) {
          good += r[0];
          total += r[1];
        }
      }
      return { ...f, rate: total ? good / total : null, total };
    });
  const r7 = retention(7);
  const r30 = retention(30);
  const all30 = r30.reduce((a, f) => ({ g: a.g + (f.rate ?? 0) * f.total, t: a.t + f.total }), { g: 0, t: 0 });
  const overall30 = all30.t ? all30.g / all30.t : null;
  const forecast = Array.from({ length: 30 }, (_, i) => {
    const end = now + (i + 1) * 86_400_000;
    const start = now + i * 86_400_000;
    const n = Object.values(s.cards).filter(
      (c) => !c.suspended && c.fsrs.due < end && (i === 0 || c.fsrs.due >= start),
    ).length;
    return { x: addDays(today, i + 1).slice(5), y: n, tip: `${addDays(today, i + 1)}: ${n} reviews due` };
  });
  const learned = useMemo(() => {
    const meanings = Object.values(s.cards)
      .filter((c) => c.facet === 'meaning')
      .map((c) => c.unlockedAt)
      .sort((a, b) => a - b);
    if (!meanings.length) return [];
    const start = meanings[0]!;
    const out: { day: number; v: number }[] = [{ day: 0, v: 0 }];
    meanings.forEach((t, i) => out.push({ day: Math.floor((t - start) / 86_400_000), v: i + 1 }));
    return out;
  }, [s.cards]);
  const totalWords = content.taughtWords;
  const rate = (k: string) => toneErrorRate(s.toneStats[k]);
  const confusion = [1, 2, 3, 4, 5].map((h) => {
    const counts = [1, 2, 3, 4, 5].map((a) => s.toneStats[`T${h}>T${a}`]?.recent.length ?? 0);
    const sum = counts.reduce((a, b) => a + b, 0);
    return counts.map((c) => (sum ? c / sum : null));
  });
  const pairs = [1, 2, 3, 4].map((a) => [1, 2, 3, 4, 5].map((b) => rate(`P${a}-${b}`)));
  const weak = Object.values(s.weakItems)
    .filter((w) => isWeakItem(w, now))
    .sort((a, b) => (b.lastTrigger ?? b.since) - (a.lastTrigger ?? a.since))
    .slice(0, 20);
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

  return (
    <div>
      <PageHeader eyebrow="Hanzi Studio" title="Stats" />
      <div className="mb-6 grid grid-cols-4 gap-4">
        <StatCard label="Streak" value={`${currentStreak(s.dailyStats, today)} days`} />
        <StatCard label="Words learned" value={`${learned.at(-1)?.v ?? 0} / ${totalWords}`} />
        <StatCard label="Retention · 30 days" value={pct(overall30)} sub="target 90%" />
        <StatCard label="Overrides" value={overrides ?? '…'} sub="“I knew that” presses" />
      </div>
      <div className="grid grid-cols-2 gap-5">
        <Panel title="Streak calendar" sub="Shade = active minutes; ringed days count for the streak.">
          <Calendar stats={s.dailyStats} today={today} />
        </Panel>
        <Panel
          title="True retention by card type"
          sub="Share of Good or Easy on cards in review."
          table={
            <Table
              head={['Card', '7 days', '30 days', 'Reviews (30 d)']}
              rows={FACETS.map((f, i) => [f.name, pct(r7[i]!.rate), pct(r30[i]!.rate), r30[i]!.total])}
            />
          }
        >
          <div className="grid grid-cols-5 gap-2">
            {FACETS.map((f, i) => (
              <div key={f.id} className="text-center">
                <div className="text-xs text-ink-700">{f.name}</div>
                <div className="text-xl text-ink-900 tabular-nums">{pct(r30[i]!.rate)}</div>
                <div className="text-xs text-ink-700 tabular-nums">7 d: {pct(r7[i]!.rate)}</div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Active minutes per day"
          sub="Last 30 days; the shaded band is the 60–120 min plan."
          table={<Table head={['Day', 'Minutes']} rows={active.map((a) => [a.x, a.y])} />}
        >
          <Bars
            data={active}
            max={Math.max(130, ...active.map((a) => a.y))}
            band={[60, 120]}
            label="Active minutes per day"
          />
        </Panel>
        <Panel
          title="Review forecast"
          sub="Reviews coming due over the next 30 days."
          table={<Table head={['Day', 'Due']} rows={forecast.map((f) => [f.x, f.y])} />}
        >
          <Bars data={forecast} max={Math.max(10, ...forecast.map((f) => f.y))} label="30-day review forecast" />
        </Panel>
        <Panel
          title="Words learned"
          sub="Against the 6-month target line."
          table={<Table head={['Day', 'Words']} rows={learned.map((p) => [p.day, p.v])} />}
        >
          <Progress actual={learned} total={totalWords} label="Words learned against the six-month target" />
        </Panel>
        <Panel title="Tone mistakes" sub="Heard tone (rows) → answered (columns); pairs show error rate.">
          <div className="flex gap-8">
            <Heatmap
              label="Single-tone confusions"
              rows={['T1', 'T2', 'T3', 'T4', 'T5']}
              cols={['1', '2', '3', '4', '5']}
              values={confusion}
            />
            <Heatmap
              label="Tone-pair error rates"
              rows={['1', '2', '3', '4']}
              cols={['-1', '-2', '-3', '-4', '-5']}
              values={pairs}
            />
          </div>
        </Panel>
        <Panel title="Top weak items">
          {weak.length === 0 ? (
            <p className="text-ink-700">Nothing weak right now.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-x-6">
              {weak.map((w) => {
                const word = content.words.get(w.itemId);
                return (
                  <li key={w.itemId} className="border-b border-paper-200 py-1">
                    <Link to={`/library/${w.itemId}`} className="font-hanzi text-lg text-ink-900">
                      {word?.simp ?? content.chars.get(w.itemId)?.char ?? w.itemId}
                    </Link>{' '}
                    <span className="text-sm text-ink-700">{w.reasons.join(', ')}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
