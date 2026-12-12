/** Dev-only Audio QA (SPEC §11.1): play every clip, flag bad ones, export the flags for the next content release. */
import { useMemo, useState } from 'react';
import { PageHeader } from '../../app/Layout';
import { useApp } from '../../app/AppData';
import { playClip } from '../../audio/player';
import { Button } from '../../design/components/Button';
import { downloadBlob } from '../../data/backup';
import { contentBase } from '../../data/content';

const KEY = 'hs.audioFlags';
type Flag = { id: string; text: string; file: string; note?: string };

export default function AudioQA() {
  const { content } = useApp();
  const [flags, setFlags] = useState<Record<string, Flag>>(() => JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  const [filter, setFilter] = useState<'words' | 'sentences'>('words');
  const rows = useMemo(
    () =>
      filter === 'words'
        ? [...content.words.values()]
            .filter((w) => w.audio?.cn)
            .map((w) => ({
              id: w.id,
              text: `${w.simp} ${w.pinyin}`,
              file: w.audio!.cn!,
              source: w.audio!.source ?? '',
            }))
        : [...content.sentences.values()]
            .filter((s) => s.audio?.cn)
            .map((s) => ({ id: s.id, text: `${s.simp} — ${s.en}`, file: s.audio!.cn!, source: 'kokoro' })),
    [content, filter],
  );
  const toggle = (r: { id: string; text: string; file: string }) => {
    const next = { ...flags };
    if (next[r.id]) delete next[r.id];
    else next[r.id] = { id: r.id, text: r.text, file: r.file };
    setFlags(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  return (
    <div>
      <PageHeader eyebrow="Dev" title="Audio QA" />
      <div className="mb-6 flex items-center gap-3">
        <Button variant={filter === 'words' ? 'primary' : 'secondary'} onClick={() => setFilter('words')}>
          Words
        </Button>
        <Button variant={filter === 'sentences' ? 'primary' : 'secondary'} onClick={() => setFilter('sentences')}>
          Sentences
        </Button>
        <span className="ml-auto text-ink-700">{Object.keys(flags).length} flagged</span>
        <Button
          variant="secondary"
          onClick={() =>
            downloadBlob(
              new Blob([JSON.stringify(Object.values(flags), null, 2)], { type: 'application/json' }),
              'audio-flags.json',
            )
          }
        >
          Export flags → content/reports/audio-flags.json
        </Button>
      </div>
      <table className="w-full text-left">
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-paper-200">
              <td className="py-2 pr-3">
                <Button variant="ghost" onClick={() => void playClip(`${contentBase()}/${r.file}`)}>
                  ▶
                </Button>
              </td>
              <td className="font-hanzi text-lg">{r.text}</td>
              <td className="text-sm text-ink-700">{r.source}</td>
              <td className="py-2 text-right">
                <label className="flex items-center justify-end gap-2 text-sm">
                  <input type="checkbox" checked={!!flags[r.id]} onChange={() => toggle(r)} /> flag
                </label>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
