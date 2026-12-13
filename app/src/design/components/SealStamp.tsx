/** 印章: lacquer square, reversed 学. Only for lesson completion and streak milestones (§17.3). */
export function SealStamp({ size = 96, animate = true }: { size?: number; animate?: boolean }) {
  return (
    <span
      role="img"
      aria-label="seal: 学"
      className="inline-flex items-center justify-center rounded-[3px] bg-lacquer-700 font-hanzi text-on-accent shadow-[inset_0_0_0_3px_var(--lacquer-700),inset_0_0_0_5px_var(--on-accent)]"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.62,
        transform: 'rotate(-6deg)',
        animation: animate ? 'seal-press 400ms var(--ease-out) both' : undefined,
      }}
    >
      学
    </span>
  );
}
