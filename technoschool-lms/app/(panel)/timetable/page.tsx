import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { myBooks } from "@/lib/access";
import { clock, day, nowIST } from "@/lib/util";
import { addSlot, removeSlot } from "@/app/actions/teach";
import { ActionButton, ActionForm, SlotWhen } from "@/components/forms";
import { AllowReminders } from "@/components/teach";
import { HoursByDay, WeekGrid, hm, length, onDay, weekOf, type Slot } from "@/components/week";
export const metadata = { title: "Timetable" };
export default async function Timetable() {
  const u = await requireRole("teacher"), t = nowIST(), week = weekOf(t.date, t.dow);
  const [slots, books] = await Promise.all([q("select t.*,b.label,s.name series from timetable t left join books b on b.id=t.book_id left join series s on s.id=b.series_id where t.user_id=$1 and (t.day is not null or t.on_date>=$2) order by t.on_date,t.starts", [u.id, t.date]), myBooks(u)]);
  const item = (s: (typeof slots)[number]) => <li key={s.id}><b>{s.class_name}</b><span>{clock(s.starts)} to {clock(s.ends)}</span>{s.series && <span>{s.series} {s.label}</span>}{s.note && <span className="muted">{s.note}</span>}<ActionButton action={removeSlot.bind(null, s.id)} label="Remove" className="link" /></li>;
  const weekly = slots.filter((s) => s.day), once = slots.filter((s) => s.on_date);
  return (
    <>
      <h1>Timetable</h1>
      {weekly.length || once.some((s) => s.on_date <= week[6]) ? <>
        <p className="lead">{[1, 2, 3, 4, 5, 6, 7].reduce((a, d) => a + onDay(slots as Slot[], week, d).length, 0)} classes and {hm([1, 2, 3, 4, 5, 6, 7].reduce((a, d) => a + onDay(slots as Slot[], week, d).reduce((x, s) => x + length(s), 0), 0))} of teaching this week.</p>
        <WeekGrid slots={slots as Slot[]} week={week} today={t.date} now={t.time} editable />
        <section className="panelbox"><h2>Class hours by day</h2><HoursByDay slots={slots as Slot[]} week={week} /></section>
      </> : <p className="empty">Your week is empty. Add your first class below.</p>}
      {once.length > 0 && <section><h2>One-day classes</h2><ul className="once">{once.map((s) => <li key={s.id}><h3>{day(s.on_date)}</h3><ul>{item(s)}</ul></li>)}</ul></section>}
      <div className="cols">
        <div className="box"><h2>Add a class</h2><ActionForm action={addSlot} submit="Add to timetable" reset>
          <label>Class and section<input name="class_name" placeholder="5 A" required /></label><SlotWhen today={t.date} />
          <label>Book<select name="book"><option value="">No book</option>{books.map((b) => <option key={b.id} value={b.id}>{b.series} {b.label}</option>)}</select></label>
          <label>Note<input name="note" placeholder="Computer lab" /></label></ActionForm></div>
        <div className="box"><h2>Reminders</h2><p>Add your timetable to your phone&apos;s calendar for an alert 10 minutes before each class, even when TechnoSchool is closed.</p><p><a className="btn" href="/api/calendar">Download calendar file</a></p><AllowReminders /></div>
      </div>
    </>
  );
}
