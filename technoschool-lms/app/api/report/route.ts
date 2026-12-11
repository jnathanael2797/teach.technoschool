import { requireRole } from "@/lib/auth";
import { KINDS } from "@/lib/const";
import { materialRows, readFilters, schoolRows, teacherRows, unused, gaps } from "@/lib/reports";
const cell = (v: unknown) => { const s = v instanceof Date ? v.toISOString().slice(0, 16).replace("T", " ") : v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export async function GET(req: Request) {
  const u = await requireRole("super_admin", "admin");
  const p = Object.fromEntries(new URL(req.url).searchParams), f = readFilters(p);
  const staffOnly = ["schools", "teachers"].includes(p.kind) && u.role !== "super_admin";
  let head: string[] = [], rows: unknown[][] = [];
  if (p.kind === "schools" && !staffOnly) { head = ["School", "City", "Teachers", "Teacher limit", "Active teachers", "Materials opened", "Classes started", "Last activity"]; rows = (await schoolRows(f)).map((r) => [r.name, r.city, r.teachers, r.user_limit, r.active, r.opens, r.classes, r.last]); }
  else if (p.kind === "teachers" && !staffOnly) { head = ["Teacher", "User ID", "School", "Materials opened", "Classes started", "Chapters taught", "Last sign-in"]; rows = (await teacherRows(f)).map((r) => [r.name, r.username, r.school, r.opens, r.classes, r.chapters, r.last_login_at]); }
  else if (p.kind === "materials") { head = ["Material", "Type", "Series", "Book", "Times opened", "Teachers"]; rows = (await materialRows(f)).map((r) => [r.title, KINDS[r.kind], r.series, r.label, r.opens, r.teachers]); }
  else if (p.kind === "unused") { head = ["Material", "Type", "Series", "Book", "Added"]; rows = (await unused(f)).map((r) => [r.title, KINDS[r.kind], r.series, r.label, r.created_at]); }
  else if (p.kind === "content") { head = ["Program", "Series", "Books", "Books with materials", "Books with e-book", "Chapters", "Chapters with materials"]; rows = (await gaps(f)).map((r) => [r.program, r.name, r.books, r.books_ready, r.ebooks, r.chapters, r.chapters_ready]); }
  else return new Response("Unknown report", { status: 400 });
  const csv = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="technoschool-${p.kind}-${f.days}-days.csv"`, "Cache-Control": "no-store" } });
}
