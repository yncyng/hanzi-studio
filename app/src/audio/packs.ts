/**
 * Audio packs (SPEC §11.1): each pack lists its files; downloading puts them into the Cache API cache that
 * the service worker serves /content/v{N}/audio/ from, so audio works offline once a pack is in.
 */
import { contentBase } from '../data/content';

export const AUDIO_CACHE = 'hs-audio-v1';

export async function packFiles(id: string): Promise<string[]> {
  const r = await fetch(`${contentBase()}/audio/packs/${id}.json`);
  if (!r.ok) throw new Error(`Pack list ${id} is missing.`);
  return r.json();
}

export async function packStatus(id: string): Promise<{ have: number; total: number }> {
  const files = await packFiles(id);
  const cache = await caches.open(AUDIO_CACHE);
  const keys = new Set((await cache.keys()).map((k) => new URL(k.url).pathname));
  return { have: files.filter((f) => keys.has(`${contentBase()}/${f}`)).length, total: files.length };
}

export async function downloadPack(id: string, onProgress: (done: number, total: number) => void, concurrency = 6) {
  const files = await packFiles(id);
  const cache = await caches.open(AUDIO_CACHE);
  const have = new Set((await cache.keys()).map((k) => new URL(k.url).pathname));
  const todo = files.map((f) => `${contentBase()}/${f}`).filter((u) => !have.has(u));
  let done = files.length - todo.length;
  onProgress(done, files.length);
  const worker = async () => {
    for (let u = todo.shift(); u; u = todo.shift()) {
      const r = await fetch(u);
      if (r.ok) await cache.put(u, r);
      onProgress(++done, files.length);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
}
