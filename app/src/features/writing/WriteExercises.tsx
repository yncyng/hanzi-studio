/** EX-WRITE (writing card) and EX-TRACE (guided tracing). */
import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { wordAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import type { Character, Word } from '../../domain/content/types';
import { writingRating } from '../../domain/srs/ratings';
import { useApp } from '../../app/AppData';
import { playWord, type Answer } from '../exercises/CardExercises';
import { CharFacts } from './CharFacts';
import { WritingPad, type WritingPadHandle, type WriteResult } from './WritingPad';

/**
 * A character's prompt: its own word if it is one (`word`), else the first word that teaches it (`first`). Earliest
 * lesson, not most common: the most common one may not have been taught yet.
 */
export function useCharPrompt(char: Character) {
  const { content } = useApp();
  const lessonOf = (w: Word) => content.lessonById.get(w.lessonId ?? '')?.index ?? Infinity;
  const words = [...content.words.values()]
    .filter((w) => w.charIds.includes(char.id))
    .sort((a, b) => lessonOf(a) - lessonOf(b) || 0);
  const single = words.find((w) => w.simp === char.char && w.lessonId);
  const word = single ?? words[0];
  const idx = word ? [...word.simp].indexOf(char.char) : -1;
  return {
    word,
    first: words[0],
    syllable: word && idx >= 0 ? word.pinyin.split(' ')[idx]! : '',
    meaning: single?.meanings[0] ?? char.definition ?? word?.meanings[0] ?? '',
  };
}

export function WriteCardExercise({
  char,
  onAnswer,
  answered,
}: {
  char: Character;
  onAnswer: (a: Answer) => void;
  answered: Answer | null;
}) {
  const { leniency, toneColors, region } = usePrefs();
  const { word, syllable, meaning } = useCharPrompt(char);
  const pad = useRef<WritingPadHandle>(null);
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
  }, []);
  const [done, setDone] = useState<WriteResult | null>(null);
  const finish = (r: WriteResult) => {
    setDone(r);
    const rating = writingRating(r.mistakes, r.hintUsed);
    onAnswer({
      rating,
      grader: 'auto',
      responseMs: Math.round(performance.now() - start.current),
      errorTags: r.mistakes ? ['stroke-shape'] : [],
      correct: rating > 1,
      title: r.hintUsed
        ? 'Hint used — counted as Again'
        : r.mistakes === 0
          ? 'Perfect'
          : `${r.mistakes} stroke mistake${r.mistakes > 1 ? 's' : ''}`,
    });
  };
  useKeys({ h: () => !answered && pad.current?.hint(), r: () => word && playWord(word, region) });
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="label-caps">Write the character</div>
      <div className="flex items-center gap-4 text-xl">
        <span className="text-ink-900">{meaning}</span>
        {syllable && <Pinyin numbered={syllable} toneColors={toneColors} className="text-2xl" />}
        <AudioButton src={word && wordAudio(word, region)} text={word?.simp ?? char.char} keyHint="R" />
        {word && word.simp !== char.char && (
          <span className="text-sm text-ink-700">in {word.simp.replace(char.char, '＿')}</span>
        )}
      </div>
      <WritingPad ref={pad} char={char.char} mode="write" leniency={leniency} onComplete={finish} />
      {!done && (
        <Button variant="ghost" keyHint="H" onClick={() => pad.current?.hint()}>
          Hint (counts as Again)
        </Button>
      )}
      {char.strokeOrderNote && <div className="text-sm text-ink-700">Taiwan stroke order: {char.strokeOrderNote}</div>}
    </div>
  );
}

/** Beside the tracing pad: what the character means and sounds like, in a word the learner knows. */
function CharCard({ char, word, onPlay }: { char: Character; word: Word; onPlay: () => void }) {
  const { region, toneColors } = usePrefs();
  const pinyin = region === 'taiwan' && word.pinyinTW ? word.pinyinTW : word.pinyin;
  return (
    <aside className="flex w-[320px] flex-col gap-4 rounded-md border border-gold-500 bg-paper-100 p-5">
      <div>
        <Pinyin
          numbered={pinyin.split(' ')[[...word.simp].indexOf(char.char)] ?? pinyin}
          toneColors={toneColors}
          className="text-2xl"
        />
        <div className="text-lg text-ink-900">{char.definition ?? word.meanings[0]}</div>
      </div>
      {word.simp !== char.char && (
        <div className="border-t border-paper-200 pt-3">
          <HanziDisplay simp={word.simp} trad={word.trad} region={region} size="inline" />
          <Pinyin numbered={pinyin} toneColors={toneColors} className="ml-3 text-base" />
          <div className="text-ink-700">{word.meanings[0]}</div>
        </div>
      )}
      <div>
        <Button variant="secondary" keyHint="R" onClick={onPlay}>
          Hear it again
        </Button>
      </div>
      <div className="border-t border-paper-200 pt-3">
        <CharFacts char={char} />
      </div>
    </aside>
  );
}

/**
 * EX-TRACE: trace with the outline; returns the result (a practice attempt, never an FSRS review). The word that
 * first teaches the character plays when the character opens, and again on R.
 */
export function TraceExercise({
  char,
  onDone,
  size = 640,
}: {
  char: Character;
  onDone: (r: WriteResult) => void;
  size?: number;
}) {
  const { leniency, region } = usePrefs();
  const word = useCharPrompt(char).first;
  const hear = () => word && playWord(word, region);
  useEffect(() => {
    if (word) playWord(word, region);
  }, [word, region]);
  const pad = useRef<WritingPadHandle>(null);
  const [mode, setMode] = useState<'animate' | 'trace'>('animate');
  useKeys({ u: () => pad.current?.undo(), h: () => pad.current?.hint(), r: hear });
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-start gap-10">
        <WritingPad
          key={mode}
          ref={pad}
          char={char.char}
          mode={mode}
          size={size}
          leniency={leniency}
          onComplete={onDone}
        />
        {word && <CharCard char={char} word={word} onPlay={hear} />}
      </div>
      <div className="flex gap-3">
        {mode === 'animate' ? (
          // Keyed, or React turns it into "Undo stroke" with the focus still on it, and Space undoes instead of continuing.
          <Button key="start" onClick={() => setMode('trace')}>
            Trace it
          </Button>
        ) : (
          <>
            <Button variant="ghost" keyHint="U" onClick={() => pad.current?.undo()}>
              Undo stroke
            </Button>
            <Button variant="ghost" onClick={() => setMode('animate')}>
              Watch again
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
