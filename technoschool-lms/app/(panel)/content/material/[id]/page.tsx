import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { canEdit, chaptersOf, getResource } from "@/lib/access";
import { KINDS } from "@/lib/const";
import { editMaterial } from "@/app/actions/content";
import { ActionForm } from "@/components/forms";
export const metadata = { title: "Edit material" };
export default async function EditMaterial({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("admin", "super_admin", "school"), r = await getResource(u, Number((await params).id));
  if (!r || !canEdit(u, r)) notFound();
  const chapters = await chaptersOf(u, r.book_id);
  return (
    <>
      <p><a href={u.role === "school" ? `/library/${r.book_id}` : `/content/book/${r.book_id}`}>{r.series} {r.book}</a></p><h1>Edit material</h1>
      <ActionForm action={editMaterial.bind(null, r.id)} submit="Save changes">
        <label>Title<input name="title" defaultValue={r.title} required /></label>
        <div className="two"><label>Type<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Chapter<select name="chapter" defaultValue={r.chapter_id ?? 0}><option value={0}>Whole book (e-books only)</option>{chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}</select></label></div>
        <label className="check"><input type="checkbox" name="in_class" defaultChecked={r.in_class} /> Show on the classroom smartboard</label>
        <label className="check"><input type="checkbox" name="downloadable" defaultChecked={r.downloadable} /> Allow download</label>
      </ActionForm>
    </>
  );
}
