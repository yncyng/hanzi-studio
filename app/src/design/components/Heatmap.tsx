/** A grid of cells shaded from paper to lacquer by value 0..1; every cell carries its value as a title. */
export function Heatmap({
  rows,
  cols,
  values,
  cell = 22,
  label,
}: {
  rows: string[];
  cols: string[];
  values: (number | null)[][];
  cell?: number;
  label: string;
}) {
  return (
    <table aria-label={label} className="border-separate border-spacing-[3px] text-xs text-ink-700">
      <thead>
        <tr>
          <th />
          {cols.map((c) => (
            <th key={c} className="font-normal">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r}>
            <th className="pr-1 text-right font-normal">{r}</th>
            {cols.map((c, j) => {
              const v = values[i]?.[j] ?? null;
              return (
                <td
                  key={c}
                  title={v == null ? `${r} ${c}: no data` : `${r} ${c}: ${Math.round(v * 100)}%`}
                  style={{
                    width: cell,
                    height: cell,
                    background:
                      v == null
                        ? 'var(--paper-100)'
                        : `color-mix(in oklab, var(--lacquer-700) ${Math.round(v * 100)}%, var(--paper-200))`,
                  }}
                  className="rounded-[2px] border border-paper-200"
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
