import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { when } from "@/lib/util";
import { sendTeacherLogin, setTeacherActive, updateTeacher } from "@/app/actions/people";
import { ActionButton, ActionForm, TeacherBooks } from "@/components/forms";
import { schoolBooks } from "@/components/school";
export const metadata = { title: "Teacher" };
export default async function Teacher({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("school", "super_admin"), id = Number((await params).id);
  const t = Number.isInteger(id) ? await one("select t.*,s.name school from users t join schools s on s.id=t.school_id where t.id=$1 and t.role='teacher'", [id]) : null;
  if (!t || (u.role === "school" && t.school_id !== u.school_id)) notFound();
  const [books, chosen, taught, recent] = await Promise.all([
    schoolBooks(t.school_id), q("select book_id from teacher_books where user_id=$1", [id]),
    q(`select s.name series,b.label,count(*) total,count(p.user_id) done from school_books x join books b on b.id=x.book_id join series s on s.id=b.series_id join chapters c on c.book_id=b.id left join progress p on p.chapter_id=c.id and p.user_id=$1
       where x.school_id=$2 and ($3 or exists(select 1 from teacher_books tb where tb.user_id=$1 and tb.book_id=b.id)) group by s.id,b.id order by s.sort,b.sort`, [id, t.school_id, t.all_books]),
    q("select r.title,r.kind,e.at,e.in_class,b.label,s.name series from events e join resources r on r.id=e.resource_id join books b on b.id=r.book_id join series s on s.id=b.series_id where e.user_id=$1 and e.kind='open' order by e.at desc limit 15", [id]),
  ]);
  return (
    <>
      <p><a href={u.role === "school" ? "/teachers" : `/schools/${t.school_id}`}>{u.role === "school" ? "All teachers" : t.school}</a></p>
      <div className="top"><h1>{t.name}</h1>{t.active ? <ActionButton action={setTeacherActive.bind(null, id, false)} label="Switch off" confirm="They will be signed out everywhere." /> : <ActionButton action={setTeacherActive.bind(null, id, true)} label="Switch on" />}</div>
      <p className="lead">User ID <b>{t.username}</b>. Last sign-in: {when(t.last_login_at)}.</p>
      <div className="row">{t.email && <ActionButton action={sendTeacherLogin.bind(null, id, true)} label="Send login by mail" className="btn" />}<ActionButton action={sendTeacherLogin.bind(null, id, false)} label="Get a link to share" className="btn" /></div>
      <section><h2>Chapters taught</h2>{taught.length ? <table><thead><tr><th>Book</th><th>Taught</th><th>Progress</th></tr></thead><tbody>{taught.map((b) => <tr key={b.series + b.label}><td>{b.series} {b.label}</td><td>{b.done} of {b.total}</td><td><progress value={b.done} max={b.total} aria-label={`${b.series} ${b.label}`} /></td></tr>)}</tbody></table> : <p className="empty">No books with chapters yet.</p>}</section>
      <section><h2>Recently opened</h2>{recent.length ? <table><thead><tr><th>Material</th><th>Book</th><th>Where</th><th>When</th></tr></thead><tbody>{recent.map((r, i) => <tr key={i}><td>{r.title}<small>{KINDS[r.kind]}</small></td><td>{r.series} {r.label}</td><td>{r.in_class ? "In class" : "Preparing"}</td><td>{when(r.at)}</td></tr>)}</tbody></table> : <p className="empty">Nothing opened yet.</p>}</section>
      <section><h2>Details and books</h2><ActionForm action={updateTeacher.bind(null, id)} submit="Save changes"><label>Name<input name="name" required defaultValue={t.name} /></label><div className="two"><label>Email<input name="email" type="email" defaultValue={t.email} /></label><label>Phone<input name="phone" type="tel" defaultValue={t.phone} /></label></div><TeacherBooks books={books} selected={chosen.map((c) => c.book_id)} all={t.all_books} /></ActionForm></section>
    </>
  );
}
