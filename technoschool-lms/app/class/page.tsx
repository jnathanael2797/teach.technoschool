import { requireClass } from "@/lib/auth";
import { one } from "@/lib/db";
import { myBooks } from "@/lib/access";
import { ClassBar } from "@/components/classbar";
import { Cover } from "@/components/ui";
export const metadata = { title: "Class" };
export default async function ClassHome() {
  const u = await requireClass();
  const [books, coding] = await Promise.all([myBooks(u), one("select value from settings where key='coding_url' and value<>''")]);
  return (
    <div className="classroom"><ClassBar />
      <main><h1>Choose a book</h1><div className="shelf">{books.map((b) => <Cover key={b.id} b={b} href={`/class/${b.id}`} />)}</div>{!books.length && <p className="empty">No books are available.</p>}
        {coding && books.some((b) => b.program === "STEAM") && <p><a className="btn big" href={coding.value} target="_blank" rel="noreferrer">Open the coding platform</a></p>}</main></div>
  );
}
