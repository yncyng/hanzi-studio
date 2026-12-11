import { expect, test } from 'vitest';
import { addDays } from './studyDay';
import { backupName, filesToDelete } from './retention';

test('keeps the last 30 days and the first file of each month, ignores other files', () => {
  const names = Array.from({ length: 90 }, (_, i) => backupName(addDays('2026-01-01', i)));
  names.push('notes.txt');
  const del = new Set(filesToDelete(names));
  expect(del.has('notes.txt')).toBe(false);
  expect(del.has(backupName('2026-01-01'))).toBe(false); // first of January
  expect(del.has(backupName('2026-02-01'))).toBe(false);
  expect(del.has(backupName('2026-01-02'))).toBe(true);
  expect(del.has(backupName('2026-03-31'))).toBe(false); // within the last 30
  expect(names.length - 1 - del.size).toBe(30 + 3); // Mar 2–31, plus Jan 1, Feb 1, Mar 1
});
