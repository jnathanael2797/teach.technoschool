import { getSession, setBoard } from "@/lib/auth";
import { q } from "@/lib/db";
import { sameSite, seeOther } from "@/lib/http";
export async function POST(r: Request) {
  const u = await getSession();
  if (!u || u.role !== "teacher" || !sameSite(r)) return seeOther("/");
  const book = Number((await r.formData()).get("book")) || null;
  if (!u.board) { await setBoard(true); await q("insert into events(user_id,school_id,kind,in_class) values($1,$2,'class',true)", [u.id, u.school_id]); }
  return seeOther(book ? `/class/${book}` : "/class");
}
