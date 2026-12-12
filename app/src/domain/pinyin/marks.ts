/** Numbered pinyin ↔ tone-marked pinyin. Pure; no dependencies. */

const MARKS: Record<string, string> = {
  a: 'āáǎàa',
  e: 'ēéěèe',
  i: 'īíǐìi',
  o: 'ōóǒòo',
  u: 'ūúǔùu',
  ü: 'ǖǘǚǜü',
};

export type Tone = 1 | 2 | 3 | 4 | 5;

export type Syllable = { base: string; tone: Tone };

/** Parse one numbered syllable such as "lv4", "nu:3", "ma" (no digit → tone 5), "ma0". */
export function parseSyllable(raw: string): Syllable {
  const m = /^([a-zü:]+?)([0-5])?$/i.exec(raw.trim());
  if (!m) return { base: raw.toLowerCase(), tone: 5 };
  const base = m[1]!.toLowerCase().replace(/u:|v/g, 'ü');
  const d = m[2] ? Number(m[2]) : 5;
  return { base, tone: (d === 0 ? 5 : d) as Tone };
}

/** Put the tone mark on the right vowel: a/e first, then "ou" → o, else the last vowel. */
export function markSyllable({ base, tone }: Syllable): string {
  if (tone === 5) return base;
  let idx = base.search(/[ae]/);
  if (idx < 0) idx = base.indexOf('ou');
  if (idx < 0) {
    for (let i = base.length - 1; i >= 0; i--) if (MARKS[base[i]!]) return replaceAt(base, i, tone);
    return base;
  }
  return replaceAt(base, idx, tone);
}

function replaceAt(s: string, i: number, tone: Tone) {
  return s.slice(0, i) + MARKS[s[i]!]![tone - 1] + s.slice(i + 1);
}

/** "ni3 hao3" → "nǐ hǎo"; keeps separators. */
export function numberedToMarked(numbered: string): string {
  return numbered.replace(/[a-zü:]+[0-5]?/gi, (s) => {
    const syl = parseSyllable(s);
    const out = markSyllable(syl);
    return s[0] === s[0]!.toUpperCase() && /[A-Z]/.test(s[0]!) ? out[0]!.toUpperCase() + out.slice(1) : out;
  });
}

/** Split numbered pinyin into syllables ("ai4 xin1" → [{ai,4},{xin,1}]). */
export function splitNumbered(numbered: string): Syllable[] {
  return numbered.trim().split(/\s+/).filter(Boolean).map(parseSyllable);
}
