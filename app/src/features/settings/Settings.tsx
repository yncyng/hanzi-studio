import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../../app/Layout';
import { useApp, useProjection } from '../../app/AppData';
import { Banner } from '../../design/components/Banner';
import { Button } from '../../design/components/Button';
import {
  backupDir,
  chooseBackupDir,
  downloadBlob,
  exportBackup,
  importBackup,
  runDailyBackup,
} from '../../data/backup';
import { fsrsRevlog } from '../../domain/srs/revlog';
import { studyDay } from '../../domain/studyDay';
import { StudySettings } from './StudySettings';
import { AudioSettings } from './AudioSettings';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="label-caps mb-4">{title}</h2>
      {children}
      <hr className="rule-gold mt-8" />
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-paper-200 py-3">
      <div className="text-ink-900">{label}</div>
      <div className="flex items-center gap-3 text-ink-700">{children}</div>
    </div>
  );
}

const today = () => {
  const now = Date.now();
  return studyDay(now, -new Date(now).getTimezoneOffset());
};

function DataSection() {
  const { content, store, persisted, backup } = useApp();
  useProjection();
  const [msg, setMsg] = useState<string | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [events, setEvents] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    backupDir(store).then((d) => setFolder(d?.name ?? null));
    store.db.events.count().then(setEvents);
  }, [store, msg]);

  const act = (fn: () => Promise<string>) => () =>
    fn().then(setMsg, (e: unknown) => setMsg(`✕ ${e instanceof Error ? e.message : String(e)}`));

  return (
    <Section title="Data">
      {msg && (
        <div className="mb-4">
          <Banner title={msg} />
        </div>
      )}
      <Row label="Persistent storage">
        {persisted === null
          ? 'Checking…'
          : persisted
            ? 'On — the browser won’t clear your data'
            : '✕ Off — see Setup below'}
      </Row>
      <Row label="Backup folder">
        <span>{folder ?? 'Not chosen'}</span>
        <Button
          variant="secondary"
          onClick={act(async () =>
            (await chooseBackupDir(store)) ? 'Backup folder saved.' : 'This browser can’t pick folders; use Export.',
          )}
        >
          Choose folder
        </Button>
      </Row>
      <Row
        label={`Daily backup${backup === 'written' ? ' — written today' : backup === 'already-today' ? ' — done today' : ''}`}
      >
        <Button
          variant="secondary"
          onClick={act(async () => {
            const r = await runDailyBackup(store, today(), { force: true, gesture: true });
            return r === 'written'
              ? 'Backup written.'
              : r === 'no-folder'
                ? 'Choose a backup folder first.'
                : 'Permission to the folder was not granted.';
          })}
        >
          Back up now
        </Button>
      </Row>
      <Row label="Export everything">
        <Button
          variant="secondary"
          onClick={act(
            async () => (
              downloadBlob(await exportBackup(store), `hanzi-studio-export-${today()}.json.gz`),
              'Export downloaded.'
            ),
          )}
        >
          Export
        </Button>
      </Row>
      <Row label="Import a backup (merges; nothing is lost)">
        <input
          ref={file}
          type="file"
          accept=".gz"
          aria-label="Backup file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) act(async () => `Imported ${await importBackup(store, f)} new events.`)();
            e.target.value = '';
          }}
        />
        <Button variant="secondary" onClick={() => file.current?.click()}>
          Import…
        </Button>
      </Row>
      <Row label="Review log for the FSRS optimiser (CSV)">
        <Button
          variant="secondary"
          onClick={act(async () => {
            const csv = fsrsRevlog(
              await store.db.events.orderBy('ts').toArray(),
              (id) => content.words.get(id)?.charIds,
            );
            downloadBlob(new Blob([csv], { type: 'text/csv' }), `hanzi-studio-revlog-${today()}.csv`);
            return 'Review log downloaded.';
          })}
        >
          Export review log
        </Button>
      </Row>
      <Row label="Flagged sentences and words (for the next authoring pass)">
        <Button
          variant="secondary"
          onClick={act(async () => {
            const ids = [
              ...((store.state.settings.sentenceFlags?.value as string[]) ?? []),
              ...((store.state.settings.itemFlags?.value as string[]) ?? []),
            ];
            downloadBlob(new Blob([JSON.stringify(ids, null, 2)], { type: 'application/json' }), 'content-flags.json');
            return `Exported ${ids.length} flags.`;
          })}
        >
          Export flags
        </Button>
      </Row>
      <Row label={`Rebuild projections from ${events ?? '…'} events`}>
        <Button variant="ghost" onClick={act(async () => (await store.rebuild(), 'Projections rebuilt.'))}>
          Rebuild
        </Button>
      </Row>
    </Section>
  );
}

const SETUP = [
  'Wacom Tablet Properties → Mapping → turn on “Use Windows Ink”, so Edge sees a pen.',
  'Optional: map the tablet to a screen area around the writing pad so strokes come out larger.',
  'Edge → Settings → Privacy: leave “Clear browsing data on close” off.',
  'Grant persistent storage when the app asks.',
  'Choose the backup folder (Data, above) and pick “Allow on every visit”.',
];

export function Settings() {
  return (
    <div>
      <PageHeader eyebrow="Hanzi Studio" title="Settings" />
      <StudySettings />
      <AudioSettings />
      <DataSection />
      <Section title="Setup checklist">
        <ol className="list-decimal space-y-2 pl-6 text-ink-900">
          {SETUP.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </Section>
      <Section title="Licences">
        <Link to="/licences" className="text-lacquer-700 underline">
          Sources, licences and attributions
        </Link>
      </Section>
    </div>
  );
}
