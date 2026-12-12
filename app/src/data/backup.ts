/**
 * Backups (SPEC §16.2): gzip NDJSON with a header line, every event, the settings and a projection snapshot.
 * Import merges by event ID (duplicates ignored) and then rebuilds the projections.
 */
import type { AppEvent, ProjectionState } from '../domain/events/types';
import { backupName, filesToDelete } from '../domain/retention';
import type { EventStore } from './events';

export const BACKUP_FORMAT = 'hanzi-studio-backup';

type Header = {
  kind: 'header';
  format: string;
  version: 1;
  createdAt: number;
  deviceId: string;
  contentVersion: number;
  events: number;
};

export async function exportBackup(store: EventStore, now = Date.now()): Promise<Blob> {
  const events = await store.db.events.orderBy('ts').toArray();
  const header: Header = {
    kind: 'header',
    format: BACKUP_FORMAT,
    version: 1,
    createdAt: now,
    deviceId: store.deviceId,
    contentVersion: store.contentVersion,
    events: events.length,
  };
  const lines = [
    JSON.stringify(header),
    ...events.map((e) => JSON.stringify({ kind: 'event', ...e })),
    JSON.stringify({ kind: 'settings', settings: store.state.settings }),
    JSON.stringify({ kind: 'snapshot', state: store.state }),
  ];
  const raw = new Blob([lines.join('\n') + '\n'], { type: 'application/x-ndjson' });
  return new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

export type ParsedBackup = { header: Header; events: AppEvent[]; snapshot?: ProjectionState };

export async function parseBackup(blob: Blob): Promise<ParsedBackup> {
  const text = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  let header: Header | undefined;
  let snapshot: ProjectionState | undefined;
  const events: AppEvent[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const obj = JSON.parse(line);
    if (obj.kind === 'header') header = obj;
    else if (obj.kind === 'event') {
      delete obj.kind;
      events.push(obj);
    } else if (obj.kind === 'snapshot') snapshot = obj.state;
  }
  if (!header || header.format !== BACKUP_FORMAT) throw new Error('Not a Hanzi Studio backup file.');
  if (header.events !== events.length)
    throw new Error(`Backup is incomplete: ${events.length} of ${header.events} events.`);
  return { header, events, snapshot };
}

/** Merge by event ID, then rebuild. Returns how many events were new. */
export async function importBackup(store: EventStore, blob: Blob): Promise<number> {
  const { events } = await parseBackup(blob);
  const existing = new Set(await store.db.events.toCollection().primaryKeys());
  const fresh = events.filter((e) => !existing.has(e.id));
  if (fresh.length) await store.db.events.bulkAdd(fresh);
  await store.rebuild();
  return fresh.length;
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- Daily backup into a folder chosen with the File System Access API ----

type DirHandle = FileSystemDirectoryHandle & {
  queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  entries(): AsyncIterable<[string, FileSystemHandle]>;
};

export async function chooseBackupDir(store: EventStore): Promise<boolean> {
  const picker = (window as unknown as { showDirectoryPicker?: (o: object) => Promise<DirHandle> }).showDirectoryPicker;
  if (!picker) return false;
  const dir = await picker({ id: 'hanzi-backup', mode: 'readwrite' });
  await store.db.meta.put({ key: 'backupDirHandle', value: dir });
  return true;
}

export async function backupDir(store: EventStore): Promise<DirHandle | undefined> {
  return (await store.db.meta.get('backupDirHandle'))?.value as DirHandle | undefined;
}

export type BackupResult = 'written' | 'no-folder' | 'needs-permission' | 'already-today';

/**
 * Write today's backup and apply retention. Without a user gesture a 'prompt' permission can't be
 * upgraded, so the caller shows a "Back up now" button instead (`needs-permission`).
 */
export async function runDailyBackup(
  store: EventStore,
  today: string,
  opts: { force?: boolean; gesture?: boolean } = {},
): Promise<BackupResult> {
  const dir = await backupDir(store);
  if (!dir) return 'no-folder';
  if (!opts.force && (await store.db.meta.get('lastBackupDay'))?.value === today) return 'already-today';
  let perm = await dir.queryPermission({ mode: 'readwrite' });
  if (perm !== 'granted' && opts.gesture) perm = await dir.requestPermission({ mode: 'readwrite' });
  if (perm !== 'granted') return 'needs-permission';
  // Fails here if the folder is gone, before the costly export. The file is only created once its data is ready,
  // so closing the app mid-export can't leave an empty backup.
  await dir.entries()[Symbol.asyncIterator]().next();
  const blob = await exportBackup(store);
  const file = await dir.getFileHandle(backupName(today), { create: true });
  const w = await file.createWritable();
  await w.write(blob);
  await w.close();
  const names: string[] = [];
  for await (const [name] of dir.entries()) names.push(name);
  for (const n of filesToDelete(names)) await dir.removeEntry(n);
  await store.db.meta.put({ key: 'lastBackupDay', value: today });
  return 'written';
}
