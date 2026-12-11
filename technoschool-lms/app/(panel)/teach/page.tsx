import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { myBooks, noticesFor } from "@/lib/access";
import { KINDS } from "@/lib/const";
import { clock, nowIST } from "@/lib/util";
import { BoardCode } from "@/components/teach";
import { Guide } from "@/components/guide";
import { Meter } from "@/components/charts";
import { HoursByDay, WeekGrid, hm, length, onDay, weekOf, type Slot } from "@/components/week";
export const metadata = { title: "Today" };
export default async function Teach() {
  const u = await requireRole("teacher"), t = nowIST(), week = weekOf(t.date, t.dow);
  const [slots, books, notices, coding, last, started] = await Promise.all([
    q<Slot>(`select t.*,b.label,s.name series,t.book_id from timetable t left join books b on b.id=t.book_id left join series s on s.id=b.series_id
      where t.user_id=$1 and (t.day is not null or t.on_date between $2 and $3) order by t.starts`, [u.id, week[0], week[6]]),
    myBooks(u), noticesFor(u, 3), one("select value from settings where key='coding_url' and value<>''"),
    one(`select r.id,r.title,r.kind,b.label,s.name series from events e join resources r on r.id=e.resource_id join books b on b.id=r.book_id join series s on s.id=b.series_id
      where e.user_id=$1 and e.kind='open' order by e.at desc limit 1`, [u.id]),
    one<{ n: number }>("select count(*) n from events where user_id=$1 and kind='class' and at>now()-interval '30 days'", [u.id])]);
  const today = onDay(slots, week, t.dow), next = today.find((s) => s.ends.slice(0, 5) > t.time);
  const weekCount = [1, 2, 3, 4, 5, 6, 7].reduce((a, d) => a + onDay(slots, week, d).length, 0);
  const weekMins = [1, 2, 3, 4, 5, 6, 7].reduce((a, d) => a + onDay(slots, week, d).reduce((x, s) => x + length(s), 0), 0);
  const taught = books.reduce((a, b) => a + b.done, 0), total = books.reduce((a, b) => a + b.chapters, 0);
  return (
    <>
      <h1>{next ? (next.starts.slice(0, 5) <= t.time ? `${next.class_name} is on now` : `Next: ${next.class_name} at ${clock(next.starts)}`) : today.length ? "All classes done for today" : "No classes on your timetable today"}</h1>
      <Guide u={u} />
      <dl className="stats">
        <div><dt>Classes today</dt><dd>{today.length}</dd></div>
        <div><dt>Classes this week</dt><dd>{weekCount}</dd></div>
        <div><dt>Teaching hours this week</dt><dd>{weekMins ? hm(weekMins) : "0"}</dd></div>
        <div><dt>Chapters taught</dt><dd>{taught}<small>of {total}</small></dd></div>
        <div><dt>Classes started, last 30 days</dt><dd>{started!.n}</dd></div>
      </dl>
      <div className="today">
        <section className="daylist"><h2>Today</h2>
          {today.length ? <ol>{today.map((s) => (
            <li key={s.id} className={s === next ? "next" : s.ends.slice(0, 5) <= t.time ? "past" : ""}><time>{clock(s.starts)}<small>{clock(s.ends)}</small></time><div><b>{s.class_name}</b>{s.series && <span>{s.series} {s.label}</span>}{s.note && <span className="muted">{s.note}</span>}</div>
              <form action="/api/class/start" method="post">{(s as Slot & { book_id?: number }).book_id && <input type="hidden" name="book" value={(s as Slot & { book_id?: number }).book_id} />}<button className={s === next ? "btn go" : "btn"}>Start class</button></form></li>
          ))}</ol> : <div className="empty"><p>{slots.length ? "No classes today. Enjoy the break." : "Add your classes once and each day's list appears here, with the right book ready."}</p><div className="row">{!slots.length && <a className="btn" href="/timetable">Make my timetable</a>}<form action="/api/class/start" method="post"><button className="btn go">Start class now</button></form></div></div>}
        </section>
        <div className="sidecol">
          <section className="side" id="board"><h2>Teaching on the smartboard</h2><BoardCode /></section>
          {last && <section className="side"><h2>Continue where you left off</h2><a className="mat" href={`/view/${last.id}`}><i>{KINDS[last.kind]}</i><b>{last.title}</b></a><small>{last.series} {last.label}</small></section>}
        </div>
      </div>
      <section><div className="top"><h2>This week</h2><a href="/timetable">Change my timetable</a></div>
        {slots.length ? <WeekGrid slots={slots} week={week} today={t.date} now={t.time} /> : <p className="empty">Your week is empty. <a href="/timetable">Add your classes</a> to see them here.</p>}</section>
      <div className="dash">
        <section className="panelbox"><h2>Class hours by day</h2><HoursByDay slots={slots} week={week} /></section>
        <section className="panelbox wide"><h2>Progress in my books</h2>{books.length ? <ul className="meters">{books.filter((b) => b.chapters).map((b) => <Meter key={b.id} label={`${b.series} ${b.label}`} value={b.done} max={b.chapters} href={`/library/${b.id}`} note={`${b.done} of ${b.chapters} chapters`} />)}</ul> : <p className="empty">No books yet. Ask your school to choose your books.</p>}</section>
      </div>
      {notices.length > 0 && <section><h2>Latest notices</h2><ul className="plain">{notices.map((n) => <li key={n.id}><a href="/notices">{n.title}</a> <span className="muted">from {n.sender}</span></li>)}</ul></section>}
      {coding && books.some((b) => b.program === "STEAM") && <section><h2>Coding platform</h2><a className="btn" href={coding.value} target="_blank" rel="noreferrer">Open the coding platform</a></section>}
    </>
  );
}
