import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';

/** Peaks for a simple waveform (about 120 bars). */
async function peaksOf(blob: Blob, bars = 120): Promise<number[]> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const d = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(d.length / bars));
    const out: number[] = [];
    for (let i = 0; i < bars; i++) {
      let m = 0;
      for (let j = i * step; j < (i + 1) * step && j < d.length; j++) m = Math.max(m, Math.abs(d[j]!));
      out.push(m);
    }
    const max = Math.max(...out, 0.01);
    return out.map((v) => v / max);
  } finally {
    void ctx.close();
  }
}

function Wave({ peaks, label }: { peaks: number[] | null; label: string }) {
  return (
    <svg viewBox="0 0 120 40" className="h-10 w-full" role="img" aria-label={label} preserveAspectRatio="none">
      <line x1="0" y1="20" x2="120" y2="20" stroke="var(--paper-200)" strokeWidth="0.5" />
      {peaks?.map((p, i) => (
        <rect key={i} x={i} y={20 - p * 18} width={0.6} height={Math.max(0.5, p * 36)} fill="var(--ink-700)" />
      ))}
    </svg>
  );
}

/**
 * EX-RECORD (§9.5): record yourself, play Reference / You, with a waveform for each.
 * Recordings live in memory only and are dropped on unmount.
 */
export function RecordCompare({ refSrc, onPlayReference }: { refSrc?: string; onPlayReference: () => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'ready' | 'denied'>('idle');
  const [mine, setMine] = useState<string | null>(null);
  const [minePeaks, setMinePeaks] = useState<number[] | null>(null);
  const [refPeaks, setRefPeaks] = useState<number[] | null>(null);
  const rec = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!refSrc) return;
    let live = true;
    fetch(refSrc)
      .then((r) => r.blob())
      .then(peaksOf)
      .then((p) => live && setRefPeaks(p))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [refSrc]);

  useEffect(() => () => void (mine && URL.revokeObjectURL(mine)), [mine]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: r.mimeType });
        setMine(URL.createObjectURL(blob));
        setMinePeaks(await peaksOf(blob).catch(() => null));
        setState('ready');
      };
      rec.current = r;
      r.start();
      setState('recording');
      setTimeout(() => r.state === 'recording' && r.stop(), 4000);
    } catch {
      setState('denied');
    }
  };

  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-md border border-gold-500 bg-paper-50 p-4">
      <Button variant="secondary" onClick={onPlayReference}>
        Reference
      </Button>
      <Wave peaks={refPeaks} label="Reference waveform" />
      <Button variant="secondary" disabled={!mine} onClick={() => mine && void new Audio(mine).play()}>
        You
      </Button>
      <Wave peaks={minePeaks} label="Your recording waveform" />
      <div className="col-span-2 flex items-center gap-3 pt-1">
        {state === 'recording' ? (
          <Button variant="ghost" onClick={() => rec.current?.stop()}>
            ■ Stop
          </Button>
        ) : (
          <Button variant="ghost" onClick={start}>
            ● {mine ? 'Record again' : 'Record'}
          </Button>
        )}
        {state === 'denied' && <span className="text-sm text-umber-600">✕ Microphone not available</span>}
        {state === 'recording' && <span className="text-sm text-ink-700">Recording… (up to 4 s)</span>}
      </div>
    </div>
  );
}
