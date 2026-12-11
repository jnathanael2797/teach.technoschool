import { DAYS } from "@/lib/const";
import { clock } from "@/lib/util";
import { removeSlot } from "@/app/actions/teach";
import { ActionButton } from "./forms";

export type Slot = { id: number; day: number | null; on_date: string | null; starts: string; ends: string; class_name: string; series?: string | null; label?: string | null; note?: string };
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const length = (s: Slot) => mins(s.ends) - mins(s.starts);
export const hm = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** Monday to Sunday of the week that holds `date`, as YYYY-MM-DD. */
export function weekOf(date: string, dow: number) {
  const mon = Date.parse(date + "T00:00:00Z") - (dow - 1) * 864e5;
  return Array.from({ length: 7 }, (_, i) => new Date(mon + i * 864e5).toISOString().slice(0, 10));
}
export const onDay = (slots: Slot[], week: string[], d: number) => slots.filter((s) => s.day === d || s.on_date === week[d - 1]).sort((a, b) => a.starts.localeCompare(b.starts));

/** The week as a calendar: one column per day, each class drawn at its time and length. */
export function WeekGrid({ slots, week, today, now, editable }: { slots: Slot[]; week: string[]; today: string; now: string; editable?: boolean }) {
  const days = [1, 2, 3, 4, 5, 6, ...(onDay(slots, week, 7).length ? [7] : [])];
  const all = days.flatMap((d) => onDay(slots, week, d));
  const start = Math.min(8 * 60, ...all.map((s) => Math.floor(mins(s.starts) / 60) * 60));
  const end = Math.max(16 * 60, ...all.map((s) => Math.ceil(mins(s.ends) / 60) * 60));
  const H = 56, px = (m: number) => ((m - start) / 60) * H, hours = Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start + i * 60);
  const nowM = mins(now), tIdx = week.indexOf(today) + 1;
  return (
    <div className="weekwrap">
      <div className="weekgrid" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(118px, 1fr))` }}>
        <div />
        {days.map((d) => <div key={d} className={`wday ${d === tIdx ? "istoday" : ""}`}><b>{DAYS[d]}</b><small>{new Date(week[d - 1] + "T12:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></div>)}
        <div className="wtimes" style={{ height: px(end) }}>{hours.map((h) => <span key={h} style={{ top: px(h) }}>{clock(`${String(h / 60).padStart(2, "0")}:00`).replace(":00", "")}</span>)}</div>
        {days.map((d) => (
          <div key={d} className={`wcol ${d === tIdx ? "istoday" : ""}`} style={{ height: px(end), backgroundSize: `100% ${H}px` }}>
            {onDay(slots, week, d).map((s) => {
              const past = d < tIdx || (d === tIdx && mins(s.ends) <= nowM), live = d === tIdx && mins(s.starts) <= nowM && mins(s.ends) > nowM;
              return (
                <div key={s.id} className={`blk ${past ? "past" : ""} ${live ? "live" : ""} ${s.on_date ? "once" : ""}`} style={{ top: px(mins(s.starts)) + 1, height: Math.max(26, px(mins(s.ends)) - px(mins(s.starts)) - 2) }}>
                  <b>{s.class_name}</b><span>{clock(s.starts)} to {clock(s.ends)}</span>{s.series && <span>{s.series} {s.label}</span>}
                  {editable && <ActionButton action={removeSlot.bind(null, s.id)} label="Remove" className="link" />}
                </div>
              );
            })}
            {d === tIdx && nowM > start && nowM < end && <i className="nowline" style={{ top: px(nowM) }} aria-label="Now" />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Class hours on each day of the week, as bars. */
export function HoursByDay({ slots, week }: { slots: Slot[]; week: string[] }) {
  const days = [1, 2, 3, 4, 5, 6, ...(onDay(slots, week, 7).length ? [7] : [])];
  const totals = days.map((d) => ({ d, m: onDay(slots, week, d).reduce((a, s) => a + length(s), 0), n: onDay(slots, week, d).length }));
  const max = Math.max(60, ...totals.map((t) => t.m));
  return (
    <ul className="meters">{totals.map((t) => (
      <li key={t.d} className="meter"><span className="mlabel">{DAYS[t.d]}</span><span className="track" role="img" aria-label={hm(t.m)}><span style={{ width: `${(100 * t.m) / max}%` }} /></span><span className="mval">{t.n ? `${hm(t.m)}, ${t.n} ${t.n === 1 ? "class" : "classes"}` : "Free"}</span></li>
    ))}</ul>
  );
}
