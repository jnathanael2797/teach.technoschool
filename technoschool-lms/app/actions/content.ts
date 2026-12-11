"use server";
import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import { KINDS, type Question, type Result } from "@/lib/const";
import { requireRole, type User } from "@/lib/auth";
import { canEdit, getBook } from "@/lib/access";
import { removeFile } from "@/lib/files";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");
const unique = (e: unknown) => (e as { code?: string }).code === "23505";

export async function addSeries(f: FormData): Promise<Result> {
  await requireRole("admin", "super_admin");
  const name = s(f, "name"), program = f.get("program") === "STEAM" ? "STEAM" : "ICT";
  const kind = f.get("kind") === "Level" ? "Level" : "Class", from = Number(f.get("from")), to = Number(f.get("to"));
  if (!name) return { error: "Enter the series name." };
  if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from && to <= 12)) return { error: "Choose a range between 1 and 12." };
  const r = await one("insert into series(program,name,note,sort) values($1,$2,$3,(select coalesce(max(sort),0)+1 from series)) on conflict do nothing returning id", [program, name, s(f, "note")]);
  if (!r) return { error: "That series already exists." };
  for (let i = from; i <= to; i++) await q("insert into books(series_id,label,grade,sort) values($1,$2,$3,$4)", [r.id, `${kind} ${i}`, kind === "Class" ? i : null, i]);
  refresh();
  return { ok: `${name} added with ${to - from + 1} books.` };
}
export async function editSeries(id: number, f: FormData): Promise<Result> {
  await requireRole("admin", "super_admin");
  if (!s(f, "name")) return { error: "Enter the series name." };
  try { await q("update series set name=$2,note=$3 where id=$1", [id, s(f, "name"), s(f, "note")]); }
  catch (e) { if (unique(e)) return { error: "Another series already has that name." }; throw e; }
  refresh();
  return { ok: "Saved." };
}
export async function addBook(seriesId: number, f: FormData): Promise<Result> {
  await requireRole("admin", "super_admin");
  const label = s(f, "label"), m = /^Class (\d+)$/i.exec(label);
  if (!label) return { error: "Enter the book's name, such as Class 10." };
  const r = await q("insert into books(series_id,label,grade,sort) values($1,$2,$3,(select coalesce(max(sort),0)+1 from books where series_id=$1)) on conflict do nothing returning id", [seriesId, label, m ? +m[1] : null]);
  if (!r.length) return { error: "This series already has that book." };
  refresh();
  return { ok: `${label} added.` };
}
/** The whole chapter list as text. Chapters that keep their name keep their materials and progress. */
export async function saveChapters(bookId: number, f: FormData): Promise<Result> {
  await requireRole("admin", "super_admin");
  const old = await q("select id,unit,title from chapters where book_id=$1 order by sort,id", [bookId]);
  let unit = "", sort = 0;
  const keep: number[] = [];
  for (const line of s(f, "chapters").split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith("#")) { unit = line.replace(/^#+\s*/, ""); continue; }
    const match = old.find((c) => c.title === line && c.unit === unit && !keep.includes(c.id)) ?? old.find((c) => c.title === line && !keep.includes(c.id));
    if (match) await q("update chapters set unit=$2,sort=$3 where id=$1", [match.id, unit, ++sort]);
    keep.push(match?.id ?? (await q("insert into chapters(book_id,unit,title,sort) values($1,$2,$3,$4) returning id", [bookId, unit, line, ++sort]))[0].id);
  }
  await q("delete from chapters where book_id=$1 and not (id=any($2::int[]))", [bookId, keep]);
  refresh();
  return { ok: `${keep.length} chapters saved.` };
}

export type NewMaterial = {
  bookId: number; chapterId: number | null; kind: string; title: string; downloadable: boolean; inClass: boolean;
  file?: { path: string; name: string; mime: string; size: number }; url?: string; quiz?: Question[];
};
async function announce(u: User, bookId: number, book: string) {
  if ((await q("select 1 from notices where created_by=$1 and book_id=$2 and created_at>now()-interval '3 hours'", [u.id, bookId])).length) return;
  await q("insert into notices(title,body,roles,school_id,book_id,created_by,sender) values($1,$2,'{school,teacher}',$3,$4,$5,$6)",
    [`New materials in ${book}`, "Open the book to see what was added.", u.school_id, bookId, u.id, u.school_name ?? "TechnoSchool"]);
}
export async function addMaterial(m: NewMaterial): Promise<Result> {
  const u = await requireRole("admin", "super_admin", "school");
  const b = await getBook(u, Number(m.bookId));
  if (!b) return { error: "That book isn't available." };
  const title = String(m.title ?? "").trim().slice(0, 200);
  if (!title) return { error: "Give the material a title." };
  if (!(m.kind in KINDS)) return { error: "Choose the type of material." };
  m.chapterId = m.kind === "ebook" ? null : Number(m.chapterId) || null;
  if (m.kind !== "ebook" && !m.chapterId) return { error: "Choose the chapter it belongs to. Only e-books are for the whole book." };
  if (m.chapterId && !(await one("select 1 from chapters where id=$1 and book_id=$2", [m.chapterId, b.id]))) return { error: "That chapter isn't in this book." };
  let source = "link", url: string | null = null, quiz: Question[] | null = null;
  if (m.file) {
    source = "file";
    if (!String(m.file.path).startsWith(`uploads/${u.id}/`) || m.file.path.includes("..")) return { error: "Upload the file again." };
  } else if (m.quiz) {
    source = "quiz";
    quiz = m.quiz.map((x) => {
      const right = String(x.options[x.answer] ?? "").trim();
      const options = x.options.map((o) => String(o).trim()).filter(Boolean);
      return { q: String(x.q).trim(), options, answer: options.indexOf(right) };
    });
    if (!quiz.length || quiz.some((x) => !x.q || x.options.length < 2 || x.answer < 0)) return { error: "Each question needs its text, at least two options and a correct answer." };
  } else {
    url = String(m.url ?? "").trim();
    if (!/^https:\/\/[^\s]+$/.test(url)) return { error: "Paste a full link that starts with https://" };
  }
  await q(`insert into resources(book_id,chapter_id,school_id,kind,title,source,url,file_path,file_name,mime,size,quiz,downloadable,in_class,created_by)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [b.id, m.chapterId || null, u.school_id, m.kind, title, source, url, m.file?.path ?? null, m.file?.name ?? null, m.file?.mime ?? null, m.file?.size ?? null, quiz ? JSON.stringify(quiz) : null, !!m.downloadable, !!m.inClass, u.id]);
  await announce(u, b.id, `${b.series} ${b.label}`);
  refresh();
  return { ok: `${title} added.` };
}
async function editable(id: number) {
  const u = await requireRole("admin", "super_admin", "school");
  const r = await one("select * from resources where id=$1", [id]);
  if (!r || !canEdit(u, r)) throw new Error("Not allowed");
  return r;
}
export async function editMaterial(id: number, f: FormData): Promise<Result> {
  const r = await editable(id);
  const title = s(f, "title"), kind = s(f, "kind"), ch = kind === "ebook" ? null : Number(f.get("chapter")) || null;
  if (!title) return { error: "Give the material a title." };
  if (!(kind in KINDS)) return { error: "Choose the type of material." };
  if (kind !== "ebook" && !ch) return { error: "Choose the chapter it belongs to. Only e-books are for the whole book." };
  if (ch && !(await one("select 1 from chapters where id=$1 and book_id=$2", [ch, r.book_id]))) return { error: "That chapter isn't in this book." };
  await q("update resources set title=$2,kind=$3,chapter_id=$4,downloadable=$5,in_class=$6 where id=$1", [id, title, kind, ch, f.get("downloadable") === "on", f.get("in_class") === "on"]);
  refresh();
  return { ok: "Saved." };
}
export async function deleteMaterial(id: number): Promise<Result> {
  const r = await editable(id);
  await q("delete from resources where id=$1", [id]);
  if (r.file_path) await removeFile(r.file_path);
  refresh();
  return { ok: `${r.title} deleted.` };
}
