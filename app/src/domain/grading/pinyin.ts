/**
 * Reading-card grading (SPEC §11.3): typed numbered pinyin compared syllable by syllable against the
 * citation reading, its spoken tone-sandhi forms (一, 不, 3-3), the Taiwan reading and 儿化 as written.
 */
import { markSyllable, parseSyllable, type Syllable, type Tone } from '../pinyin/marks';

export type SyllableResult = {
  expected: Syllable;
  given?: Syllable;
  ok: boolean;
  tags: ('initial' | 'final' | 'tone' | 'syllable')[];
};
export type ReadingResult = {
  correct: boolean;
  syllables: SyllableResult[];
  note?: string;
  matched: 'citation' | 'sandhi' | 'taiwan' | null;
  errorTags: string[];
};

const INITIALS = [
  'zh',
  'ch',
  'sh',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'j',
  'q',
  'x',
  'r',
  'z',
  'c',
  's',
  'y',
  'w',
];
export function splitInitial(base: string): [string, string] {
  const i = INITIALS.find((x) => base.startsWith(x) && base.length > x.length);
  return i ? [i, base.slice(i.length)] : ['', base];
}

const norm = (s: string) => s.toLowerCase().replace(/u:|v/g, 'ü');

/** Tokenise raw input into (letters, tone?) chunks: digits, spaces and apostrophes end a chunk. */
function chunks(raw: string): { letters: string; tone?: Tone }[] {
  const out: { letters: string; tone?: Tone }[] = [];
  for (const m of norm(raw).matchAll(/([a-zü]+)([0-5])?/g)) {
    const d = m[2] === undefined ? undefined : Number(m[2]);
    out.push({ letters: m[1]!, tone: d === undefined ? undefined : ((d === 0 ? 5 : d) as Tone) });
  }
  return out;
}

/**
 * Align chunks to the expected syllables. A chunk may span several expected syllables when the learner
 * left out a digit ("dongxi1"): only the last one gets the chunk's tone, the others count as toneless.
 */
function align(raw: string, expected: Syllable[]): ({ base: string; tone?: Tone } | undefined)[] {
  const cs = chunks(raw);
  const out: ({ base: string; tone?: Tone } | undefined)[] = [];
  let e = 0;
  for (const c of cs) {
    let rest = c.letters;
    const parts: string[] = [];
    while (rest && e + parts.length < expected.length) {
      const exp = expected[e + parts.length]!.base;
      if (rest.startsWith(exp) && rest !== exp) {
        parts.push(exp);
        rest = rest.slice(exp.length);
      } else break;
    }
    parts.push(rest);
    parts.forEach((p, i) => out.push({ base: p, tone: i === parts.length - 1 ? c.tone : undefined }));
    e += parts.length;
  }
  return out;
}

/** Spoken tone-sandhi variants of a reading: 一 (yi1), 不 (bu4) and 3-3 sequences. */
export function sandhiVariant(syls: Syllable[], chars?: string): Syllable[] {
  const out = syls.map((s) => ({ ...s }));
  for (let i = 0; i < out.length - 1; i++) {
    const s = out[i]!;
    const next = syls[i + 1]!;
    const ch = chars?.[i];
    if (s.base === 'yi' && syls[i]!.tone === 1 && (ch === undefined || ch === '一') && next.tone !== 5)
      s.tone = next.tone === 4 ? 2 : 4;
    else if (s.base === 'bu' && syls[i]!.tone === 4 && (ch === undefined || ch === '不') && next.tone === 4) s.tone = 2;
  }
  // 3-3: every 3 followed by a 3 becomes 2, scanning from the right (你好 → ní hǎo).
  for (let i = out.length - 2; i >= 0; i--) if (out[i]!.tone === 3 && syls[i + 1]!.tone === 3) out[i]!.tone = 2;
  return out;
}

function compare(expected: Syllable[], given: ({ base: string; tone?: Tone } | undefined)[]): SyllableResult[] {
  return expected.map((exp, i) => {
    const g = given[i];
    if (!g) return { expected: exp, ok: false, tags: ['syllable'] };
    const tags: SyllableResult['tags'] = [];
    if (g.base !== exp.base) {
      const [ei, ef] = splitInitial(exp.base);
      const [gi, gf] = splitInitial(g.base);
      if (ei !== gi) tags.push('initial');
      if (ef !== gf) tags.push('final');
    }
    // Neutral tone: 5, 0 or no digit — but only where the expected tone is 5.
    const tone = g.tone ?? 5;
    if (tone !== exp.tone) tags.push('tone');
    return { expected: exp, given: { base: g.base, tone }, ok: tags.length === 0, tags };
  });
}

export function gradeReading(raw: string, word: { simp: string; pinyin: string; pinyinTW?: string }): ReadingResult {
  const citation = word.pinyin.split(/\s+/).map(parseSyllable);
  const candidates: { syls: Syllable[]; kind: ReadingResult['matched'] }[] = [{ syls: citation, kind: 'citation' }];
  const sandhi = sandhiVariant(citation, word.simp);
  if (sandhi.some((s, i) => s.tone !== citation[i]!.tone)) candidates.push({ syls: sandhi, kind: 'sandhi' });
  if (word.pinyinTW) candidates.push({ syls: word.pinyinTW.split(/\s+/).map(parseSyllable), kind: 'taiwan' });

  let best: { res: SyllableResult[]; kind: ReadingResult['matched'] } | null = null;
  for (const c of candidates) {
    const res = compare(c.syls, align(raw, c.syls));
    const extra = align(raw, c.syls).length > c.syls.length;
    if (res.every((r) => r.ok) && !extra) {
      best = { res, kind: c.kind };
      break;
    }
    if (!best || res.filter((r) => r.ok).length > best.res.filter((r) => r.ok).length) best = { res, kind: null };
  }
  const res = best!.res;
  const correct = best!.kind !== null;
  const note =
    best!.kind === 'sandhi'
      ? `Spoken: ${sandhi.map(markSyllable).join(' ')} — written ${citation.map(markSyllable).join(' ')}`
      : best!.kind === 'taiwan'
        ? `Taiwan reading — mainland: ${citation.map(markSyllable).join(' ')}`
        : undefined;
  const errorTags = correct ? [] : [...new Set(res.flatMap((r) => r.tags))];
  return {
    correct,
    syllables: correct ? res : compare(citation, align(raw, citation)),
    note,
    matched: best!.kind,
    errorTags,
  };
}
