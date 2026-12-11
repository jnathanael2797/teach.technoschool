import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { chaptersOf, getBook, materialsOf } from "@/lib/access";
import { localUploads, storageReady } from "@/lib/files";
import { Uploader } from "@/components/uploader";
import { Guide } from "@/components/guide";
export const metadata = { title: "Upload materials" };
export default async function Upload({ searchParams }: { searchParams: Promise<{ series?: string; book?: string; chapter?: string }> }) {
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
              <Uploader key={book.id} bookId={book.id} chapters={chapters as never} userId={u.id} local={localUploads} ready={storageReady} program={book.program} initialChapter={chapters.some((c) => c.id === Number(p.chapter)) ? Number(p.chapter) : 0} />
              <div className="inbook">
                <h3>What&apos;s in {book.series} {book.label}</h3>
                <p className="muted">{chapters.filter((c) => company.some((m) => m.chapter_id === c.id)).length} of {chapters.length} chapters have materials. Press a chapter to add to it.</p>
                <ol className="cmap">
                  <li className={company.some((m) => m.kind === "ebook") ? "has" : "gap"}>
                    <div><b>E-book</b><small>{company.some((m) => m.kind === "ebook") ? "Added" : "Not added yet: choose E-book as the type"}</small></div>
                    <ul>{company.filter((m) => m.kind === "ebook").map((m) => <li key={m.id}><a href={`/view/${m.id}`}>{m.title}</a> <a className="edit" href={`/content/material/${m.id}`}>Edit</a></li>)}</ul>
                  </li>
                  {chapters.map((c, i) => {
                    const list = company.filter((m) => m.chapter_id === c.id && m.kind !== "ebook");
                    return (
                      <li key={c.id} className={`${list.length ? "has" : "gap"} ${Number(p.chapter) === c.id ? "sel" : ""}`}>
                        <a className="cname" href={`/content/upload?book=${book.id}&chapter=${c.id}#add`}><span>{i + 1}</span>{c.title}<small>{list.length ? `${list.length} ${list.length === 1 ? "file" : "files"}` : "Empty"}</small></a>
                        {list.length > 0 && <ul>{list.map((m) => <li key={m.id}><a href={`/view/${m.id}`}>{m.title}</a> <span className="muted">{KINDS[m.kind]}{!m.in_class && ", hidden on smartboard"}</span> <a className="edit" href={`/content/material/${m.id}`}>Edit</a></li>)}</ul>}
                      </li>
                    );
                  })}
                  {company.some((m) => m.kind !== "ebook" && !chapters.some((c) => c.id === m.chapter_id)) && <li className="gap"><div><b>Not in a chapter</b><small>Edit these and choose a chapter</small></div><ul>{company.filter((m) => m.kind !== "ebook" && !chapters.some((c) => c.id === m.chapter_id)).map((m) => <li key={m.id}>{m.title} <a className="edit" href={`/content/material/${m.id}`}>Edit</a></li>)}</ul></li>}
                </ol>
                <p><a href={`/content/book/${book.id}`}>Edit the chapter list</a></p>
              </div>
            </div>
          ) : <p className="muted">Choose a book first.</p>}
        </li>
      </ol>
    </>
  );
}
