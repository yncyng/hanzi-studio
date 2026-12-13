/** Static content (SPEC §6.2), as emitted by the pipeline into public/content/v{N}/. */

export type Word = {
  id: string;
  simp: string;
  trad: string;
  pinyin: string; // numbered, one syllable per character: "ai4 xin1"
  pinyinTW?: string;
  zhuyin: string;
  zhuyinTW?: string;
  meanings: string[];
  pos: string[];
  classifiers: string[];
  hsk3: 1 | 2 | 3;
  hsk2?: number | null;
  freqRank?: number | null;
  lessonId?: string;
  charIds: string[];
  twVariant?: { simp: string; trad: string; pinyin: string; note?: string };
  audio?: { cn?: string; tw?: string; source?: string };
  sandhiNote?: string;
  tradDiffers: boolean;
};

export type Character = {
  id: string;
  char: string;
  trad: string;
  strokeCount: number;
  radical: string;
  decomposition: string;
  definition?: string;
  etymology?: {
    type: 'pictographic' | 'ideographic' | 'pictophonetic';
    hint?: string;
    semantic?: string;
    phonetic?: string;
  } | null;
  handwriting: boolean;
  hsk3: number;
  firstLessonId?: string;
  strokeOrderNote?: string;
};

export type Syllable = { id: string; pinyin: string; tone: 1 | 2 | 3 | 4 | 5; zhuyin: string; audio: string };

export type Sentence = {
  id: string;
  simp: string;
  trad: string;
  pinyin: string;
  en: string;
  tokens: string[];
  /** The tiles in traditional, where any differs (Taiwan mode, §12.1). */
  tokensTrad?: string[];
  acceptedOrders?: string[][];
  wordIds: string[];
  minLessonIndex: number;
  lessonId: string;
  grammarId?: string;
  source: 'authored' | 'tatoeba';
  sourceRef?: string;
  audio?: { cn?: string; tw?: string };
};

export type GrammarPoint = {
  id: string;
  level: number;
  title: string;
  pattern: string;
  explanation: string;
  official: number[];
  exampleIds: string[];
};

export type Lesson = {
  id: string;
  stage: 1 | 2 | 3;
  index: number;
  title: string;
  theme: string;
  wordIds: string[];
  newCharIds: string[];
  grammarId?: string;
  sentenceIds: string[];
};

export type Manifest = {
  version: number;
  generatedAt: string;
  counts: Record<string, number>;
  stages: number[];
  sources: { name: string; version: string; license: string; sha256: string }[];
  packs: { id: string; bytes: number; files: number }[];
};

export type StageBundle = {
  stage: number;
  words: Word[];
  characters: Character[];
  lessons: Lesson[];
  sentences: Sentence[];
  grammar: GrammarPoint[];
};

export type Content = {
  manifest: Manifest;
  words: Map<string, Word>;
  chars: Map<string, Character>;
  charByHanzi: Map<string, Character>;
  sentences: Map<string, Sentence>;
  grammar: Map<string, GrammarPoint>;
  lessons: Lesson[]; // global order
  lessonById: Map<string, Lesson>;
  sentencesByWord: Map<string, Sentence[]>;
  /** Words some lesson teaches: HSK 3 words are listed before their lessons exist. */
  taughtWords: number;
  syllables: Syllable[];
};

export function indexContent(manifest: Manifest, bundles: StageBundle[], syllables: Syllable[] = []): Content {
  const words = new Map<string, Word>();
  const chars = new Map<string, Character>();
  const sentences = new Map<string, Sentence>();
  const grammar = new Map<string, GrammarPoint>();
  const lessons: Lesson[] = [];
  for (const b of bundles) {
    b.words.forEach((w) => words.set(w.id, w));
    b.characters.forEach((c) => chars.set(c.id, c));
    b.sentences.forEach((s) => sentences.set(s.id, s));
    b.grammar.forEach((g) => grammar.set(g.id, g));
    lessons.push(...b.lessons);
  }
  lessons.sort((a, b) => a.index - b.index);
  const sentencesByWord = new Map<string, Sentence[]>();
  for (const s of sentences.values())
    for (const w of s.wordIds) {
      const list = sentencesByWord.get(w) ?? [];
      list.push(s);
      sentencesByWord.set(w, list);
    }
  return {
    manifest,
    words,
    chars,
    charByHanzi: new Map([...chars.values()].map((c) => [c.char, c])),
    sentences,
    grammar,
    lessons,
    lessonById: new Map(lessons.map((l) => [l.id, l])),
    sentencesByWord,
    taughtWords: [...words.values()].filter((w) => w.lessonId).length,
    syllables,
  };
}
