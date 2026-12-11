import { one, q, type Row } from "./db";
import type { User } from "./auth";

/** SQL condition for the books a person may open. `n` is the number of the parameter that holds their id. */
const allowed = (u: User, n: number) =>
  u.role === "super_admin" || u.role === "admin" ? `$${n}::int is not null`
    : `b.id in (select sb.book_id from school_books sb join users me on me.id=$${n} where sb.school_id=me.school_id
        and (me.role='school' or me.all_books or exists(select 1 from teacher_books tb where tb.user_id=me.id and tb.book_id=sb.book_id)))`;

export type Book = { id: number; label: string; grade: number | null; series_id: number; series: string; program: string; materials: number; chapters: number; done: number };
const cols = (n: number, m: number) => `b.id,b.label,b.grade,b.series_id,s.name series,s.program,
  (select count(*) from resources r where r.book_id=b.id and ${mine(m)}) materials,
  (select count(*) from chapters c where c.book_id=b.id) chapters,
  (select count(*) from progress p join chapters c on c.id=p.chapter_id where c.book_id=b.id and p.user_id=$${n}) done`;
/** Company materials, plus the person's own school's. `m` holds the school id. */
const mine = (m: number) => `(r.school_id is null or r.school_id=$${m}::int)`;

export const myBooks = (u: User) =>
  q<Book>(`select ${cols(1, 2)} from books b join series s on s.id=b.series_id where ${allowed(u, 1)} order by s.program,b.grade nulls last,s.sort,b.sort`, [u.id, u.school_id]);
export const getBook = (u: User, id: number) =>
  one<Book>(`select ${cols(1, 2)} from books b join series s on s.id=b.series_id where b.id=$3 and ${allowed(u, 1)}`, [u.id, u.school_id, id]);

export const chaptersOf = (u: User, bookId: number) =>
  q(`select c.id,c.unit,c.title,(p.user_id is not null) done from chapters c left join progress p on p.chapter_id=c.id and p.user_id=$2 where c.book_id=$1 order by c.sort,c.id`, [bookId, u.id]);
export const materialsOf = (u: User, bookId: number) =>
  q(`select r.* from resources r where r.book_id=$1 and ${mine(2)} and (r.in_class or not $3) order by r.kind,r.title`, [bookId, u.school_id, u.board]);

export async function getResource(u: User, id: number): Promise<Row | undefined> {
  if (!Number.isInteger(id)) return;
  return one(`select r.*,b.label book,s.name series from resources r join books b on b.id=r.book_id join series s on s.id=b.series_id
    where r.id=$3 and ${mine(2)} and (r.in_class or not $4) and ${allowed(u, 1)}`, [u.id, u.school_id, id, u.board]);
}
export const canEdit = (u: User, r: Row) => (u.role === "school" ? r.school_id === u.school_id : (u.role === "admin" || u.role === "super_admin") && r.school_id === null);

export const noticesFor = (u: User, limit = 50) =>
  q(`select n.*, (n.created_at>$4) fresh from notices n left join books b on b.id=n.book_id
     where $2=any(n.roles) and (n.school_id is null or n.school_id=$3) and n.created_at>=$5 and (n.book_id is null or ${allowed(u, 1)})
     order by n.created_at desc limit ${limit}`, [u.id, u.role, u.school_id, u.notices_read_at, u.created_at]);
