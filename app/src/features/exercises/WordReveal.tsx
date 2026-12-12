import { useApp } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { AudioButton } from '../../design/components/AudioButton';
import { HanziDisplay } from '../../design/components/HanziDisplay';
import { Pinyin } from '../../design/components/Pinyin';
import type { Word } from '../../domain/content/types';
import { wordAudio } from '../../audio/sources';

/** The answer side of a word card: reading(s), meanings, classifiers, Taiwan note, one example. */
export function WordReveal({
  word,
  showHanzi = false,
  example = true,
}: {
  word: Word;
  showHanzi?: boolean;
  example?: boolean;
}) {
  const { content } = useApp();
  const { region, pron, toneColors } = usePrefs();
  const tw = region === 'taiwan' && word.pinyinTW;
  const sentence = example ? content.sentencesByWord.get(word.id)?.[0] : undefined;
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {showHanzi && <HanziDisplay simp={word.simp} trad={word.trad} region={region} />}
      <div className="flex items-center gap-4">
        <Pinyin
          numbered={tw ? word.pinyinTW! : word.pinyin}
          zhuyin={tw ? word.zhuyinTW : word.zhuyin}
          display={pron}
          toneColors={toneColors}
          className="text-2xl"
        />
        <AudioButton src={wordAudio(word, region)} text={word.simp} keyHint="R" />
      </div>
      {word.pinyinTW && (
        <div className="text-sm text-ink-700">
          {region === 'taiwan' ? 'Mainland' : 'Taiwan'}:{' '}
          <Pinyin numbered={tw ? word.pinyin : word.pinyinTW} toneColors={toneColors} className="text-sm" />
        </div>
      )}
      <ul className="max-w-xl text-lg text-ink-900">
        {word.meanings.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      {word.classifiers.length > 0 && (
        <div className="text-sm text-ink-700">
          Measure word: <span className="font-hanzi">{word.classifiers.join('、')}</span>
        </div>
      )}
      {word.twVariant && (
        // In Taiwan mode the Taiwan term comes first (§12.1).
        <div
          className={`rounded-sm border border-gold-500 px-3 py-1 text-ink-700 ${region === 'taiwan' ? 'order-first text-xl' : 'text-sm'}`}
        >
          TW: <span className="font-hanzi-tc">{word.twVariant.trad}</span>{' '}
          <Pinyin
            numbered={word.twVariant.pinyin}
            toneColors={toneColors}
            className={region === 'taiwan' ? 'text-xl' : 'text-sm'}
          />
          {word.twVariant.note && <span> — {word.twVariant.note}</span>}
        </div>
      )}
      {sentence && (
        <div className="mt-2 max-w-xl border-t border-paper-200 pt-3">
          <div lang="zh-CN" className="font-hanzi text-xl text-ink-900">
            {region === 'taiwan' ? sentence.trad : sentence.simp}
          </div>
          <div className="text-sm text-ink-700">{sentence.en}</div>
        </div>
      )}
    </div>
  );
}
