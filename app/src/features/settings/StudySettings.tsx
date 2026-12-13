import type { ReactNode } from 'react';
import { useApp } from '../../app/AppData';
import { usePrefs } from '../../app/prefs';
import { useSetting, type Theme } from '../../app/AppData';
import { Section } from './Settings';

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-6 border-b border-paper-200 py-3">
      <span>
        <span className="block text-ink-900">{label}</span>
        {hint && <span className="block text-sm text-ink-700">{hint}</span>}
      </span>
      <span className="flex items-center gap-3 text-ink-700">{children}</span>
    </label>
  );
}

const select = 'rounded-sm border border-gold-500 bg-paper-50 px-3 py-1.5 text-ink-900';

/** Settings → Study (SPEC §18.8). Every change is a settings.change event. */
export function StudySettings() {
  const { store } = useApp();
  const p = usePrefs();
  const tradReading = useSetting<boolean>('tradReading', false);
  const writingAll = useSetting<boolean>('writingAllChars', false);
  const theme = useSetting<Theme>('theme', 'light');
  const set = (key: string, value: unknown) => void store.append({ type: 'settings.change', payload: { key, value } });
  return (
    <Section title="Study">
      <Row label="Theme" hint="Dark is lacquer black with cream text and cinnabar accents.">
        <select className={select} value={theme} onChange={(e) => set('theme', e.target.value)}>
          <option value="light">Light (rice paper)</option>
          <option value="dark">Dark (lacquer)</option>
          <option value="system">Match the system</option>
        </select>
      </Row>
      <Row label="New words per day" hint="8 is the default pace (≈ one lesson a day).">
        <input
          type="number"
          min={0}
          max={20}
          value={p.newPerDay}
          onChange={(e) => set('newPerDay', Math.max(0, Math.min(20, Number(e.target.value))))}
          className={`${select} w-20`}
        />
      </Row>
      <Row label="Daily plan">
        <select className={select} value={p.preset} onChange={(e) => set('planPreset', Number(e.target.value))}>
          <option value={60}>60 minutes</option>
          <option value={90}>90 minutes</option>
          <option value={120}>120 minutes</option>
        </select>
      </Row>
      <Row
        label="Region"
        hint="Taiwan mode shows traditional characters, Taiwan readings and terms first. Grading and schedules don’t change."
      >
        <select className={select} value={p.region} onChange={(e) => set('region', e.target.value)}>
          <option value="global">Global (simplified first)</option>
          <option value="taiwan">Taiwan</option>
        </select>
      </Row>
      <Row label="Pronunciation display">
        <select className={select} value={p.pron} onChange={(e) => set('pronDisplay', e.target.value)}>
          <option value="pinyin">Pinyin</option>
          <option value="both">Pinyin + Zhuyin</option>
          <option value="zhuyin">Zhuyin</option>
        </select>
      </Row>
      <Row label="Tone colours" hint="Tone marks are always shown too.">
        <input type="checkbox" checked={p.toneColors} onChange={(e) => set('toneColors', e.target.checked)} />
      </Row>
      <Row
        label="Traditional reading card"
        hint="Adds a card for words whose traditional form differs, once you know them well."
      >
        <input type="checkbox" checked={tradReading} onChange={(e) => set('tradReading', e.target.checked)} />
      </Row>
      <Row label="Writing leniency" hint={`${p.leniency.toFixed(1)} — higher accepts rougher strokes.`}>
        <input
          type="range"
          min={0.8}
          max={1.5}
          step={0.1}
          value={p.leniency}
          onChange={(e) => set('writingLeniency', Number(e.target.value))}
        />
      </Row>
      <Row
        label="Writing cards for every character"
        hint="By default only the 297 HSK handwriting-list characters get a writing card."
      >
        <input type="checkbox" checked={writingAll} onChange={(e) => set('writingAllChars', e.target.checked)} />
      </Row>
    </Section>
  );
}
