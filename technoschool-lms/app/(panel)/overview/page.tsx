import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { day, when } from "@/lib/util";
export const metadata = { title: "Overview" };
export default async function Overview() {
  await requireRole("super_admin");
  const n = (await one(`select (select count(*) from schools where active) schools,(select count(*) from users where role='teacher' and active) teachers,
    (select count(*) from resources where school_id is null) materials,(select count(*) from events where kind='open' and at>now()-interval '30 days') opens`))!;
  const attention = await q(`select s.id,s.name,s.valid_until,s.user_limit,(select max(last_login_at) from users where school_id=s.id) last,
      (select count(*) from users where school_id=s.id and role='teacher' and active) teachers,(select count(*) from school_books where school_id=s.id) books
    from schools s where s.active order by s.created_at desc`);
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const rows = attention.map((s) => ({ id: s.id as number, name: s.name as string, why: [!s.books && "No books allotted", !s.teachers && "No teachers yet", !s.last && "Nobody has signed in", s.valid_until && s.valid_until <= soon && `Access ends ${day(s.valid_until)}`, s.teachers > 0 && s.teachers >= s.user_limit && "All teacher places used"].filter(Boolean) })).filter((s) => s.why.length);
  const active = await q(`select s.id,s.name,count(*) filter (where e.kind='open') opens,count(distinct e.user_id) people,max(e.at) last from events e join schools s on s.id=e.school_id where e.at>now()-interval '30 days' group by s.id order by opens desc limit 10`);
  return (
    <>
      <div className="top"><h1>Overview</h1><a className="btn primary" href="/schools/new">Add a school</a></div>
      <p className="lead">{n.schools} active schools, {n.teachers} teachers and {n.materials} company materials. Materials were opened {n.opens} times in the last 30 days.</p>
      <section><h2>Needs attention</h2>{rows.length ? <table><thead><tr><th>School</th><th>What to look at</th></tr></thead><tbody>{rows.map((s) => <tr key={s.id}><td><a href={`/schools/${s.id}`}>{s.name}</a></td><td>{s.why.join(". ")}</td></tr>)}</tbody></table> : <p className="empty">{n.schools ? "Every school is set up and in use." : "Add your first school to begin. You choose its books and its login is sent by email."}</p>}</section>
      {active.length > 0 && <section><h2>Most active in the last 30 days</h2><table><thead><tr><th>School</th><th>Materials opened</th><th>People</th><th>Last used</th></tr></thead><tbody>{active.map((s) => <tr key={s.id}><td><a href={`/schools/${s.id}`}>{s.name}</a></td><td>{s.opens}</td><td>{s.people}</td><td>{when(s.last)}</td></tr>)}</tbody></table></section>}
    </>
  );
}
