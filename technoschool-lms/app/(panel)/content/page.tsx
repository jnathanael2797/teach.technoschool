import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { addSeries } from "@/app/actions/content";
import { ActionForm } from "@/components/forms";
export const metadata = { title: "Books and materials" };
export default async function Content() {
  await requireRole("admin", "super_admin");
  const list = await q(`select s.*,(select count(*) from books where series_id=s.id) books,(select count(*) from resources r join books b on b.id=r.book_id where b.series_id=s.id and r.school_id is null) materials,
    (select count(*) from books b where b.series_id=s.id and not exists(select 1 from resources r where r.book_id=b.id and r.school_id is null)) blank from series s order by s.program,s.sort`);
  const n = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <>
      <h1>Books and materials</h1><p className="lead">Choose a series, then a book, to upload its materials.</p>
      {["ICT", "STEAM"].map((p) => <section key={p}><h2>{p}</h2><table><thead><tr><th>Series</th><th>Books</th><th>Materials</th><th>Books still empty</th></tr></thead><tbody>{list.filter((s) => s.program === p).map((s) => <tr key={s.id}><td><a href={`/content/${s.id}`}>{s.name}</a><small>{s.note}</small></td><td>{s.books}</td><td>{s.materials}</td><td>{s.blank || "None"}</td></tr>)}</tbody></table></section>)}
      <details className="box"><summary>Add a series</summary><ActionForm action={addSeries} submit="Add series" reset>
        <div className="two"><label>Program<select name="program"><option>ICT</option><option>STEAM</option></select></label><label>Series name<input name="name" required /></label></div>
        <label>Short note<input name="note" /></label>
        <div className="three"><label>Books are called<select name="kind"><option>Class</option><option>Level</option></select></label><label>From<select name="from">{n.map((i) => <option key={i}>{i}</option>)}</select></label><label>To<select name="to" defaultValue={8}>{n.map((i) => <option key={i}>{i}</option>)}</select></label></div>
      </ActionForm></details>
    </>
  );
}
