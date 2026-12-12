import { expect, test, vi } from 'vitest';
import { playClip } from '../src/audio/player';

/** Like the browser: pause() before playback starts rejects play(); a missing file rejects it too. */
class FakeAudio {
  private reject!: (e: Error) => void;
  constructor(private url: string) {}
  play() {
    if (this.url === 'missing.ogg') return Promise.reject(new Error('not found'));
    return new Promise<void>((resolve, reject) => {
      this.reject = reject;
      setTimeout(resolve, 5);
    });
  }
  pause() {
    this.reject?.(new Error('AbortError'));
  }
}

test('an interrupted clip is not a failure (no TTS fallback); a broken one is', async () => {
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('window', {});
  const first = playClip('a.ogg');
  const second = playClip('a.ogg');
  expect(await first).toBe(true);
  expect(await second).toBe(true);
  expect(await playClip('missing.ogg')).toBe(false);
  vi.unstubAllGlobals();
});
