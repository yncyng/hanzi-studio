import { markSyllable, parseSyllable } from './marks';

/** Keys the pinyin field accepts; everything else is ignored. */
export const PINYIN_KEY = /^[a-zA-Z0-5:' ]$/;

/**
 * Render raw typed input ("ni3hao") for display: a syllable that has been closed by a tone digit
 * gets its mark ("nǐhao"); the open tail stays as typed. `v` and `u:` show as ü.
 */
export function displayFromRaw(raw: string): string {
  return raw.replace(/([a-zü:v]+)([0-5])|([a-zü:v]+)/gi, (_m, closed: string, digit: string, open: string) => {
    if (closed) return markSyllable(parseSyllable(closed + digit));
    return open.toLowerCase().replace(/u:|v/g, 'ü');
  });
}
