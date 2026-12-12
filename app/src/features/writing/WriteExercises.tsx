/** EX-WRITE (writing card) and EX-TRACE (guided tracing). */
import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { wordAudio } from '../../audio/sources';
import { AudioButton } from '../../design/components/AudioButton';
import { Button } from '../../design/components/Button';
import { Pinyin } from '../../design/components/Pinyin';
import type { Character } from '../../domain/content/types';
import { writingRating } from '../../domain/srs/ratings';
import { useApp } from '../../app/AppData';
import { playWord, type Answer } from '../exercises/CardExercises';
import { WritingPad, type WritingPadHandle, type WriteResult } from './WritingPad';

/** The most common word that teaches a character: gives the prompt its pinyin and meaning. */
export function useCharPrompt(char: Character) {
  const { content } = useApp();
  const words = [...content.words.values()].filter((w) => w.charIds.includes(char.id));
  const single = words.find((w) => w.simp === char.char);
  const word = single ?? words.sort((a, b) => (a.freqRank ?? 1e9) - (b.freqRank ?? 1e9))[0];
  const idx = word ? [...word.simp].indexOf(char.char) : -1;
  return {
    word,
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

/** EX-TRACE: trace with the outline; returns the result (a practice attempt, never an FSRS review). */
export function TraceExercise({
  char,
  onDone,
  size = 640,
}: {
  char: Character;
  onDone: (r: WriteResult) => void;
  size?: number;
}) {
  const { leniency } = usePrefs();
  const pad = useRef<WritingPadHandle>(null);
  const [mode, setMode] = useState<'animate' | 'trace'>('animate');
  useKeys({ u: () => pad.current?.undo(), h: () => pad.current?.hint() });
  return (
    <div className="flex flex-col items-center gap-4">
      <WritingPad
        key={mode}
        ref={pad}
        char={char.char}
        mode={mode}
        size={size}
        leniency={leniency}
        onComplete={onDone}
      />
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
