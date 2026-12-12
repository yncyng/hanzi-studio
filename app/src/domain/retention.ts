/**
 * Backup retention (SPEC §16.2): keep the last 30 daily files plus the first file of each month.
 * Names look like `hanzi-studio-YYYY-MM-DD.json.gz`; anything else is never touched.
 */
const NAME = /^hanzi-studio-(\d{4}-\d{2}-\d{2})\.json\.gz$/;

export function backupName(day: string) {
  return `hanzi-studio-${day}.json.gz`;
}

export function filesToDelete(names: string[], keepDaily = 30): string[] {
  const dated = names
    .map((n) => ({ n, d: NAME.exec(n)?.[1] }))
    .filter((x): x is { n: string; d: string } => !!x.d)
    .sort((a, b) => (a.d < b.d ? 1 : -1));
  const keep = new Set(dated.slice(0, keepDaily).map((x) => x.n));
  const firstOfMonth = new Map<string, string>();
  for (const x of [...dated].reverse()) if (!firstOfMonth.has(x.d.slice(0, 7))) firstOfMonth.set(x.d.slice(0, 7), x.n);
  firstOfMonth.forEach((n) => keep.add(n));
  return dated.filter((x) => !keep.has(x.n)).map((x) => x.n);
}
