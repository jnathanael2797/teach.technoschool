import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { one } from "@/lib/db";
import { myBooks } from "@/lib/access";
import { addBook, editSeries } from "@/app/actions/content";
import { ActionForm } from "@/components/forms";
import { Cover, count } from "@/components/ui";
export const metadata = { title: "Series" };
export default async function Series({ params }: { params: Promise<{ series: string }> }) {
  const u = await requireRole("admin", "super_admin"), id = Number((await params).series);
  const s = Number.isInteger(id) ? await one("select * from series where id=$1", [id]) : null;
  if (!s) notFound();
  const books = (await myBooks(u)).filter((b) => b.series_id === id);
  return (
    <>
      <p><a href="/content">All series</a></p><h1>{s.name}</h1>{s.note && <p className="lead">{s.note}</p>}
      <div className="shelf">{books.map((b) => <Cover key={b.id} b={b} href={`/content/book/${b.id}`} note={b.materials ? count(b.materials, "material") : "No materials yet"} />)}</div>
      <div className="cols"><details className="box"><summary>Add a book to this series</summary><ActionForm action={addBook.bind(null, id)} submit="Add book" reset><label>Book name<input name="label" placeholder="Class 10" required /></label></ActionForm></details>
        <details className="box"><summary>Rename this series</summary><ActionForm action={editSeries.bind(null, id)} submit="Save"><label>Series name<input name="name" defaultValue={s.name} required /></label><label>Short note<input name="note" defaultValue={s.note} /></label></ActionForm></details></div>
    </>
  );
}
