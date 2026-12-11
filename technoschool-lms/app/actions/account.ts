"use server";
import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { hasDb, one, q, tx } from "@/lib/db";
import { HOME, type Result, type Role } from "@/lib/const";
import { SCHOOL_OPEN, appUrl, checkPassword, clearTries, clientIp, hashPassword, newBoardCode, passwordLink, requireAny, requireRole, sha, startSession, tooMany } from "@/lib/auth";
import { sendMail } from "@/lib/mail";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const weak = (p: string) => (p.length < 8 ? "Use at least 8 characters for the password." : null);

export async function login(f: FormData): Promise<Result> {
  const username = s(f, "username").toLowerCase(), password = String(f.get("password") ?? ""), board = f.get("board") === "on";
  const key = `login:${username}`;
  if ((await tooMany(`ip:${await clientIp()}`, 100)) || (await tooMany(key, 10))) return { error: "Too many tries. Wait 15 minutes and try again." };
  const u = await one(`select u.id,u.role,u.pass_hash,u.active,${SCHOOL_OPEN} open from users u left join schools s on s.id=u.school_id where u.username=$1`, [username]);
  if (!(await checkPassword(password, u?.pass_hash ?? null)) || !u) return { error: "That user ID and password don't match." };
  if (!u.active || !u.open) return { error: "This account is switched off. Ask your school or TechnoSchool to switch it on." };
  if (board && u.role !== "teacher") return { error: "Only teacher accounts can be used on a classroom smartboard." };
  await clearTries(key);
  await q("update users set last_login_at=now() where id=$1", [u.id]);
  await q("insert into events(user_id,school_id,kind,in_class) select id,school_id,'login',$2 from users where id=$1", [u.id, board]);
  await startSession(u.id, { board, fromCode: board });
  return { ok: board ? "/class" : HOME[u.role as Role] };
}

export async function boardLogin(f: FormData): Promise<Result> {
  if (await tooMany(`board:${await clientIp()}`, 10)) return { error: "Too many tries. Wait 15 minutes, or sign in with your user ID." };
  const r = await one(
    `delete from board_codes c using users u left join schools s on s.id=u.school_id
     where c.user_id=u.id and c.code=$1 and c.expires_at>now() and u.active and ${SCHOOL_OPEN} returning u.id,u.school_id`, [s(f, "code")]);
  if (!r) return { error: "That code isn't valid. Codes last 5 minutes and work once, so get a new one on your phone." };
  await q("insert into events(user_id,school_id,kind,in_class) values($1,$2,'class',true)", [r.id, r.school_id]);
  await startSession(r.id, { board: true, fromCode: true });
  return { ok: "/class" };
}
export async function makeBoardCode(): Promise<Result> {
  const u = await requireRole("teacher");
  return { code: await newBoardCode(u.id) };
}

export async function setup(f: FormData): Promise<Result> {
  if (!hasDb) return { error: "Connect the database first." };
  const key = process.env.SETUP_KEY;
  if (!key) return { error: "Add SETUP_KEY to the project's environment variables first, then redeploy." };
  if (await tooMany(`setup:${await clientIp()}`, 10)) return { error: "Too many tries. Wait 15 minutes." };
  const h = (x: string) => createHash("sha256").update(x).digest();
  if (!timingSafeEqual(h(s(f, "key")), h(key))) return { error: "That setup key isn't right." };
  const password = String(f.get("password") ?? ""), bad = weak(password), username = s(f, "username").toLowerCase();
  if (bad) return { error: bad };
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return { error: "Use 3 or more letters, numbers, dots or dashes for the user ID." };
  const hash = await hashPassword(password);
  const id = await tx(async (q) => {
    await q("select pg_advisory_xact_lock(7742)");
    if ((await q("select 1 from users where role='super_admin'")).length) return null;
    return (await q("insert into users(role,username,name,email,pass_hash) values('super_admin',$1,$2,$3,$4) returning id", [username, s(f, "name"), s(f, "email"), hash]))[0].id as number;
  });
  if (!id) return { error: "Setup is already done. Go to the login page." };
  await startSession(id);
  return { ok: "/overview" };
}

export async function forgot(f: FormData): Promise<Result> {
  const done = { ok: "If that user ID has an email address, a link to choose a new password is on its way. No email? Ask your school or TechnoSchool for a new link." };
  const username = s(f, "username").toLowerCase();
  if (await tooMany(`forgot:${await clientIp()}`, 20) || await tooMany(`forgot:${username}`, 3)) return done;
  const u = await one("select id,name,email,username from users where username=$1 and active and email<>''", [username]);
  if (u) await sendMail(u.email, "Choose a new TechnoSchool password", [`Dear ${u.name},`, `Someone asked for a new password for ${u.username}. If it was you, use the button below within 2 hours. If not, you can ignore this email.`], { label: "Choose a new password", url: await passwordLink(u.id, 2) });
  return done;
}

export async function setPassword(token: string, f: FormData): Promise<Result> {
  const password = String(f.get("password") ?? ""), bad = weak(password);
  if (bad) return { error: bad };
  if (password !== f.get("again")) return { error: "The two passwords don't match." };
  const hash = await hashPassword(password);
  const r = await one("delete from tokens where token_hash=$1 and expires_at>now() returning user_id", [sha(token)]);
  if (!r) return { error: "This link has been used or has expired. Ask for a new one." };
  await q("update users set pass_hash=$2 where id=$1", [r.user_id, hash]);
  await q("delete from sessions where user_id=$1", [r.user_id]);
  const u = (await one("select username,role,active from users where id=$1", [r.user_id]))!;
  await clearTries(`login:${u.username}`);
  redirect(`/login?id=${encodeURIComponent(u.username)}&ready=1`);
}

export async function saveAccount(f: FormData): Promise<Result> {
  const u = await requireAny();
  const name = s(f, "name");
  if (!name) return { error: "Enter your name." };
  await q("update users set name=$2,email=$3,phone=$4 where id=$1", [u.id, name, s(f, "email"), s(f, "phone")]);
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}
export async function changePassword(f: FormData): Promise<Result> {
  const u = await requireAny();
  if (await tooMany(`login:${u.username}`, 10)) return { error: "Too many tries. Wait 15 minutes." };
  const { pass_hash } = (await one("select pass_hash from users where id=$1", [u.id]))!;
  if (!(await checkPassword(String(f.get("old") ?? ""), pass_hash))) return { error: "Your current password isn't right." };
  const password = String(f.get("password") ?? ""), bad = weak(password);
  if (bad) return { error: bad };
  if (password !== f.get("again")) return { error: "The two new passwords don't match." };
  await q("update users set pass_hash=$2 where id=$1", [u.id, await hashPassword(password)]);
  await q("delete from sessions where user_id=$1", [u.id]);
  await startSession(u.id);
  return { ok: "Password changed. Other devices have been signed out." };
}

export async function saveSettings(f: FormData): Promise<Result> {
  await requireRole("super_admin");
  const url = s(f, "coding_url");
  if (url && !/^https:\/\//.test(url)) return { error: "The coding platform link must start with https://" };
  await q("insert into settings values('coding_url',$1) on conflict(key) do update set value=$1", [url]);
  revalidatePath("/settings");
  return { ok: "Saved." };
}
export async function testMail(): Promise<Result> {
  const u = await requireRole("super_admin");
  if (!u.email) return { error: "Add your own email address in My account first." };
  const r = await sendMail(u.email, "TechnoSchool test email", ["Email is working. Login emails will reach schools and teachers from this address."], { label: "Open TechnoSchool", url: await appUrl() });
  revalidatePath("/settings");
  return r === "sent" ? { ok: `Test email sent to ${u.email}.` } : { error: r === "off" ? "Email isn't set up yet. Add the SMTP settings in Vercel." : "The email could not be sent. The reason is in the list below." };
}
