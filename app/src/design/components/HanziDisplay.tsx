export type Region = 'global' | 'taiwan';
type Size = 'hero' | 'card' | 'inline';

const sizes: Record<Size, string> = { hero: 'text-hero', card: 'text-card', inline: 'text-[1.25em]' };
const subSizes: Record<Size, string> = { hero: 'text-3xl', card: 'text-2xl', inline: 'text-[0.8em]' };

/** Large hanzi; in Taiwan mode traditional leads and simplified goes small (SPEC §12.1). */
export function HanziDisplay({
  simp,
  trad,
  size = 'card',
  region = 'global',
  showSecondary = true,
}: {
  simp: string;
  trad?: string;
  size?: Size;
  region?: Region;
  showSecondary?: boolean;
}) {
  const tw = region === 'taiwan' && trad;
  const main = tw ? trad : simp;
  const sub = tw ? simp : trad;
  const differs = sub && sub !== main;
  const inline = size === 'inline';
  return (
    <span className={`${inline ? 'inline-flex items-baseline gap-1' : 'flex flex-col items-center'}`}>
      <span
        lang={tw ? 'zh-TW' : 'zh-CN'}
        className={`${sizes[size]} leading-none text-ink-900 ${tw ? 'font-hanzi-tc' : 'font-hanzi'}`}
      >
        {main}
      </span>
      {showSecondary && differs && (
        <span
          lang={tw ? 'zh-CN' : 'zh-TW'}
          className={`${subSizes[size]} ${inline ? '' : 'mt-2'} font-hanzi text-ink-500`}
        >
          {sub}
        </span>
      )}
    </span>
  );
}
