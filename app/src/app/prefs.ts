import { useSetting } from './AppData';
import type { PronDisplay } from '../design/components/Pinyin';
import type { Region } from '../design/components/HanziDisplay';

/** Presentation preferences (SPEC §18.8). Region changes presentation only, never grading (§12.1). */
export function usePrefs() {
  return {
    region: useSetting<Region>('region', 'global'),
    pron: useSetting<PronDisplay>('pronDisplay', 'pinyin'),
    toneColors: useSetting<boolean>('toneColors', true),
    newPerDay: useSetting<number>('newPerDay', 8),
    preset: useSetting<60 | 90 | 120>('planPreset', 90),
    leniency: useSetting<number>('writingLeniency', 1),
  };
}
