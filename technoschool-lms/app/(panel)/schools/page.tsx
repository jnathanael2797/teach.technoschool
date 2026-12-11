import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { day, when } from "@/lib/util";
export const metadata = { title: "Schools" };
export default async function Schools({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireRole("super_admin");
  const find = ((await searchParams).q ?? "").trim();
  const list = await q(`select s.*,(select count(*) from users where school_id=s.id and role='teacher' and active) teachers,(select count(*) from school_books where school_id=s.id) books,(select max(last_login_at) from users where school_id=s.id) last
    from schools s where s.name ilike '%'||$1||'%' or s.city ilike '%'||$1||'%' or s.code ilike '%'||$1||'%' order by s.name`, [find]);
  return (
    <>
      <div className="top"><h1>Schools</h1><a className="btn primary" href="/users/new?type=school">Add a school</a></div>
      <form className="search"><input name="q" defaultValue={find} placeholder="Find by name, city or short name" aria-label="Find a school" /><button className="btn">Find</button></form>
      {list.length ? <table><thead><tr><th>School</th><th>Teachers</th><th>Books</th><th>Access until</th><th>Last sign-in</th></tr></thead>
        <tbody>{list.map((s) => <tr key={s.id}><td><a href={`/schools/${s.id}`}>{s.name}</a>{!s.active && <span className="off">Off</span>}<small>{s.city}</small></td><td>{s.teachers} of {s.user_limit}</td><td>{s.books}</td><td>{day(s.valid_until)}</td><td>{when(s.last)}</td></tr>)}</tbody></table>
        : <p className="empty">{find ? `No school matches "${find}".` : "No schools yet."}</p>}
    </>
  );
}
