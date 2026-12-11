import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { myBooks, noticesFor } from "@/lib/access";
import { clock, nowIST } from "@/lib/util";
import { BoardCode } from "@/components/teach";
import { Cover } from "@/components/ui";
import { Guide } from "@/components/guide";
import { KINDS } from "@/lib/const";
export const metadata = { title: "Today" };
export default async function Teach() {
  const u = await requireRole("teacher"), t = nowIST();
  const [slots, books, notices, coding] = await Promise.all([
    q("select t.*,b.label,s.name series from timetable t left join books b on b.id=t.book_id left join series s on s.id=b.series_id where t.user_id=$1 and (t.day=$2 or t.on_date=$3) order by t.starts", [u.id, t.dow, t.date]),
    myBooks(u), noticesFor(u, 3), one("select value from settings where key='coding_url' and value<>''")]);
  const last = await one(`select r.id,r.title,r.kind,b.label,s.name series from events e join resources r on r.id=e.resource_id join books b on b.id=r.book_id join series s on s.id=b.series_id
    where e.user_id=$1 and e.kind='open' order by e.at desc limit 1`, [u.id]);
  const next = slots.find((s) => s.ends.slice(0, 5) > t.time);
  return (
    <>
      <h1>{next ? (next.starts.slice(0, 5) <= t.time ? `${next.class_name} is on now` : `Next: ${next.class_name} at ${clock(next.starts)}`) : slots.length ? "All classes done for today" : "No classes on your timetable today"}</h1>
      <Guide u={u} />
      <div className="today">
        <section className="daylist">
          {slots.length ? <ol>{slots.map((s) => (
            <li key={s.id} className={s === next ? "next" : s.ends.slice(0, 5) <= t.time ? "past" : ""}><time>{clock(s.starts)}<small>{clock(s.ends)}</small></time><div><b>{s.class_name}</b>{s.series && <span>{s.series} {s.label}</span>}{s.note && <span className="muted">{s.note}</span>}</div>
              <form action="/api/class/start" method="post">{s.book_id && <input type="hidden" name="book" value={s.book_id} />}<button className={s === next ? "btn go" : "btn"}>Start class</button></form></li>
          ))}</ol> : <div className="empty"><p>Add your classes once and each day&apos;s list appears here, with the right book ready.</p><div className="row"><a className="btn" href="/timetable">Make my timetable</a><form action="/api/class/start" method="post"><button className="btn go">Start class now</button></form></div></div>}
        </section>
        <div className="sidecol">
          <section className="side" id="board"><h2>Teaching on the smartboard</h2><BoardCode /></section>
          {last && <section className="side"><h2>Continue where you left off</h2><a className="mat" href={`/view/${last.id}`}><i>{KINDS[last.kind]}</i><b>{last.title}</b></a><small>{last.series} {last.label}</small></section>}
        </div>
      </div>
      {notices.length > 0 && <section><h2>Latest notices</h2><ul className="plain">{notices.map((n) => <li key={n.id}><a href="/notices">{n.title}</a> <span className="muted">from {n.sender}</span></li>)}</ul></section>}
      <section><h2>My books</h2>{books.length ? <div className="shelf">{books.map((b) => <Cover key={b.id} b={b} href={`/library/${b.id}`} note={b.chapters ? `${b.done} of ${b.chapters} chapters taught` : undefined} />)}</div> : <p className="empty">No books yet. Ask your school to choose your books.</p>}</section>
      {coding && books.some((b) => b.program === "STEAM") && <section><h2>Coding platform</h2><a className="btn" href={coding.value} target="_blank" rel="noreferrer">Open the coding platform</a></section>}
    </>
  );
}
