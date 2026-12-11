import { useEffect } from 'react';
import { onAudioPlay } from '../audio/player';
import { ActivityClock, FLUSH_MS, TICK_MS } from '../domain/progress/activity';
import type { EventStore } from '../data/events';

/** Runs the active-time clock (§14) and persists it as activity.tick events every 15 s. */
export function useActivityTracker(store: EventStore | null) {
  useEffect(() => {
    if (!store) return;
    const live = () => document.visibilityState === 'visible' && document.hasFocus();
    const clock = new ActivityClock(Date.now(), live());
    const input = () => clock.input(Date.now());
    const vis = () => clock.setActive(Date.now(), live());
    const flush = () => {
      clock.tick(Date.now());
      const ms = clock.take();
      if (ms > 0) void store.append({ type: 'activity.tick', payload: { activeMs: ms } });
    };
    window.addEventListener('keydown', input, true);
    window.addEventListener('pointerdown', input, true);
    window.addEventListener('focus', vis);
    window.addEventListener('blur', vis);
    document.addEventListener('visibilitychange', vis);
    const offAudio = onAudioPlay(input);
    const t1 = setInterval(() => clock.tick(Date.now()), TICK_MS);
    const t2 = setInterval(flush, FLUSH_MS);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      window.removeEventListener('keydown', input, true);
      window.removeEventListener('pointerdown', input, true);
      window.removeEventListener('focus', vis);
      window.removeEventListener('blur', vis);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', flush);
      offAudio();
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [store]);
}
