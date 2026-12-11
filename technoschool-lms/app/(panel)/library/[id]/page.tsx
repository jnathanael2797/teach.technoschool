import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { chaptersOf, getBook, materialsOf } from "@/lib/access";
import { localUploads, storageReady } from "@/lib/files";
import { ManageTable } from "@/components/manage";
import { Uploader } from "@/components/uploader";
import { Chapters } from "@/components/ui";
export const metadata = { title: "Book" };
export default async function LibraryBook({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("teacher", "school"), id = Number((await params).id);
  const b = Number.isInteger(id) ? await getBook(u, id) : null;
  if (!b) notFound();
  const [chapters, materials] = [await chaptersOf(u, id), await materialsOf(u, id)];
  return (
    <>
      <p><a href="/library">All books</a></p>
      <div className="top"><h1>{b.series} {b.label}</h1>{u.role === "teacher" && <form action="/api/class/start" method="post"><input type="hidden" name="book" value={id} /><button className="btn go">Start class</button></form>}</div>
      {u.role === "school" && <details className="box"><summary>Add your school&apos;s own material</summary><p className="muted">Only teachers at your school will see it.</p><Uploader bookId={id} chapters={chapters as never} userId={u.id} local={localUploads} ready={storageReady} program={b.program} /><ManageTable list={materials.filter((m) => m.school_id)} chapters={chapters} /></details>}
      <Chapters chapters={chapters} materials={materials} href={(m) => `/view/${m}`} tick={u.role === "teacher"} />
    </>
  );
}
