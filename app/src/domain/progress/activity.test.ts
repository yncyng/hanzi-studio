import { describe, expect, test } from 'vitest';
import { ActivityClock } from './activity';

const T = 1_000_000;

describe('active time (§14)', () => {
  test('counts time after input, stops 60 s after the last input (idle)', () => {
    const c = new ActivityClock(T);
    c.input(T);
    for (let t = T + 5000; t <= T + 120_000; t += 5000) c.tick(t);
    expect(c.take()).toBe(60_000);
  });

  test('no input at all → nothing counts', () => {
    const c = new ActivityClock(T);
    for (let t = T + 5000; t <= T + 30_000; t += 5000) c.tick(t);
    expect(c.take()).toBe(0);
  });

  test('a hidden or unfocused tab never counts, even right after input', () => {
    const c = new ActivityClock(T);
    c.input(T);
    c.tick(T + 10_000);
    c.setActive(T + 10_000, false);
    c.input(T + 12_000);
    c.tick(T + 30_000);
    c.setActive(T + 30_000, true);
    c.tick(T + 35_000);
    expect(c.take()).toBe(10_000 + 5_000);
  });

  test('audio playing counts as input and keeps the clock alive', () => {
    const c = new ActivityClock(T);
    c.input(T);
    for (let t = T + 5000; t <= T + 180_000; t += 5000) {
      if (t % 50_000 === 0) c.input(t); // an audio play every 50 s
      c.tick(t);
    }
    expect(c.take()).toBe(180_000);
  });

  test('take() resets the pending total', () => {
    const c = new ActivityClock(T);
    c.input(T);
    c.tick(T + 5000);
    expect(c.take()).toBe(5000);
    expect(c.take()).toBe(0);
  });
});
