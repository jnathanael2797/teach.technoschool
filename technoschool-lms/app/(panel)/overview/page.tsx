import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { day, when } from "@/lib/util";
import { DayBars, Meter } from "@/components/charts";
import { count } from "@/components/ui";
import { Guide } from "@/components/guide";
export const metadata = { title: "Overview" };
export default async function Overview() {
  const me = await requireRole("super_admin");
  const [n, days, coverage, kinds, schools, activity] = await Promise.all([
    one(`select (select count(*) from schools where active) schools,(select count(*) from users where role='teacher' and active) teachers,
      (select coalesce(sum(user_limit),0) from schools where active) places,(select count(*) from resources where school_id is null) materials,
      (select count(*) from events where kind='open' and at>now()-interval '30 days') opens,
      (select count(distinct user_id) from events e join users u on u.id=e.user_id where u.role='teacher' and e.at>now()-interval '30 days') active,
      (select count(*) from books) books,(select count(distinct book_id) from resources where school_id is null) ready`),
    q(`select d::date::text as day, count(e.id) as n from generate_series((now() at time zone 'Asia/Kolkata')::date-29,(now() at time zone 'Asia/Kolkata')::date,interval '1 day') d
       left join events e on e.kind='open' and (e.at at time zone 'Asia/Kolkata')::date=d::date group by d order by d`),
    q(`select s.id,s.name,s.program,count(b.id) books,count(b.id) filter (where exists(select 1 from resources r where r.book_id=b.id and r.school_id is null)) ready
       from series s join books b on b.series_id=s.id group by s.id order by s.program,s.sort`),
    q("select kind,count(*) n from resources where school_id is null group by kind order by n desc"),
    q(`select s.id,s.name,s.city,s.valid_until,s.user_limit,(select max(last_login_at) from users where school_id=s.id) last,
        (select count(*) from users where school_id=s.id and role='teacher' and active) teachers,(select count(*) from school_books where school_id=s.id) books,
        (select count(*) from events where school_id=s.id and kind='open' and at>now()-interval '30 days') opens
       from schools s where s.active order by opens desc, s.name`),
    q(`select * from ((select 'login' k,u.name who,coalesce(s.name,'TechnoSchool') place,e.at,'' what from events e join users u on u.id=e.user_id left join schools s on s.id=u.school_id where e.kind='login' order by e.at desc limit 8)
       union all (select 'upload',coalesce(u.name,'Someone'),coalesce(s.name,'TechnoSchool'),r.created_at,r.title from resources r left join users u on u.id=r.created_by left join schools s on s.id=r.school_id order by r.created_at desc limit 8)
       union all (select 'school','',name,created_at,'' from schools order by created_at desc limit 5)) a order by at desc limit 12`)]);
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const why = (s: (typeof schools)[number]) => [!s.books && "No books", !s.teachers && "No teachers", !s.last && "Never signed in", s.valid_until && s.valid_until <= soon && `Ends ${day(s.valid_until)}`, s.teachers > 0 && s.teachers >= s.user_limit && "All places used"].filter(Boolean) as string[];
  const kindMax = Math.max(1, ...kinds.map((k) => k.n));
  return (
    <>
      <div className="top"><h1>Overview</h1><div className="row"><a className="btn" href="/reports">Reports</a><a className="btn" href="/content/upload">Upload materials</a><a className="btn primary" href="/users/new">Create a user</a></div></div>
      <Guide u={me} />
      <dl className="stats">
        <div><dt>Schools</dt><dd>{n!.schools}</dd><a href="/schools">See schools</a></div>
        <div><dt>Teachers</dt><dd>{n!.teachers}<small>of {n!.places} places</small></dd><a href="/users?role=teacher">See teachers</a></div>
        <div><dt>Teachers active this month</dt><dd>{n!.active}</dd></div>
        <div><dt>Materials opened, last 30 days</dt><dd>{n!.opens}</dd></div>
        <div><dt>Books with materials</dt><dd>{n!.ready}<small>of {n!.books}</small></dd><a href="/content/upload">Upload more</a></div>
      </dl>
      <div className="dash">
        <section className="panelbox wide"><h2>Materials opened each day</h2><p className="muted">Last 30 days, all schools. Point at a bar to see its number.</p><DayBars data={days as never} /></section>
        <section className="panelbox"><h2>Recent activity</h2>{activity.length ? <ul className="feed">{activity.map((a, i) => (
          <li key={i} className={`f-${a.k}`}><span>{a.k === "login" ? <><b>{a.who}</b> signed in</> : a.k === "upload" ? <><b>{a.who}</b> added {a.what}</> : <>School <b>{a.place}</b> created</>}{a.k !== "school" && <small>{a.place}</small>}</span><time>{when(a.at)}</time></li>
        ))}</ul> : <p className="empty">Nothing yet.</p>}</section>
      </div>
      <section className="panelbox"><div className="top"><h2>Schools</h2><a href="/users/new?type=school">Add a school</a></div>
        {schools.length ? <table><thead><tr><th>School</th><th>Teacher places</th><th>Books</th><th>Opened in 30 days</th><th>Last sign-in</th><th>Check</th></tr></thead>
          <tbody>{schools.map((s) => { const w = why(s); return (
            <tr key={s.id}><td><a href={`/schools/${s.id}`}>{s.name}</a><small>{s.city}</small></td>
              <td><span className="mini" role="img" aria-label={`${s.teachers} of ${s.user_limit}`}><span style={{ width: `${s.user_limit ? Math.min(100, (100 * s.teachers) / s.user_limit) : 0}%` }} /></span> {s.teachers} of {s.user_limit}</td>
              <td>{s.books}</td><td>{s.opens}</td><td>{when(s.last)}</td>
              <td>{w.length ? <span className="status wait">{w.join(", ")}</span> : <span className="status ok">All good</span>}</td></tr>); })}</tbody></table>
          : <p className="empty">No schools yet. <a href="/users/new?type=school">Create your first school</a>: choose its books and its login goes out by email.</p>}
      </section>
      <div className="dash">
        <section className="panelbox wide"><h2>Books with materials, by series</h2><p className="muted">A book counts once it has at least one material.</p>
          {["ICT", "STEAM"].map((p) => <div key={p}><h3 className="sub">{p}</h3><ul className="meters">{coverage.filter((c) => c.program === p).map((c) => <Meter key={c.id} label={c.name} value={c.ready} max={c.books} href={`/content/upload?series=${c.id}`} />)}</ul></div>)}</section>
        <section className="panelbox"><h2>Materials by type</h2>{kinds.length ? <ul className="meters">{kinds.map((k) => <Meter key={k.kind} label={KINDS[k.kind] ?? k.kind} value={k.n} max={kindMax} note={count(k.n, "file")} />)}</ul> : <p className="empty">No materials uploaded yet.</p>}</section>
      </div>
    </>
  );
}
