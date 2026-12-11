/**
 * WritingPad (SPEC §10): HanziWriter on a 米字格 guide. Modes: animate (stroke order), trace (outline shown,
 * U undoes the last stroke) and write (no outline; hint after 3 misses; H shows a hint, which counts as Again).
 */
import HanziWriter from 'hanzi-writer';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { RiceGrid } from '../../design/components/RiceGrid';
import { strokeUrl } from '../../data/content';

export type WriteMode = 'animate' | 'trace' | 'write';
export type WriteResult = { mistakes: number; hintUsed: boolean };
export type WritingPadHandle = { hint(): void; undo(): void; replay(): void };

let loggedPointer = false;
/** §10: log the pointer type once per session so a broken Windows Ink setup can be diagnosed (R6). */
function logPointer(e: PointerEvent) {
  if (loggedPointer) return;
  loggedPointer = true;
  sessionStorage.setItem('hs.pointerType', e.pointerType);
  console.info(`[writing] pointerType: ${e.pointerType}`);
}

const loader = (char: string, onLoad: (d: unknown) => void, onError: (e?: unknown) => void) => {
  fetch(strokeUrl(char))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`no stroke data for ${char}`))))
    .then(onLoad, onError);
};

export function WritingPad({
  char,
  mode,
  size = 640,
  leniency = 1,
  onComplete,
  onStroke,
  ref,
}: {
  char: string;
  mode: WriteMode;
  size?: number;
  leniency?: number;
  onComplete?: (r: WriteResult) => void;
  onStroke?: (n: { strokeNum: number; mistakes: number }) => void;
  ref?: Ref<WritingPadHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const stroke = useRef(0);
  const mistakes = useRef(0);
  const hint = useRef(false);
  const cb = useRef({ onComplete, onStroke });
  useEffect(() => {
    cb.current = { onComplete, onStroke };
  });

  const startQuiz = (from: number) => {
    const w = writer.current;
    if (!w) return;
    stroke.current = from;
    void w.quiz({
      leniency,
      quizStartStrokeNum: from,
      showHintAfterMisses: mode === 'write' ? 3 : 2,
      highlightOnComplete: true,
      onMistake: (d) => {
        mistakes.current += 1;
        // The automatic hint after 3 misses counts as a hint (Again) in graded writing (§10).
        if (mode === 'write' && d.mistakesOnStroke >= 3) hint.current = true;
        cb.current.onStroke?.({ strokeNum: d.strokeNum, mistakes: mistakes.current });
      },
      onCorrectStroke: (d) => {
        stroke.current = d.strokeNum + 1;
        cb.current.onStroke?.({ strokeNum: d.strokeNum + 1, mistakes: mistakes.current });
      },
      onComplete: () => cb.current.onComplete?.({ mistakes: mistakes.current, hintUsed: hint.current }),
    });
  };

  useEffect(() => {
    const el = host.current!;
    el.innerHTML = '';
    mistakes.current = 0;
    hint.current = false;
    const w = HanziWriter.create(el, char, {
      width: size,
      height: size,
      padding: Math.round(size * 0.06),
      showOutline: mode !== 'write',
      showCharacter: mode === 'animate',
      strokeColor: '#1F1A17',
      outlineColor: '#E9DDC3',
      highlightColor: '#B08D4C',
      drawingColor: '#1F1A17',
      drawingWidth: Math.max(4, Math.round(size / 40)),
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      charDataLoader: loader as never,
    });
    writer.current = w;
    if (mode === 'animate') void w.animateCharacter();
    else startQuiz(0);
    return () => {
      w.cancelQuiz();
      writer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, mode, size, leniency]);

  useImperativeHandle(ref, () => ({
    hint: () => {
      hint.current = true;
      void writer.current?.highlightStroke(stroke.current);
    },
    undo: () => {
      if (mode !== 'trace' || !writer.current) return;
      writer.current.cancelQuiz();
      startQuiz(Math.max(0, stroke.current - 1));
    },
    replay: () => void writer.current?.animateCharacter(),
  }));

  return (
    <div
      className="allow-motion relative select-none bg-paper-50"
      style={{ width: size, height: size, touchAction: 'none' }}
      data-writing-pad
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => logPointer(e.nativeEvent)}
    >
      <RiceGrid size={size} />
      <div ref={host} className="absolute inset-0" aria-label={`Writing area for ${char}`} role="img" />
    </div>
  );
}
