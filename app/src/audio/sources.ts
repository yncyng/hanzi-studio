import type { Sentence, Word } from '../domain/content/types';
import { contentBase } from '../data/content';

/** Clip URL for a word, or undefined to fall back to Web Speech (the "TTS" badge). Packs arrive in M6. */
export function wordAudio(word: Word, region: 'global' | 'taiwan' = 'global'): string | undefined {
  const f = (region === 'taiwan' && word.audio?.tw) || word.audio?.cn;
  return f ? `${contentBase()}/${f}` : undefined;
}

export function sentenceAudio(s: Sentence, region: 'global' | 'taiwan' = 'global'): string | undefined {
  const f = (region === 'taiwan' && s.audio?.tw) || s.audio?.cn;
  return f ? `${contentBase()}/${f}` : undefined;
}
