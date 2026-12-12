/** One clip at a time. Falls back to Web Speech (zh-CN) when no clip exists (SPEC §11.1, RESEARCH §4.3). */

let current: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

/** Called on every play so the active-time tracker can count audio as activity (§14). */
export function onAudioPlay(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function playClip(url: string): Promise<boolean> {
  stopAudio();
  listeners.forEach((f) => f());
  const a = new Audio(url);
  current = a;
  try {
    await a.play();
    return true;
  } catch {
    // Interrupted while loading (replaced or stopped), not broken: no TTS fallback.
    if (current !== a) return true;
    return false;
  }
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith(lang));
  return voices.find((v) => v.localService) ?? voices[0];
}

export function speak(text: string, lang: 'zh-CN' | 'zh-TW' = 'zh-CN'): boolean {
  if (!('speechSynthesis' in window)) return false;
  stopAudio();
  listeners.forEach((f) => f());
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const v = pickVoice(lang) ?? pickVoice('zh');
  if (v) u.voice = v;
  u.rate = 0.9;
  speechSynthesis.speak(u);
  return true;
}

export function stopAudio() {
  current?.pause();
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
