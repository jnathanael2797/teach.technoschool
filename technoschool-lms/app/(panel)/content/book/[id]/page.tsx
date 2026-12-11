import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { chaptersOf, getBook, materialsOf } from "@/lib/access";
import { saveChapters } from "@/app/actions/content";
import { ActionForm } from "@/components/forms";
import { ManageTable } from "@/components/manage";
export const metadata = { title: "Book" };
export default async function BookAdmin({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("admin", "super_admin"), id = Number((await params).id);
  const b = Number.isInteger(id) ? await getBook(u, id) : null;
  if (!b) notFound();
  const [chapters, materials] = [await chaptersOf(u, id), await materialsOf(u, id)];
  const text = chapters.map((c, i) => (c.unit !== (chapters[i - 1]?.unit ?? "") ? `# ${c.unit}\n` : "") + c.title).join("\n");
  return (
    <>
      <p><a href={`/content/${b.series_id}`}>{b.series}</a></p><div className="top"><h1>{b.series} {b.label}</h1><a className="btn primary" href={`/content/upload?book=${id}#add`}>Upload materials</a></div>
            <section><h2>Materials in this book</h2><ManageTable list={materials} chapters={chapters} /></section>
      <details className="box"><summary>Edit the chapter list ({chapters.length})</summary><ActionForm key={text} action={saveChapters.bind(null, id)} submit="Save chapters"><label>One chapter on each line. Start a line with # for a unit heading.<textarea name="chapters" rows={14} defaultValue={text} /></label><p className="muted">If you rename or remove a chapter, its materials move to Whole book.</p></ActionForm></details>
    </>
  );
}
