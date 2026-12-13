/** First run (SPEC §18.9): setup checklist, backup folder, persistent storage, audio pack, optional mark-as-known. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { BrandMark } from '../../app/Layout';
import { useApp } from '../../app/AppData';
import { Button } from '../../design/components/Button';
import { chooseBackupDir } from '../../data/backup';

export function Onboarding() {
  const nav = useNavigate();
  const { content, store, persisted } = useApp();
  const [folder, setFolder] = useState<string | null>(null);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const first = content.lessons.slice(0, 12);

  const finish = async () => {
    const lessons = first.filter((l) => known.has(l.id));
    const words = lessons.flatMap((l) => l.wordIds);
    await store.append(
      ...(words.length ? [{ type: 'items.markKnown' as const, payload: { itemIds: words } }] : []),
      ...lessons.map((l) => ({ type: 'lesson.complete' as const, payload: { lessonId: l.id } })),
      { type: 'settings.change', payload: { key: 'onboarded', value: true } },
    );
    nav('/');
  };

  return (
    <main className="mx-auto min-w-[1280px] max-w-[880px] px-10 py-12">
      <BrandMark />
      <h1 className="mt-10 font-hanzi text-3xl text-ink-900">Welcome to Hanzi Studio</h1>
      <p className="mt-2 text-ink-700">Five quick steps, then your first lesson.</p>
      <hr className="rule-gold my-8" />
      <ol className="flex flex-col gap-8">
        <li>
          <div className="label-caps">1 · Set up your pen and browser</div>
          <ul className="mt-2 list-disc pl-6 text-ink-900">
            <li>Wacom Tablet Properties → Mapping → turn on “Use Windows Ink”.</li>
            <li>Edge → Settings → Privacy: leave “Clear browsing data on close” off.</li>
          </ul>
        </li>
        <li>
          <div className="label-caps">2 · Choose a backup folder</div>
          <div className="mt-2 flex items-center gap-4">
            <Button variant="secondary" onClick={async () => (await chooseBackupDir(store)) && setFolder('chosen')}>
              Choose folder
            </Button>
            <span className="text-ink-700">
              {folder ? '✓ Saved — pick “Allow on every visit” if Edge asks.' : 'A backup is written there every day.'}
            </span>
          </div>
        </li>
        <li>
          <div className="label-caps">3 · Persistent storage</div>
          <p className="mt-2 text-ink-900">
            {persisted
              ? '✓ Granted: the browser won’t clear your progress.'
              : '✕ Not granted yet. Install the app from Edge (Apps → Install) and reopen it.'}
          </p>
        </li>
        <li>
          <div className="label-caps">4 · Audio</div>
          <p className="mt-2 text-ink-900">
            The HSK 1 audio pack can be downloaded in Settings → Audio. Until then, words are spoken by your system
            voice (marked “TTS”).
          </p>
        </li>
        <li>
          <div className="label-caps">5 · Already know some Chinese? (optional)</div>
          <p className="mt-2 text-ink-700">
            Mark lessons as known. Their cards start with an “Easy” review instead of being taught.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {first.map((l) => (
              <label key={l.id} className="flex items-center gap-3 rounded-sm border border-paper-200 px-3 py-2">
                <input
                  type="checkbox"
                  checked={known.has(l.id)}
                  onChange={(e) =>
                    setKnown((k) => {
                      const n = new Set(k);
                      if (e.target.checked) n.add(l.id);
                      else n.delete(l.id);
                      return n;
                    })
                  }
                />
                <span>
                  {l.index}. {l.title}
                  <span className="ml-2 font-hanzi text-sm text-ink-700">
                    {l.wordIds
                      .slice(0, 5)
                      .map((w) => content.words.get(w)!.simp)
                      .join(' ')}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </li>
      </ol>
      <div className="mt-10">
        <Button onClick={finish}>Start studying</Button>
      </div>
    </main>
  );
}
