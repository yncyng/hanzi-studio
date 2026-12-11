import { indexContent, type Content, type Manifest, type StageBundle } from '../domain/content/types';

export const CONTENT_VERSION = 1;
export const contentBase = (v = CONTENT_VERSION) => `/content/v${v}`;

export async function loadContent(fetchFn: typeof fetch = fetch): Promise<Content> {
  const base = contentBase();
  const get = async <T>(path: string): Promise<T> => {
    const r = await fetchFn(`${base}/${path}`);
    if (!r.ok) throw new Error(`Content file ${path} failed to load (${r.status}).`);
    return r.json() as Promise<T>;
  };
  const manifest = await get<Manifest>('manifest.json');
  const bundles = await Promise.all(manifest.stages.map((s) => get<StageBundle>(`hsk${s}.json`)));
  return indexContent(manifest, bundles);
}

/** Stroke data URL for HanziWriter's charDataLoader. */
export const strokeUrl = (ch: string) => `${contentBase()}/strokes/${ch.codePointAt(0)!.toString(16)}.json`;
