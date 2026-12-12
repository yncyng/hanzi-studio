import { playClip, speak } from '../../audio/player';

/** Plays the clip; with no clip (or a failed one) speaks via Web Speech and shows a "TTS" badge. */
export function AudioButton({
  src,
  text,
  label = 'Play audio',
  keyHint,
  size = 'md',
}: {
  src?: string;
  text: string;
  label?: string;
  keyHint?: string;
  size?: 'sm' | 'md';
}) {
  const tts = !src;
  const play = async () => {
    if (src && (await playClip(src))) return;
    speak(text);
  };
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-11 w-11';
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={play}
        aria-label={label}
        data-audio-button
        className={`${dim} inline-flex items-center justify-center rounded-full border border-gold-500 bg-paper-50 text-lacquer-700 hover:bg-paper-100`}
      >
        <svg viewBox="0 0 24 24" width="55%" height="55%" aria-hidden fill="currentColor">
          <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
        </svg>
      </button>
      {tts && (
        <span className="rounded-sm border border-paper-200 px-1 text-[10px] font-semibold tracking-wider text-ink-500">
          TTS
        </span>
      )}
      {keyHint && <span className="text-xs text-ink-500">{keyHint}</span>}
    </span>
  );
}
