import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { day } from "@/lib/util";
import { TeacherTable, teacherStats } from "@/components/school";
import { Guide } from "@/components/guide";
export const metadata = { title: "Overview" };
export default async function SchoolHome() {
  const u = await requireRole("school"), id = u.school_id!;
  const [s, teachers, top] = await Promise.all([one("select *,(select count(*) from school_books where school_id=$1) books from schools where id=$1", [id]), teacherStats(id),
    q("select s.name series,b.label,b.id,count(*) opens from events e join resources r on r.id=e.resource_id join books b on b.id=r.book_id join series s on s.id=b.series_id where e.school_id=$1 and e.kind='open' and e.at>now()-interval '30 days' group by s.id,b.id order by opens desc limit 8", [id])]);
  return (
    <>
      <div className="top"><h1>{s!.name}</h1><a className="btn primary big" href="/teachers/new">Add a teacher</a></div>
      <p className="lead">{teachers.filter((t) => t.active).length} of {s!.user_limit} teacher places used. {s!.books} books available. {s!.valid_until ? `Access until ${day(s!.valid_until)}.` : ""}</p>
      <Guide u={u} />
      <section><h2>How teachers are using TechnoSchool</h2><p className="muted">Materials and classes are counted for the last 30 days.</p><TeacherTable list={teachers} /></section>
      {top.length > 0 && <section><h2>Books used most in the last 30 days</h2><table><thead><tr><th>Book</th><th>Materials opened</th></tr></thead><tbody>{top.map((b) => <tr key={b.id}><td><a href={`/library/${b.id}`}>{b.series} {b.label}</a></td><td>{b.opens}</td></tr>)}</tbody></table></section>}
    </>
  );
}
