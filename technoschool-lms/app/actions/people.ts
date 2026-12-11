"use server";
import { revalidatePath } from "next/cache";
import { one, q, tx, type Query } from "@/lib/db";
import type { Result, Share } from "@/lib/const";
import { requireRole, type User } from "@/lib/auth";
import { invite } from "@/lib/mail";
import { slug } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const okEmail = (e: string) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const ids = (f: FormData, k: string) => f.getAll(k).map(Number).filter(Number.isInteger);
const refresh = () => revalidatePath("/", "layout");
const mailNote = (sh: Share[]) => {
  const sent = sh.filter((x) => x.mail === "sent").length, bad = sh.filter((x) => x.mail === "failed" || x.mail === "off").length;
  return bad ? " The email could not be sent, so share the link below yourself." : sent ? ` Login email sent${sent > 1 ? ` to ${sent} people` : ""}.` : " Share the login link below.";
};

async function freeUsername(q: Query, base: string) {
  for (let i = 1; ; i++) {
    const name = i === 1 ? base : `${base}${i}`;
    if (!(await q("select 1 from users where username=$1", [name])).length) return name;
  }
}
/** The school a person may manage: any for the super admin, only their own for a school. */
async function manage(schoolId: number): Promise<User> {
  const u = await requireRole("super_admin", "school");
  if (u.role === "school" && u.school_id !== schoolId) throw new Error("Not allowed");
  return u;
}
async function managedTeacher(id: number) {
  const t = await one("select t.*,s.name school_name from users t join schools s on s.id=t.school_id where t.id=$1 and t.role='teacher'", [id]);
  if (!t) throw new Error("Not found");
  await manage(t.school_id);
  return t;
}

export async function createSchool(f: FormData): Promise<Result> {
  await requireRole("super_admin");
  const name = s(f, "name"), code = slug(s(f, "code") || name).slice(0, 20), email = s(f, "email"), limit = Number(f.get("user_limit"));
  if (!name || !code) return { error: "Enter the school's name." };
  if (!okEmail(email)) return { error: "Check the email address." };
  if (!Number.isInteger(limit) || limit < 0 || limit > 1000) return { error: "Enter a teacher limit between 0 and 1000." };
  const u = await tx(async (q) => {
    await q("select pg_advisory_xact_lock(7743)");
    if ((await q("select 1 from schools where code=$1", [code])).length) return null;
    const [sc] = await q("insert into schools(name,code,city,contact_name,email,phone,user_limit,valid_until) values($1,$2,$3,$4,$5,$6,$7,$8) returning id",
      [name, code, s(f, "city"), s(f, "contact_name"), email, s(f, "phone"), limit, s(f, "valid_until") || null]);
    for (const b of ids(f, "book")) await q("insert into school_books values($1,$2) on conflict do nothing", [sc.id, b]);
    const [u] = await q("insert into users(role,username,name,email,phone,school_id) values('school',$1,$2,$3,$4,$5) returning id,role,username,name,email",
      [await freeUsername(q, code), s(f, "contact_name") || name, email, s(f, "phone"), sc.id]);
    return u;
  });
  if (!u) return { error: `The short name "${code}" is already used. Choose another.` };
  const shares = [await invite(u as never, f.get("send") === "on")];
  refresh();
  return { ok: `${name} created.${mailNote(shares)}`, shares };
}

export async function updateSchool(id: number, f: FormData): Promise<Result> {
  await requireRole("super_admin");
  const name = s(f, "name"), email = s(f, "email"), limit = Number(f.get("user_limit"));
  if (!name) return { error: "Enter the school's name." };
  if (!okEmail(email)) return { error: "Check the email address." };
  if (!Number.isInteger(limit) || limit < 0 || limit > 1000) return { error: "Enter a teacher limit between 0 and 1000." };
  await q("update schools set name=$2,city=$3,contact_name=$4,email=$5,phone=$6,user_limit=$7,valid_until=$8 where id=$1",
    [id, name, s(f, "city"), s(f, "contact_name"), email, s(f, "phone"), limit, s(f, "valid_until") || null]);
  await q("update users set email=$2,phone=$3,name=$4 where school_id=$1 and role='school'", [id, email, s(f, "phone"), s(f, "contact_name") || name]);
  refresh();
  return { ok: "School details saved." };
}
export async function setSchoolActive(id: number, active: boolean): Promise<Result> {
  await requireRole("super_admin");
  await q("update schools set active=$2 where id=$1", [id, active]);
  refresh();
  return { ok: active ? "School switched on." : "School switched off. Nobody there can sign in." };
}
export async function saveSchoolBooks(id: number, f: FormData): Promise<Result> {
  await requireRole("super_admin");
  const list = ids(f, "book");
  await tx(async (q) => {
    await q("delete from school_books where school_id=$1 and not (book_id=any($2::int[]))", [id, list]);
    await q("insert into school_books select $1,unnest($2::int[]) on conflict do nothing", [id, list]);
    await q("delete from teacher_books tb using users u where u.id=tb.user_id and u.school_id=$1 and not (tb.book_id=any($2::int[]))", [id, list]);
  });
  refresh();
  return { ok: `${list.length} ${list.length === 1 ? "book" : "books"} allotted.` };
}
export async function sendSchoolLogin(id: number, send: boolean): Promise<Result> {
  await requireRole("super_admin");
  const u = await one("select u.*,s.name school_name from users u join schools s on s.id=u.school_id where s.id=$1 and u.role='school' order by u.id limit 1", [id]);
  if (!u) return { error: "This school has no login." };
  const shares = [await invite(u as never, send)];
  refresh();
  return { ok: `New login link ready.${mailNote(shares)}`, shares };
}

/** One teacher from the form, or several from a pasted list: name, email, phone on each line. */
export async function addTeachers(schoolId: number, f: FormData): Promise<Result> {
  await manage(schoolId);
  const list = f.has("list")
    ? s(f, "list").split("\n").map((l) => l.split(/[,\t]/).map((x) => x.trim())).filter((l) => l[0]).map(([name, email = "", phone = ""]) => ({ name, email, phone }))
    : [{ name: s(f, "name"), email: s(f, "email"), phone: s(f, "phone") }];
  if (!list.length || !list[0].name) return { error: "Enter the teacher's name." };
  const bad = list.find((t) => !okEmail(t.email));
  if (bad) return { error: `Check the email address for ${bad.name}.` };
  const books = ids(f, "book"), all = f.get("all_books") !== "some";
  if (!all && !books.length) return { error: "Choose at least one book, or give all the school's books." };
  const made = await tx(async (q) => {
    const [sc] = await q("select id,name,code,user_limit from schools where id=$1 for update", [schoolId]);
    const [{ n }] = await q("select count(*) n from users where school_id=$1 and role='teacher' and active", [schoolId]);
    if (n + list.length > sc.user_limit) return { error: `This school can have ${sc.user_limit} teachers and already has ${n}. ${sc.user_limit - n > 0 ? `You can add ${sc.user_limit - n} more.` : "Ask TechnoSchool to raise the limit."}` };
    const out = [];
    for (const t of list) {
      const [u] = await q("insert into users(role,username,name,email,phone,school_id,all_books) values('teacher',$1,$2,$3,$4,$5,$6) returning id,role,username,name,email",
        [await freeUsername(q, `${sc.code}.${slug(t.name.replace(/^(mrs?|ms|miss|dr)\.?\s+/i, "").split(/\s+/)[0]) || "teacher"}`), t.name, t.email, t.phone, schoolId, all]);
      if (!all) await q("insert into teacher_books select $1,book_id from school_books where school_id=$2 and book_id=any($3::int[])", [u.id, schoolId, books]);
      out.push({ ...u, school_name: sc.name });
    }
    return { out };
  });
  if (!made.out) return { error: made.error };
  const shares: Share[] = [];
  for (const u of made.out) shares.push(await invite(u as never, f.get("send") === "on"));
  refresh();
  return { ok: `${shares.length === 1 ? shares[0].name : `${shares.length} teachers`} added.${mailNote(shares)}`, shares };
}
export async function updateTeacher(id: number, f: FormData): Promise<Result> {
  const t = await managedTeacher(id);
  const name = s(f, "name"), email = s(f, "email"), all = f.get("all_books") !== "some", books = ids(f, "book");
  if (!name) return { error: "Enter the teacher's name." };
  if (!okEmail(email)) return { error: "Check the email address." };
  if (!all && !books.length) return { error: "Choose at least one book, or give all the school's books." };
  await tx(async (q) => {
    await q("update users set name=$2,email=$3,phone=$4,all_books=$5 where id=$1", [id, name, email, s(f, "phone"), all]);
    await q("delete from teacher_books where user_id=$1", [id]);
    if (!all) await q("insert into teacher_books select $1,book_id from school_books where school_id=$2 and book_id=any($3::int[])", [id, t.school_id, books]);
  });
  refresh();
  return { ok: "Saved." };
}
export async function setTeacherActive(id: number, active: boolean): Promise<Result> {
  const t = await managedTeacher(id);
  const error = await tx(async (q) => {
    const [sc] = await q("select user_limit from schools where id=$1 for update", [t.school_id]);
    const [{ n }] = await q("select count(*) n from users where school_id=$1 and role='teacher' and active and id<>$2", [t.school_id, id]);
    if (active && n >= sc.user_limit) return `All ${sc.user_limit} teacher places are in use.`;
    await q("update users set active=$2 where id=$1", [id, active]);
    if (!active) await q("delete from sessions where user_id=$1", [id]);
  });
  refresh();
  return error ? { error } : { ok: active ? `${t.name} can sign in again.` : `${t.name} is switched off and the place is free.` };
}
export async function sendTeacherLogin(id: number, send: boolean): Promise<Result> {
  const shares = [await invite((await managedTeacher(id)) as never, send)];
  refresh();
  return { ok: `New login link ready.${mailNote(shares)}`, shares };
}

export async function addStaff(f: FormData): Promise<Result> {
  await requireRole("super_admin");
  const name = s(f, "name"), email = s(f, "email"), role = f.get("role") === "super_admin" ? "super_admin" : "admin";
  const username = s(f, "username").toLowerCase();
  if (!name) return { error: "Enter a name." };
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return { error: "Use 3 or more letters, numbers, dots or dashes for the user ID." };
  if (!okEmail(email)) return { error: "Check the email address." };
  const u = await one("insert into users(role,username,name,email) values($1,$2,$3,$4) on conflict do nothing returning *", [role, username, name, email]);
  if (!u) return { error: "That user ID is already used." };
  const shares = [await invite(u as never, f.get("send") === "on")];
  refresh();
  return { ok: `${name} added.${mailNote(shares)}`, shares };
}
export async function setStaffActive(id: number, active: boolean): Promise<Result> {
  const me = await requireRole("super_admin");
  if (id === me.id) return { error: "You can't switch off your own account." };
  await q("update users set active=$2 where id=$1 and role in ('admin','super_admin')", [id, active]);
  if (!active) await q("delete from sessions where user_id=$1", [id]);
  refresh();
  return { ok: active ? "Account switched on." : "Account switched off." };
}
export async function sendStaffLogin(id: number, send: boolean): Promise<Result> {
  await requireRole("super_admin");
  const u = await one("select * from users where id=$1 and role in ('admin','super_admin')", [id]);
  if (!u) return { error: "Account not found." };
  const shares = [await invite(u as never, send)];
  return { ok: `New login link ready.${mailNote(shares)}`, shares };
}

export async function sendNotice(f: FormData): Promise<Result> {
  const u = await requireRole("super_admin", "school");
  const title = s(f, "title"), body = s(f, "body");
  if (!title) return { error: "Write a heading for the notice." };
  if (title.length > 150 || body.length > 3000) return { error: "That notice is too long." };
  let roles = ["teacher"], school = u.school_id;
  if (u.role === "super_admin") {
    school = Number(f.get("school")) || null;
    const to = f.get("to");
    roles = to === "teacher" ? ["teacher"] : to === "school" ? ["school"] : ["school", "teacher"];
  }
  await q("insert into notices(title,body,roles,school_id,created_by,sender) values($1,$2,$3,$4,$5,$6)", [title, body, roles, school, u.id, u.role === "school" ? u.school_name : "TechnoSchool"]);
  refresh();
  return { ok: "Notice sent." };
}
export async function askForPlaces(f: FormData): Promise<Result> {
  const u = await requireRole("school");
  const n = Number(f.get("n"));
  if (!Number.isInteger(n) || n < 1 || n > 500) return { error: "Enter how many more teachers you need." };
  if ((await q("select 1 from notices where created_by=$1 and 'super_admin'=any(roles) and created_at>now()-interval '1 day'", [u.id])).length) return { error: "You already asked today. TechnoSchool will get back to you." };
  await q("insert into notices(title,body,roles,created_by,sender) values($1,$2,'{super_admin}',$3,$4)", [`${u.school_name} needs ${n} more teacher ${n === 1 ? "place" : "places"}`, "Open the school and change its teacher limit.", u.id, u.school_name]);
  return { ok: "Request sent to TechnoSchool." };
}
