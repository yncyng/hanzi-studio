/** Settings → Licences (SPEC §21): renders LICENSES.md. Handles only the Markdown that file uses. */
import type { ReactNode } from 'react';
import source from '../../../../LICENSES.md?raw';
import { PageHeader } from '../../app/Layout';

/** Links, `code` and **bold**. */
function inline(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*)/).map((t, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="text-lacquer-700 underline">
          {link[1]}
        </a>
      );
    if (t.startsWith('`')) return <code key={i}>{t.slice(1, -1)}</code>;
    if (t.startsWith('**')) return <strong key={i}>{t.slice(2, -2)}</strong>;
    return t;
  });
}

const cells = (row: string) => row.split('|').slice(1, -1);

export function Licences() {
  const blocks = source
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b && !b.startsWith('# '));
  return (
    <div>
      <PageHeader eyebrow="Settings" title="Licences" />
      {blocks.map((b, i) => {
        if (b.startsWith('## '))
          return (
            <h2 key={i} className="label-caps mb-3 mt-8">
              {b.slice(3)}
            </h2>
          );
        if (!b.startsWith('|'))
          return (
            <p key={i} className="mb-4 max-w-[800px] text-ink-900">
              {inline(b)}
            </p>
          );
        const [head, , ...rows] = b.split('\n');
        return (
          <table key={i} className="w-full text-left text-sm text-ink-900">
            <thead>
              <tr>
                {cells(head!).map((c) => (
                  <th key={c} className="label-caps border-b border-gold-500 py-2 pr-4">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r} className="border-b border-paper-200 align-top">
                  {cells(r).map((c, j) => (
                    <td key={j} className="py-2 pr-4">
                      {inline(c.trim())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </div>
  );
}
