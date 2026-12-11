import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { one, q, hasDb } from "./db";
import type { Role } from "./const";

const COOKIE = "ts_session";
const scryptAsync = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export type User = {
  id: number; role: Role; username: string; name: string; email: string; phone: string; school_id: number | null; all_books: boolean;
  notices_read_at: Date; created_at: Date; school_name: string | null; board: boolean; from_code: boolean;
};

export async function hashPassword(p: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scryptAsync(p, salt, 64)).toString("hex")}`;
}
export async function checkPassword(p: string, stored: string | null) {
  // Always do the work, so a wrong user ID takes as long as a wrong password.
  const [salt, hash] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  return timingSafeEqual(await scryptAsync(p, salt, 64), Buffer.from(hash, "hex")) && stored !== null;
}

export const SCHOOL_OPEN = "(u.school_id is null or (s.active and (s.valid_until is null or s.valid_until >= (now() at time zone 'Asia/Kolkata')::date)))";

export const getSession = cache(async (): Promise<User | null> => {
  if (!hasDb) redirect("/setup");
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (await one<User>(
    `select u.id,u.role,u.username,u.name,u.email,u.phone,u.school_id,u.all_books,u.notices_read_at,u.created_at,s.name school_name,x.board,x.from_code
     from sessions x join users u on u.id=x.user_id left join schools s on s.id=u.school_id
     where x.token_hash=$1 and x.expires_at>now() and u.active and ${SCHOOL_OPEN}`, [sha(token)])) ?? null;
});

/** For every normal page and action. A classroom session never gets past this. */
export async function requireRole(...roles: Role[]): Promise<User> {
  const u = await getSession();
  if (!u) redirect("/login");
  if (u.board) redirect("/class");
  if (!roles.includes(u.role)) redirect("/");
  return u;
}
export const requireAny = () => requireRole("super_admin", "admin", "school", "teacher");
/** For class mode only. */
export async function requireClass(): Promise<User> {
  const u = await getSession();
  if (!u) redirect("/board");
  if (!u.board) redirect("/");
  return u;
}

export async function startSession(userId: number, opts: { board?: boolean; fromCode?: boolean } = {}) {
  const token = randomBytes(32).toString("base64url");
  const hours = opts.board ? 8 : 24 * 14;
  await q("delete from sessions where expires_at<now()");
  await q("insert into sessions values($1,$2,$3,$4,now()+make_interval(hours=>$5))", [sha(token), userId, !!opts.board, !!opts.fromCode, hours]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.LOCAL_UPLOADS !== "1", path: "/", maxAge: hours * 3600 });
}
export async function setBoard(on: boolean) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await q("update sessions set board=$2 where token_hash=$1", [sha(token), on]);
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q("delete from sessions where token_hash=$1", [sha(token)]);
  jar.delete(COOKIE);
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
/** Counts this try and says whether there were too many in the last 15 minutes. */
export async function tooMany(key: string, max: number) {
  await q("delete from attempts where at<now()-interval '1 day'");
  await q("insert into attempts(key) values($1)", [key]);
  return (await one<{ n: number }>("select count(*) n from attempts where key=$1 and at>now()-interval '15 minutes'", [key]))!.n > max;
}
export const clearTries = (key: string) => q("delete from attempts where key=$1", [key]);

export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
/** A one-time link to choose a password. A new link cancels the older ones. */
export async function passwordLink(userId: number, hours = 24 * 7) {
  const token = randomBytes(24).toString("base64url");
  await q("delete from tokens where user_id=$1 or expires_at<now()", [userId]);
  await q("insert into tokens values($1,$2,now()+make_interval(hours=>$3))", [sha(token), userId, hours]);
  return `${await appUrl()}/set-password/${token}`;
}
export async function newBoardCode(userId: number) {
  await q("delete from board_codes where user_id=$1 or expires_at<now()", [userId]);
  for (let i = 0; i < 5; i++) {
    const code = String(randomInt(100000, 1000000));
    const r = await q("insert into board_codes values($1,$2,now()+interval '5 minutes') on conflict do nothing returning code", [code, userId]);
    if (r.length) return code;
  }
  throw new Error("Could not make a code");
}
