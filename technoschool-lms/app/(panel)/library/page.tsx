import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { myBooks } from "@/lib/access";
import { KINDS } from "@/lib/const";
import { Cover, count } from "@/components/ui";
export const metadata = { title: "Books" };
export default async function Library({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requireRole("teacher", "school"), books = await myBooks(u), find = ((await searchParams).q ?? "").trim();
  const ids = books.map((b) => b.id);
  const [mats, chaps] = find.length >= 2 ? await Promise.all([
    q(`select r.id,r.title,r.kind,b.label,s.name series from resources r join books b on b.id=r.book_id join series s on s.id=b.series_id
       where r.book_id=any($1::int[]) and (r.school_id is null or r.school_id=$2::int) and r.title ilike '%'||$3||'%' order by s.sort,b.sort limit 40`, [ids, u.school_id, find]),
    q(`select c.id,c.title,c.book_id,b.label,s.name series from chapters c join books b on b.id=c.book_id join series s on s.id=b.series_id
       where c.book_id=any($1::int[]) and c.title ilike '%'||$2||'%' order by s.sort,b.sort,c.sort limit 40`, [ids, find])]) : [[], []];
  return (
    <>
      <h1>{u.role === "teacher" ? "My books" : "Books"}</h1>
      {books.length > 0 && <form className="search big"><input name="q" defaultValue={find} placeholder="Search for a chapter or material, such as Scratch or Excel" aria-label="Search your books" /><button className="btn primary">Search</button>{find && <a className="btn" href="/library">Clear</a>}</form>}
      {find && (
        <section><h2>Results for &ldquo;{find}&rdquo;</h2>
          {find.length < 2 ? <p className="empty">Type at least two letters.</p> : !mats.length && !chaps.length ? <p className="empty">Nothing found. Try a shorter word, such as &ldquo;Word&rdquo; instead of &ldquo;MS Word 2019&rdquo;.</p> : <>
            {mats.length > 0 && <><h3 className="sub">Materials</h3><ul className="materials flat">{mats.map((m) => <li key={m.id}><a className={`mat k-${m.kind}`} href={`/view/${m.id}`}><i>{KINDS[m.kind]}, {m.series} {m.label}</i><b>{m.title}</b></a></li>)}</ul></>}
            {chaps.length > 0 && <><h3 className="sub">Chapters</h3><ul className="plain">{chaps.map((c) => <li key={c.id}><a href={`/library/${c.book_id}#c${c.id}`}>{c.title}</a> <span className="muted">{c.series} {c.label}</span></li>)}</ul></>}
          </>}
        </section>
      )}
      {!books.length && <p className="empty">No books yet. {u.role === "teacher" ? "Ask your school to choose your books." : "TechnoSchool will allot the books your school has chosen."}</p>}
      {["ICT", "STEAM"].map((p) => { const l = books.filter((b) => b.program === p); return l.length > 0 && <section key={p}><h2>{p}</h2><div className="shelf">{l.map((b) => <Cover key={b.id} b={b} href={`/library/${b.id}`} note={u.role === "teacher" && b.done ? `${b.done} of ${b.chapters} chapters taught` : b.materials ? count(b.materials, "material") : "No materials yet"} />)}</div></section>; })}
    </>
  );
}
