/** Tone exercises (SPEC §9.3): EX-TONE-SINGLE and EX-TONE-PAIR. Practice attempts only; they feed ToneStat. */
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../app/AppData';
import { useKeys } from '../../app/useKeys';
import { playClip, speak } from '../../audio/player';
import { wordAudio } from '../../audio/sources';
import { Button } from '../../design/components/Button';
import { KeyHint } from '../../design/components/KeyHint';
import { Pinyin } from '../../design/components/Pinyin';
import { contentBase } from '../../data/content';
import type { Syllable, Word } from '../../domain/content/types';
import { markSyllable, parseSyllable } from '../../domain/pinyin/marks';
import { sandhiVariant } from '../../domain/grading/pinyin';

export type ToneResult = { correct: boolean; toneKey: string; itemId: string };
const TONE_NAMES = ['', '1 ˉ high', '2 ˊ rising', '3 ˇ dipping', '4 ˋ falling', '5 · neutral'];

function playSyllable(s: Syllable) {
  void playClip(`${contentBase()}/${s.audio}`);
}

/** EX-TONE-SINGLE: a recorded syllable plays; pick its tone with 1–5. */
export function ToneSingle({ syl, onResult }: { syl: Syllable; onResult: (r: ToneResult) => void }) {
  const [answer, setAnswer] = useState<number | null>(null);
  useEffect(() => playSyllable(syl), [syl]);
  const pick = (t: number) => {
    if (answer !== null) return;
    setAnswer(t);
    onResult({ correct: t === syl.tone, toneKey: `T${syl.tone}>T${t}`, itemId: syl.id });
  };
  useKeys({
    ...Object.fromEntries([1, 2, 3, 4, 5].map((t) => [String(t), () => pick(t)])),
    r: () => playSyllable(syl),
  });
  const base = parseSyllable(syl.pinyin).base;
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Which tone?</div>
      <div className="text-4xl text-ink-900">{answer === null ? base : markSyllable(parseSyllable(syl.pinyin))}</div>
      <Button variant="secondary" keyHint="R" onClick={() => playSyllable(syl)}>
        Play again
      </Button>
      <div className="grid grid-cols-5 gap-3">
        {[1, 2, 3, 4, 5].map((t) => {
          const state =
            answer === null
              ? ''
              : t === syl.tone
                ? 'border-jade-600 ring-2 ring-jade-600'
                : t === answer
                  ? 'border-umber-600 ring-2 ring-umber-600'
                  : 'opacity-60';
          return (
            <button
              key={t}
              type="button"
              onClick={() => pick(t)}
              className={`flex w-32 flex-col items-center gap-1 rounded-md border border-gold-500 bg-paper-50 p-3 ${state}`}
            >
              <KeyHint k={String(t)} />
              <span style={{ color: `var(--tone-${t})` }} className="text-lg">
                {TONE_NAMES[t]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** EX-TONE-PAIR: a two-syllable word plays; pick its tone pair on a 4 × 5 grid or type two digits. */
export function TonePair({ word, onResult }: { word: Word; onResult: (r: ToneResult) => void }) {
  const tones = word.pinyin.split(' ').map((p) => parseSyllable(p).tone);
  const spoken = sandhiVariant(word.pinyin.split(' ').map(parseSyllable), word.simp).map((s) => s.tone);
  const [answer, setAnswer] = useState<[number, number] | null>(null);
  const [first, setFirst] = useState<number | null>(null);
  const play = () => {
    const src = wordAudio(word);
    if (src) void playClip(src).then((ok) => ok || speak(word.simp));
    else speak(word.simp);
  };
  useEffect(play, [word]);
  const pick = (a: number, b: number) => {
    if (answer) return;
    setAnswer([a, b]);
    // Citation tones, or the spoken sandhi pattern (你好 heard as 2-3), both count.
    const ok = (a === tones[0] && b === tones[1]) || (a === spoken[0] && b === spoken[1]);
    onResult({ correct: ok, toneKey: `P${tones[0]}-${tones[1]}`, itemId: word.id });
  };
  const digit = (d: number) => {
    if (first === null) setFirst(d);
    else pick(first, d);
  };
  useKeys({ ...Object.fromEntries([1, 2, 3, 4, 5].map((t) => [String(t), () => digit(t)])), r: play });
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="label-caps">Which tone pair? (type two digits)</div>
      <div lang="zh-CN" className="font-hanzi text-5xl text-ink-900">
        {word.simp}
      </div>
      {answer && <Pinyin numbered={word.pinyin} className="text-2xl" />}
      <Button variant="secondary" keyHint="R" onClick={play}>
        Play again
      </Button>
      <table className="border-separate border-spacing-1" aria-label="Tone pairs">
        <tbody>
          {[1, 2, 3, 4].map((a) => (
            <tr key={a}>
              {[1, 2, 3, 4, 5].map((b) => {
                const right = answer && ((a === tones[0] && b === tones[1]) || (a === spoken[0] && b === spoken[1]));
                const chosen = answer && answer[0] === a && answer[1] === b;
                return (
                  <td key={b}>
                    <button
                      type="button"
                      onClick={() => pick(a, b)}
                      className={`w-16 rounded-sm border border-gold-500 bg-paper-50 py-2 text-lg tabular-nums ${right ? 'ring-2 ring-jade-600' : chosen ? 'ring-2 ring-umber-600' : 'hover:bg-paper-100'}`}
                    >
                      {a}-{b}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Syllables from the learner's words that have a recording (falls back to all recorded syllables). */
export function useDrillSyllables(learnedWordIds: string[]): Syllable[] {
  const { content } = useApp();
  return useMemo(() => {
    const have = new Map(content.syllables.map((s) => [s.pinyin, s]));
    const out = new Map<string, Syllable>();
    for (const id of learnedWordIds)
      for (const p of content.words.get(id)?.pinyin.split(' ') ?? []) {
        const s = have.get(p);
        if (s) out.set(p, s);
      }
    return out.size >= 8 ? [...out.values()] : content.syllables.filter((s) => s.tone <= 4);
  }, [content, learnedWordIds]);
}
