import { useState, type ReactNode } from 'react';
import { PageHeader } from '../../app/Layout';
import { AudioButton } from '../../design/components/AudioButton';
import { Banner } from '../../design/components/Banner';
import { Button } from '../../design/components/Button';
import { ChoiceGrid } from '../../design/components/ChoiceGrid';
import { FeedbackBar } from '../../design/components/FeedbackBar';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Heatmap } from '../../design/components/Heatmap';
import { KeyHint } from '../../design/components/KeyHint';
import { LessonNode } from '../../design/components/LessonNode';
import { ModeBadge } from '../../design/components/ModeBadge';
import { Pinyin } from '../../design/components/Pinyin';
import { PinyinInput } from '../../design/components/PinyinInput';
import { ProgressRing } from '../../design/components/ProgressRing';
import { RecordCompare } from '../../design/components/RecordCompare';
import { WritingPad, type WriteResult } from '../writing/WritingPad';
import { writingRating } from '../../domain/srs/ratings';
import { SealStamp } from '../../design/components/SealStamp';
import { StatCard } from '../../design/components/StatCard';
import { TileBank } from '../../design/components/TileBank';
import { speak } from '../../audio/player';

const COLORS = [
  'lacquer-700',
  'lacquer-800',
  'lacquer-50',
  'paper-50',
  'paper-100',
  'paper-200',
  'gold-500',
  'gold-300',
  'ink-900',
  'ink-700',
  'ink-500',
  'jade-600',
  'umber-600',
  'tone-1',
  'tone-2',
  'tone-3',
  'tone-4',
  'tone-5',
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="label-caps mb-4">{title}</h2>
      {children}
      <hr className="rule-gold mt-10" />
    </section>
  );
}

function WriteDemo() {
  const [r, setR] = useState<WriteResult | null>(null);
  const [k, setK] = useState(0);
  return (
    <div className="flex items-start gap-6">
      <WritingPad key={k} char="人" mode="write" onComplete={setR} />
      <div className="flex flex-col gap-3">
        <div data-testid="write-result">
          {r
            ? `mistakes ${r.mistakes} · hint ${r.hintUsed} · rating ${writingRating(r.mistakes, r.hintUsed)}`
            : 'Write 人'}
        </div>
        <Button variant="secondary" onClick={() => (setR(null), setK((x) => x + 1))}>
          Reset
        </Button>
      </div>
    </div>
  );
}

export default function Styleguide() {
  const [raw, setRaw] = useState('ni3hao');
  const [placed, setPlaced] = useState<number[]>([0, 2]);
  const [fb, setFb] = useState<'correct' | 'wrong' | null>(null);
  const [sealKey, setSealKey] = useState(0);

  return (
    <div>
      <PageHeader eyebrow="Dev" title="Styleguide" />

      <Section title="Colour tokens">
        <div className="grid grid-cols-6 gap-3">
          {COLORS.map((c) => (
            <div key={c} className="overflow-hidden rounded-md border border-gold-500">
              <div className="h-14" style={{ background: `var(--${c})` }} />
              <div className="bg-paper-50 px-2 py-1 text-xs text-ink-700">--{c}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type scale">
        <div className="flex flex-col gap-2 text-ink-900">
          {['text-xs', 'text-sm', 'text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl'].map((s) => (
            <div key={s} className={s}>
              {s} — The quick brown fox · 学习汉字 · nǐ hǎo
            </div>
          ))}
        </div>
      </Section>

      <Section title="HanziDisplay">
        <div className="flex items-end gap-16">
          <HanziDisplay simp="学" trad="學" size="hero" />
          <HanziDisplay simp="爱心" trad="愛心" size="card" />
          <HanziDisplay simp="爱心" trad="愛心" size="card" region="taiwan" />
          <p className="text-base">
            Inline: <HanziDisplay simp="你好" size="inline" /> means hello.
          </p>
        </div>
      </Section>

      <Section title="Pinyin">
        <div className="flex flex-wrap items-start gap-12">
          <Pinyin numbered="ma1 ma2 ma3 ma4 ma5" className="text-xl" />
          <Pinyin numbered="ni3 hao3" zhuyin="ㄋㄧˇ ㄏㄠˇ" display="both" className="text-xl" />
          <Pinyin numbered="ni3 hao3" zhuyin="ㄋㄧˇ ㄏㄠˇ" display="zhuyin" className="text-xl" />
          <Pinyin numbered="xie4 xie5" toneColors={false} className="text-xl" />
        </div>
      </Section>

      <Section title="Buttons and key hints">
        <div className="flex flex-wrap items-center gap-4">
          <Button keyHint="Space">Continue</Button>
          <Button variant="secondary" keyHint="R">
            Replay
          </Button>
          <Button variant="ghost" keyHint="O">
            I knew that
          </Button>
          <Button disabled>Disabled</Button>
          <KeyHint k="Enter" />
          <ModeBadge region="global" />
          <ModeBadge region="taiwan" />
        </div>
      </Section>

      <Section title="Audio and record-compare">
        <div className="flex items-start gap-10">
          <AudioButton text="你好" />
          <AudioButton text="你好" size="sm" keyHint="R" />
          <div className="w-[480px]">
            <RecordCompare onPlayReference={() => speak('你好')} />
          </div>
        </div>
      </Section>

      <Section title="Feedback">
        <div className="flex gap-4">
          <Button variant="secondary" onClick={() => setFb('correct')}>
            Show correct
          </Button>
          <Button variant="secondary" onClick={() => setFb('wrong')}>
            Show wrong
          </Button>
          <Button variant="ghost" onClick={() => setFb(null)}>
            Hide
          </Button>
        </div>
        {fb && (
          <FeedbackBar kind={fb} title={fb === 'correct' ? 'Correct' : 'Not quite — nǐ hǎo'}>
            {fb === 'wrong' && (
              <Button variant="ghost" keyHint="O">
                I knew that
              </Button>
            )}
            <Button keyHint="Space">Continue</Button>
          </FeedbackBar>
        )}
      </Section>

      <Section title="Banners">
        <div className="flex flex-col gap-3">
          <Banner title="Storage is persistent">Your progress is protected from automatic cleanup.</Banner>
          <Banner kind="warning" title="New lessons paused">
            Clear 42 more reviews to unlock today’s lesson.
          </Banner>
          <Banner kind="error" title="Wrong address">
            Open the app at http://localhost:5317 — data lives there.
          </Banner>
        </div>
      </Section>

      <Section title="Progress, seal and stats">
        <div className="flex items-center gap-12">
          <ProgressRing value={0.62} label="62 of 90 minutes" />
          <span key={sealKey} onClick={() => setSealKey((k) => k + 1)}>
            <SealStamp />
          </span>
          <div className="grid w-[520px] grid-cols-3 gap-3">
            <StatCard label="Streak" value="12 days" />
            <StatCard label="Due" value="148" sub="≈ 20 min" />
            <StatCard label="Retention" value="91%" sub="30 days" />
          </div>
        </div>
      </Section>

      <Section title="Choice grid">
        <ChoiceGrid
          options={['妈', '马', '吗', '骂', '麻', '码'].map((h) => (
            <span key={h} className="font-hanzi text-4xl">
              {h}
            </span>
          ))}
          states={['correct', 'wrong', 'dim', 'dim', 'dim', 'dim']}
          onPick={() => {}}
        />
      </Section>

      <Section title="Tile bank">
        <TileBank
          tiles={['我', '是', '学生', '老师', '你']}
          placed={placed}
          onPlace={(i) => setPlaced((p) => [...p, i])}
          onRemoveLast={() => setPlaced((p) => p.slice(0, -1))}
        />
      </Section>

      <Section title="Pinyin input">
        <div className="w-96">
          <PinyinInput value={raw} onChange={setRaw} onSubmit={() => {}} />
          <div className="mt-2 text-sm text-ink-700">raw: {raw}</div>
        </div>
      </Section>

      <Section title="WritingPad — write 人 (graded)">
        <WriteDemo />
      </Section>

      <Section title="Lesson nodes">
        <div className="w-[640px]">
          <LessonNode index={1} title="Greetings" preview="你 好 我 是" state="completed" />
          <LessonNode index={2} title="Numbers" preview="一 二 三" state="weak" />
          <LessonNode index={3} title="Family" preview="爸爸 妈妈" state="available" />
          <LessonNode index={4} title="Food" state="locked" />
        </div>
      </Section>

      <Section title="Heatmap">
        <Heatmap
          label="Tone confusion"
          rows={['T1', 'T2', 'T3', 'T4', 'T5']}
          cols={['T1', 'T2', 'T3', 'T4', 'T5']}
          values={[
            [0.9, 0.1, 0, 0, 0],
            [0.05, 0.7, 0.25, 0, 0],
            [0, 0.35, 0.6, 0.05, 0],
            [0, 0, 0.05, 0.95, 0],
            [null, 0.1, 0.1, 0.2, 0.6],
          ]}
        />
      </Section>
    </div>
  );
}
