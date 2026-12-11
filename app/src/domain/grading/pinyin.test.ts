import { describe, expect, test } from 'vitest';
import { gradeReading } from './pinyin';

const w = (simp: string, pinyin: string, pinyinTW?: string) => ({ simp, pinyin, pinyinTW });

describe('§11.3 pinyin acceptance', () => {
  test.each([
    ['ni3hao3', true],
    ['ni3 hao3', true],
    ['NI3 HAO3', true],
    ["ni3'hao3", true],
    ['ni2 hao3', true], // spoken 3-3 sandhi
    ['ni3 hao4', false],
    ['ni hao3', false], // missing tone on a non-neutral syllable
    ['li3 hao3', false],
  ])('你好 %s → %s', (raw, ok) => expect(gradeReading(raw, w('你好', 'ni3 hao3')).correct).toBe(ok));

  test('sandhi acceptance carries a note', () => {
    const r = gradeReading('ni2hao3', w('你好', 'ni3 hao3'));
    expect(r.matched).toBe('sandhi');
    expect(r.note).toContain('ní hǎo');
  });

  test('ü as v or u:', () => {
    expect(gradeReading('lv4', w('绿', 'lü4')).correct).toBe(true);
    expect(gradeReading('lu:4', w('绿', 'lü4')).correct).toBe(true);
    expect(gradeReading('nv3er2', w('女儿', 'nü3 er2')).correct).toBe(true);
  });

  test('neutral tone: 5, 0 or no digit, only where expected', () => {
    for (const raw of ['xie4xie5', 'xie4xie0', 'xie4xie', 'xie4 xie'])
      expect(gradeReading(raw, w('谢谢', 'xie4 xie5')).correct).toBe(true);
    expect(gradeReading('xie4xie4', w('谢谢', 'xie4 xie5')).correct).toBe(false);
    expect(gradeReading('dongxi1', w('东西', 'dong1 xi5')).correct).toBe(false);
  });

  test('一 and 不 sandhi', () => {
    expect(gradeReading('yi1ding4', w('一定', 'yi1 ding4')).correct).toBe(true);
    expect(gradeReading('yi2ding4', w('一定', 'yi1 ding4')).matched).toBe('sandhi');
    expect(gradeReading('yi4qi3', w('一起', 'yi1 qi3')).correct).toBe(true);
    expect(gradeReading('bu2dui4', w('不对', 'bu4 dui4')).correct).toBe(true);
    expect(gradeReading('bu2hao3', w('不好', 'bu4 hao3')).correct).toBe(false);
  });

  test('Taiwan reading accepted', () => {
    const r = gradeReading('xing1qi2', w('星期', 'xing1 qi1', 'xing1 qi2'));
    expect(r.correct).toBe(true);
    expect(r.matched).toBe('taiwan');
  });

  test('erhua as written', () => {
    expect(gradeReading('na3r', w('哪儿', 'na3 r5')).correct).toBe(true);
    expect(gradeReading('na3 r5', w('哪儿', 'na3 r5')).correct).toBe(true);
  });

  test('error tags: initial, final, tone', () => {
    expect(gradeReading('zi3', w('子', 'zi3')).errorTags).toEqual([]);
    expect(gradeReading('ci3', w('子', 'zi3')).errorTags).toEqual(['initial']);
    expect(gradeReading('zao3', w('早', 'zao3')).correct).toBe(true);
    expect(gradeReading('zou3', w('早', 'zao3')).errorTags).toEqual(['final']);
    expect(gradeReading('ma1', w('马', 'ma3')).errorTags).toEqual(['tone']);
  });
});
