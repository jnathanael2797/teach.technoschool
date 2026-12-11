import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { addSeries } from "@/app/actions/content";
import { ActionForm } from "@/components/forms";
import { Meter } from "@/components/charts";
export const metadata = { title: "All books" };
export default async function Content() {
  await requireRole("admin", "super_admin");
  const list = await q(`select s.*,(select count(*) from books where series_id=s.id) books,(select count(*) from resources r join books b on b.id=r.book_id where b.series_id=s.id and r.school_id is null) materials,
    (select count(*) from books b where b.series_id=s.id and exists(select 1 from resources r where r.book_id=b.id and r.school_id is null)) ready from series s order by s.program,s.sort`);
  const n = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <>
      <div className="top"><h1>All books</h1><a className="btn primary big" href="/content/upload">Upload materials</a></div>
      <p className="lead">Each series and how many of its books have materials. Open a series to manage its books and chapters.</p>
      {["ICT", "STEAM"].map((p) => <section key={p}><h2>{p}</h2><ul className="meters big">{list.filter((s) => s.program === p).map((s) => <Meter key={s.id} label={s.name} value={s.ready} max={s.books} href={`/content/${s.id}`} note={`${s.ready} of ${s.books} books, ${s.materials} files`} />)}</ul></section>)}
      <details className="box"><summary>Add a series</summary><ActionForm action={addSeries} submit="Add series" reset>
        <div className="two"><label>Program<select name="program"><option>ICT</option><option>STEAM</option></select></label><label>Series name<input name="name" required /></label></div>
        <label>Short note<input name="note" /></label>
        <div className="three"><label>Books are called<select name="kind"><option>Class</option><option>Level</option></select></label><label>From<select name="from">{n.map((i) => <option key={i}>{i}</option>)}</select></label><label>To<select name="to" defaultValue={8}>{n.map((i) => <option key={i}>{i}</option>)}</select></label></div>
      </ActionForm></details>
    </>
  );
}
