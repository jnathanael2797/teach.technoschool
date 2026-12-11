"use server";
import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import type { Result } from "@/lib/const";
import { getSession, requireAny, requireRole } from "@/lib/auth";
import { getBook } from "@/lib/access";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function addSlot(f: FormData): Promise<Result> {
  const u = await requireRole("teacher");
  const starts = s(f, "starts"), ends = s(f, "ends"), name = s(f, "class_name"), once = f.get("repeat") === "once";
  const days = f.getAll("day").map(Number).filter((d) => d >= 1 && d <= 7), date = s(f, "on_date");
  if (!name) return { error: "Enter the class, such as 5 A." };
  if (!/^\d\d:\d\d$/.test(starts) || !/^\d\d:\d\d$/.test(ends) || ends <= starts) return { error: "The end time must be after the start time." };
  if (once ? !/^\d{4}-\d\d-\d\d$/.test(date) : !days.length) return { error: once ? "Choose the date." : "Choose at least one day." };
  const bookId = Number(f.get("book")) || null;
  if (bookId && !(await getBook(u, bookId))) return { error: "That book isn't available." };
  for (const d of once ? [null] : days) {
    const clash = await one("select class_name from timetable where user_id=$1 and (day=$2 or on_date=$3) and starts<$5::time and ends>$4::time", [u.id, d, once ? date : null, starts, ends]);
    if (clash) return { error: `You already have ${clash.class_name} at that time.` };
  }
  for (const d of once ? [null] : days)
    await q("insert into timetable(user_id,day,on_date,starts,ends,class_name,book_id,note) values($1,$2,$3,$4,$5,$6,$7,$8)", [u.id, d, once ? date : null, starts, ends, name, bookId, s(f, "note")]);
  revalidatePath("/", "layout");
  return { ok: "Added to your timetable." };
}
export async function removeSlot(id: number): Promise<Result> {
  const u = await requireRole("teacher");
  await q("delete from timetable where id=$1 and user_id=$2", [id, u.id]);
  revalidatePath("/", "layout");
  return { ok: "Removed." };
}
/** Works in class mode too, so a chapter can be ticked off at the board. */
export async function markChapter(id: number, done: boolean) {
  const u = await getSession();
  if (u?.role !== "teacher") return;
  const c = await one("select book_id from chapters where id=$1", [id]);
  if (!c || !(await getBook(u, c.book_id))) return;
  if (done) await q("insert into progress(user_id,chapter_id) values($1,$2) on conflict do nothing", [u.id, id]);
  else await q("delete from progress where user_id=$1 and chapter_id=$2", [u.id, id]);
  revalidatePath("/", "layout");
}
export async function readNotices() {
  const u = await requireAny();
  await q("update users set notices_read_at=now() where id=$1", [u.id]);
  revalidatePath("/", "layout");
}
