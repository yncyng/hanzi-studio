/** The zhuyin module (SPEC §12.4): EX-ZY-SYMBOL, EX-ZY-SPELL and EX-ZY-TYPE. Practice attempts only. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useKeys } from '../../app/useKeys';
import { playClip } from '../../audio/player';
import { contentBase } from '../../data/content';
import { Button } from '../../design/components/Button';
import { ChoiceGrid, type ChoiceState } from '../../design/components/ChoiceGrid';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import { TileBank } from '../../design/components/TileBank';
import type { Syllable, Word } from '../../domain/content/types';
import { shuffle } from '../../domain/grading/sentences';
import {
  FIRST_TONE,
  KEY_GLYPH,
  MARK_SOUND,
  ROWS,
  SYMBOL_SOUND,
  SYMBOLS,
  symbolResults,
  TONE_MARKS,
  typedForm,
  typedSyllables,
} from '../../domain/zhuyin/zhuyin';
import { playWord } from '../exercises/CardExercises';

export type ZhuyinResult = { itemId: string; correct: boolean; symbols: [string, boolean][] };

const play = (s?: Syllable) => void (s && playClip(`${contentBase()}/${s.audio}`));

/** EX-ZY-SYMBOL: hear a sound, pick its symbol (or a tone, pick its mark). */
export function ZhuyinSymbol({ glyph, onResult }: { glyph: string; onResult: (r: ZhuyinResult) => void }) {
  const { content } = useApp();
  const isMark = TONE_MARKS.includes(glyph);
  const syl = content.syllables.find((s) => s.pinyin === (SYMBOL_SOUND[glyph] ?? MARK_SOUND[glyph]));
  const [options] = useState(() => {
    if (isMark) return TONE_MARKS;
    // ㄝ is heard as "ye", so ㄧ would be a fair answer to it too.
    const others = SYMBOLS.filter((g) => g !== glyph && !(glyph === 'ㄝ' && g === 'ㄧ'));
    return shuffle([glyph, ...shuffle(others, Math.random).slice(0, 5)], Math.random);
  });
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => play(syl), [syl]);
  const pick = (i: number) => {
    if (picked !== null || i >= options.length) return;
    setPicked(i);
    const correct = options[i] === glyph;
    onResult({ itemId: syl?.id ?? glyph, correct, symbols: [[glyph, correct]] });
  };
  useKeys({ ...Object.fromEntries([...'123456'].map((k, i) => [k, () => pick(i)])), r: () => play(syl) });
  const states: ChoiceState[] = options.map((g, i) =>
    picked === null ? 'idle' : g === glyph ? 'correct' : i === picked ? 'wrong' : 'dim',
  );
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">{isMark ? 'Which tone mark do you hear?' : 'Which symbol do you hear?'}</div>
      <Button variant="secondary" keyHint="R" onClick={() => play(syl)}>
        Play again
      </Button>
      <div className="w-[640px]">
        <ChoiceGrid
          columns={isMark ? 4 : 3}
          options={options.map((g) => (
            <span key={g} lang="zh-TW" className="font-hanzi text-4xl text-ink-900">
              {g}
            </span>
          ))}
          states={states}
          onPick={pick}
        />
      </div>
      {picked !== null && syl && <Pinyin numbered={syl.pinyin} zhuyin={syl.zhuyin} display="both" />}
    </div>
  );
}

/** EX-ZY-SPELL: build a syllable's zhuyin from symbol tiles. */
export function ZhuyinSpell({ syl, onResult }: { syl: Syllable; onResult: (r: ZhuyinResult) => void }) {
  const [tiles] = useState(() => {
    const own = [...syl.zhuyin];
    const pool = [...SYMBOLS, ...TONE_MARKS].filter((g) => !own.includes(g));
    return shuffle([...own, ...shuffle(pool, Math.random).slice(0, 4)], Math.random);
  });
  const [placed, setPlaced] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const undo = () => !done && setPlaced((p) => p.slice(0, -1));
  const place = (i: number) => !done && i < tiles.length && !placed.includes(i) && setPlaced((p) => [...p, i]);
  const check = () => {
    if (done || !placed.length) return;
    setDone(true);
    play(syl);
    const given = placed.map((i) => tiles[i]!).join('');
    onResult({
      itemId: syl.id,
      correct: given === syl.zhuyin,
      symbols: symbolResults([syl.zhuyin], [given]),
    });
  };
  useKeys({
    ...Object.fromEntries(tiles.map((_, i) => [String(i + 1), () => place(i)])),
    Backspace: undo,
    Enter: check,
  });
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="label-caps">Spell it in zhuyin</div>
      <Pinyin numbered={syl.pinyin} className="text-4xl" />
      <div className="w-[640px]">
        <TileBank tiles={tiles} placed={placed} onPlace={place} onRemoveLast={undo} />
      </div>
      {done ? (
        <span lang="zh-TW" className="font-hanzi text-4xl text-ink-900">
          {syl.zhuyin}
        </span>
      ) : (
        <Button onClick={check} keyHint="Enter" disabled={!placed.length}>
          Check
        </Button>
      )}
    </div>
  );
}

const keyLabel = (code: string) =>
  code.replace(/Digit|Key/, '').replace(/Minus|Semicolon|Comma|Period|Slash/, (c) => {
    return { Minus: '-', Semicolon: ';', Comma: ',', Period: '.', Slash: '/' }[c]!;
  });

/** EX-ZY-TYPE: type a known word on the 大千 layout. Reads physical key codes, so no input method is needed. */
export function ZhuyinType({ word, onResult }: { word: Word; onResult: (r: ZhuyinResult) => void }) {
  const { region } = usePrefs();
  const readings = useMemo(() => {
    const cn = typedForm(word.zhuyin);
    const tw = word.zhuyinTW ? typedForm(word.zhuyinTW) : cn;
    return region === 'taiwan' ? [tw, cn] : [cn, tw]; // both count (§12.1); the region's own is the one shown
  }, [word, region]);
  const [typed, setTyped] = useState<string[]>([]);
  const [last, setLast] = useState('');
  const [done, setDone] = useState(false);
  const press = (code: string) => {
    if (done) return;
    setLast(code);
    if (code === 'Backspace') setTyped((t) => t.slice(0, -1));
    else if (code === 'Enter') check();
    else setTyped((t) => [...t, KEY_GLYPH.get(code)!]);
  };
  const check = () => {
    if (!typed.length) return;
    const given = typedSyllables(typed);
    const hit = readings.find((r) => r.join('') === given.join(''));
    setDone(true);
    playWord(word, region);
    onResult({ itemId: word.id, correct: !!hit, symbols: symbolResults(hit ?? readings[0]!, given) });
  };
  const onCode = useRef(press);
  useEffect(() => {
    onCode.current = press;
  });
  useEffect(() => {
    if (done) return; // the keys go back to the screen (Space continues)
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!KEY_GLYPH.has(e.code) && e.code !== 'Backspace' && e.code !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) onCode.current(e.code);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done]);
  const zhuyin = region === 'taiwan' && word.zhuyinTW ? word.zhuyinTW : word.zhuyin;
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="label-caps">Type it on the 大千 keyboard</div>
      <HanziDisplay simp={word.simp} trad={word.trad} region={region} />
      <div className="text-ink-700">{word.meanings[0]}</div>
      <div
        role="group"
        aria-label="Your answer"
        lang="zh-TW"
        className="min-h-14 min-w-[320px] whitespace-pre border-b border-gold-500 pb-2 text-center font-hanzi text-3xl text-ink-900"
      >
        {typed.map((g) => (g === FIRST_TONE ? 'ˉ ' : TONE_MARKS.includes(g) ? `${g} ` : g)).join('')}
      </div>
      {done && (
        <span lang="zh-TW" className="font-hanzi text-3xl text-ink-900">
          {zhuyin}
        </span>
      )}
      <div className="flex flex-col items-center gap-1.5" role="group" aria-label="大千 keyboard">
        {ROWS.map((row, r) => (
          <div key={r} className="flex gap-1.5">
            {row.map(([code, g]) => (
              <button
                key={code}
                type="button"
                // Keeps focus off the key, or the space bar would press it again.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => press(code)}
                className={`flex h-14 items-center justify-center gap-1.5 rounded-sm border border-gold-500 ${code === 'Space' ? 'w-80' : 'w-14'} ${last === code ? 'bg-gold-300' : 'bg-paper-50 hover:bg-paper-100'}`}
              >
                <span className="text-xs text-ink-700">{code === 'Space' ? 'Space' : keyLabel(code)}</span>
                <span lang="zh-TW" className="font-hanzi text-xl text-ink-900">
                  {g === FIRST_TONE ? 'ˉ first tone' : g}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
      {!done && (
        <Button onClick={check} keyHint="Enter" disabled={!typed.length}>
          Check
        </Button>
      )}
    </div>
  );
}
