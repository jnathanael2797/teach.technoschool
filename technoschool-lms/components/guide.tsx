import { one, q } from "@/lib/db";
import type { User } from "@/lib/auth";
import { mailReady } from "@/lib/mail";
import { setGuide } from "@/app/actions/guide";

type Step = [done: boolean, label: string, href: string, note?: string];
async function steps(u: User): Promise<Step[]> {
  const n = async (sql: string, p: unknown[] = []) => Number((await one<{ n: number }>(sql, p))?.n ?? 0);
  if (u.role === "super_admin") return [
    [!!(await n("select count(*) n from schools")), "Create your first school and choose its books", "/users/new?type=school"],
    [!!(await n("select count(*) n from resources where school_id is null")), "Upload materials to a book", "/content/upload"],
    [!!(await n("select count(*) n from users where role='teacher'")), "Add a teacher, or let the school add its own", "/users/new?type=teacher"],
    [mailReady, "Turn on automatic email for login invites", "/settings", "Until then, use the Gmail button that appears after you create someone."],
  ];
  if (u.role === "admin") return [
    [!!(await n("select count(*) n from resources where school_id is null")), "Upload your first file", "/content/upload"],
    [!!(await n("select count(*) n from resources where school_id is null and source<>'file'")), "Add a YouTube link or a practice test", "/content/upload"],
  ];
  if (u.role === "school") return [
    [!!(await n("select count(*) n from users where school_id=$1 and role='teacher'", [u.school_id])), "Add your teachers", "/teachers"],
    [!!(await n("select count(*) n from users where school_id=$1 and role='teacher' and last_login_at is not null", [u.school_id])), "Check that a teacher has signed in", "/teachers", "The table shows each teacher's last sign-in. Use Send mail if someone hasn't started."],
    [!!(await n("select count(*) n from notices where created_by=$1", [u.id])), "Send your teachers a welcome notice", "/notices"],
  ];
  return [
    [!!(await n("select count(*) n from timetable where user_id=$1", [u.id])), "Add your classes to the timetable", "/timetable"],
    [!!(await n("select count(*) n from events where user_id=$1 and kind='open'", [u.id])), "Open a book and look at a material", "/library"],
    [!!(await n("select count(*) n from events where user_id=$1 and kind='class'", [u.id])), "Try class mode on the smartboard", "/teach", "Press Start class, or get a class code and type it on the smartboard."],
    [!!(await n("select count(*) n from progress where user_id=$1", [u.id])), "Tick a chapter as taught", "/library"],
  ];
}

export async function Guide({ u }: { u: User }) {
  const hidden = (await q("select guide_hidden from users where id=$1", [u.id]))[0]?.guide_hidden;
  const list = await steps(u), done = list.filter((s) => s[0]).length;
  if (hidden || done === list.length) return null;
  return (
    <section className="guide" aria-labelledby="guide">
      <div className="top"><h2 id="guide">Getting started: {done} of {list.length} done</h2><form action={setGuide.bind(null, true)}><button className="link">Hide this list</button></form></div>
      <ol>{list.map(([ok, label, href, note]) => (
        <li key={label} className={ok ? "ok" : ""}>
          <span className="tickmark" aria-hidden="true">{ok ? "✓" : ""}</span>
          <span>{ok ? <s>{label}</s> : <a href={href}>{label}</a>}{!ok && note && <small>{note}</small>}<span className="sr">{ok ? " (done)" : ""}</span></span>
        </li>
      ))}</ol>
      <p className="muted">Need more help? <a href="/help">Read the step-by-step guide</a>.</p>
    </section>
  );
}
