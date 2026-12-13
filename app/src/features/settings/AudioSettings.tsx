import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppData';
import { downloadPack, packStatus } from '../../audio/packs';
import { Button } from '../../design/components/Button';
import { Section } from './Settings';

const NAMES: Record<string, string> = {
  'hsk1-audio': 'HSK 1 words and sentences',
  'hsk2-audio': 'HSK 2 words and sentences',
  'hsk3-audio': 'HSK 3 words and sentences',
  syllables: 'Syllables (tone drills)',
};

function PackRow({ id, bytes }: { id: string; bytes: number }) {
  const [st, setSt] = useState<{ have: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    packStatus(id).then(setSt, () => setSt(null));
  }, [id]);
  const done = st && st.have === st.total;
  return (
    <div className="flex items-center justify-between gap-6 border-b border-paper-200 py-3">
      <div>
        <div className="text-ink-900">{NAMES[id] ?? id}</div>
        <div className="text-sm text-ink-700">
          {(bytes / 1e6).toFixed(1)} MB · {st ? `${st.have} of ${st.total} clips offline` : 'checking…'}
        </div>
        {busy && st && (
          <div
            className="mt-2 h-1 w-64 bg-paper-200"
            role="progressbar"
            aria-valuenow={st.have}
            aria-valuemax={st.total}
            aria-label={`${id} download`}
          >
            <div className="h-full bg-gold-500" style={{ width: `${(100 * st.have) / Math.max(1, st.total)}%` }} />
          </div>
        )}
      </div>
      <Button
        variant="secondary"
        aria-label={`${NAMES[id] ?? id}: ${done ? 'offline' : 'download'}`}
        disabled={busy || !!done}
        onClick={async () => {
          setBusy(true);
          try {
            await downloadPack(id, (have, total) => setSt({ have, total }));
          } finally {
            setBusy(false);
          }
        }}
      >
        {done ? '✓ Offline' : busy ? 'Downloading…' : 'Download'}
      </Button>
    </div>
  );
}

/** Settings → Audio (§18.8): download packs into the offline cache. */
export function AudioSettings() {
  const { content } = useApp();
  const packs = content.manifest.packs;
  return (
    <Section title="Audio">
      {packs.length === 0 ? (
        <p className="text-ink-700">
          No audio packs in this content version yet; your system voice is used (marked “TTS”).
        </p>
      ) : (
        packs.map((p) => <PackRow key={p.id} id={p.id} bytes={p.bytes} />)
      )}
    </Section>
  );
}
