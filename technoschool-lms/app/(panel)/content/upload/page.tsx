import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { chaptersOf, getBook, materialsOf } from "@/lib/access";
import { localUploads, storageReady } from "@/lib/files";
import { Uploader } from "@/components/uploader";
import { Guide } from "@/components/guide";
export const metadata = { title: "Upload materials" };
export default async function Upload({ searchParams }: { searchParams: Promise<{ series?: string; book?: string }> }) {
  const u = await requireRole("admin", "super_admin"), p = await searchParams;
  const rows = await q(`select s.id sid,s.name,s.program,b.id,b.label,(select count(*) from resources r where r.book_id=b.id and r.school_id is null) n
    from series s join books b on b.series_id=s.id order by s.program,s.sort,b.sort`);
  const series = [...new Map(rows.map((r) => [r.sid, { id: r.sid as number, name: r.name as string, program: r.program as string, books: rows.filter((b) => b.sid === r.sid) }])).values()];
  const book = Number(p.book) ? await getBook(u, Number(p.book)) : null;
  const sel = series.find((s) => s.id === (book?.series_id ?? Number(p.series)));
  const [chapters, materials] = book ? [await chaptersOf(u, book.id), await materialsOf(u, book.id)] : [[], []];
  const company = materials.filter((m) => !m.school_id);
  return (
    <>
      <h1>Upload materials</h1>
      {u.role === "admin" && <Guide u={u} />}
      <ol className="steps">
        <li className={sel ? "done" : "now"}>
          <h2>Choose the series</h2>
          {["ICT", "STEAM"].map((prog) => (
            <div key={prog} className="srow"><h3 className="sub">{prog}</h3><div className="pills">{series.filter((s) => s.program === prog).map((s) => (
              <a key={s.id} href={`/content/upload?series=${s.id}#class`} aria-current={sel?.id === s.id ? "true" : undefined} className={prog === "STEAM" ? "steam" : ""}>
                {s.name}<small>{s.books.filter((b) => b.n > 0).length} of {s.books.length} books ready</small></a>
            ))}</div></div>
          ))}
        </li>
        <li id="class" className={!sel ? "later" : book ? "done" : "now"}>
          <h2>Choose the {sel?.books.some((b) => /^Level/.test(b.label)) ? "level" : "class or book"}</h2>
          {sel ? <div className="pills books">{sel.books.map((b) => (
            <a key={b.id} href={`/content/upload?book=${b.id}#add`} aria-current={book?.id === b.id ? "true" : undefined}>{b.label}<small>{b.n ? `${b.n} ${b.n === 1 ? "file" : "files"}` : "Empty"}</small></a>
          ))}</div> : <p className="muted">Choose a series first.</p>}
        </li>
        <li id="add" className={book ? "now" : "later"}>
          <h2>{book ? `Add materials to ${book.series} ${book.label}` : "Add materials"}</h2>
          {book ? (
            <div className="studio">
              <Uploader key={book.id} bookId={book.id} chapters={chapters as never} userId={u.id} local={localUploads} ready={storageReady} program={book.program} />
              <div className="inbook"><h3>Already in this book ({company.length})</h3>
                {company.length ? <ul>{company.map((m) => {
                  const i = chapters.findIndex((c) => c.id === m.chapter_id);
                  return <li key={m.id}><a href={`/view/${m.id}`}>{m.title}</a><small>{KINDS[m.kind]}, {i < 0 ? "whole book" : `chapter ${i + 1}`}{!m.in_class && ", hidden on smartboard"}</small><a className="edit" href={`/content/material/${m.id}`}>Edit</a></li>;
                })}</ul> : <p className="muted">Nothing yet. What you add appears here.</p>}
                <p><a href={`/content/book/${book.id}`}>Manage this book and its chapters</a></p>
              </div>
            </div>
          ) : <p className="muted">Choose a book first.</p>}
        </li>
      </ol>
    </>
  );
}
