/** Opened materials per day: one series, so one colour and no legend. Hover a bar for its value. */
export function DayBars({ data }: { data: { day: string; n: number }[] }) {
  const W = 640, H = 170, top = 18, bottom = 24, max = Math.max(1, ...data.map((d) => d.n)), step = W / data.length, bw = step - 2;
  const y = (v: number) => H - bottom - ((H - top - bottom) * v) / max;
  const label = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const empty = data.every((d) => !d.n);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Materials opened each day, ${label(data[0].day)} to ${label(data[data.length - 1].day)}`}>
        <line x1="0" x2={W} y1={y(max)} y2={y(max)} className="grid" />
        <text x="0" y={y(max) - 5} className="tick">{max}</text>
        {data.map((d, i) => (
          <g key={d.day} className="bar">
            <rect x={i * step} y={top} width={step} height={H - top - bottom} className="hit"><title>{`${label(d.day)}: ${d.n} opened`}</title></rect>
            {d.n > 0 && <path d={`M${i * step + 1} ${H - bottom} V${y(d.n) + 3} q0 -3 3 -3 h${bw - 6} q3 0 3 3 V${H - bottom} Z`} />}
          </g>
        ))}
        <line x1="0" x2={W} y1={H - bottom} y2={H - bottom} className="base" />
        {[0, Math.floor(data.length / 2), data.length - 1].map((i) => <text key={i} x={i * step + step / 2} y={H - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} className="tick">{label(data[i].day)}</text>)}
      </svg>
      {empty && <figcaption>Nothing opened yet. Each bar fills in as teachers open materials.</figcaption>}
    </figure>
  );
}
/** A labelled part-of-whole bar. */
export function Meter({ label, value, max, note, href }: { label: string; value: number; max: number; note?: string; href?: string }) {
  const pct = max ? Math.round((100 * value) / max) : 0;
  const name = href ? <a href={href}>{label}</a> : label;
  return (
    <li className="meter">
      <span className="mlabel">{name}</span>
      <span className="track" role="img" aria-label={`${value} of ${max}`}><span style={{ width: `${pct}%` }} /></span>
      <span className="mval">{note ?? `${value} of ${max}`}</span>
    </li>
  );
}
