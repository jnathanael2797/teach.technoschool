import { requireRole } from "@/lib/auth";
import { myBooks } from "@/lib/access";
import { Cover, count } from "@/components/ui";
export const metadata = { title: "Books" };
export default async function Library() {
  const u = await requireRole("teacher", "school"), books = await myBooks(u);
  return (
    <>
      <h1>{u.role === "teacher" ? "My books" : "Books"}</h1>
      {!books.length && <p className="empty">No books yet. {u.role === "teacher" ? "Ask your school to choose your books." : "TechnoSchool will allot the books your school has chosen."}</p>}
      {["ICT", "STEAM"].map((p) => { const l = books.filter((b) => b.program === p); return l.length > 0 && <section key={p}><h2>{p}</h2><div className="shelf">{l.map((b) => <Cover key={b.id} b={b} href={`/library/${b.id}`} note={u.role === "teacher" && b.done ? `${b.done} of ${b.chapters} chapters taught` : b.materials ? count(b.materials, "material") : "No materials yet"} />)}</div></section>; })}
    </>
  );
}
