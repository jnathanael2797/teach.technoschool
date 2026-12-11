import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { one } from "@/lib/db";
import { when } from "@/lib/util";
import { saveSchoolBooks, sendSchoolLogin, setSchoolActive, updateSchool } from "@/app/actions/people";
import { ActionButton, ActionForm, BookPicker } from "@/components/forms";
import { AddTeacher, SchoolFields, TeacherTable, allBooks, schoolBooks, teacherStats } from "@/components/school";
export const metadata = { title: "School" };
export default async function School({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("super_admin");
  const id = Number((await params).id);
  const s = Number.isInteger(id) ? await one("select s.*,u.username,u.last_login_at from schools s left join users u on u.school_id=s.id and u.role='school' where s.id=$1", [id]) : null;
  if (!s) notFound();
  const [books, mine, teachers] = await Promise.all([allBooks(), schoolBooks(id), teacherStats(id)]);
  return (
    <>
      <p><a href="/schools">All schools</a></p>
      <div className="top"><h1>{s.name}</h1>{s.active ? <ActionButton action={setSchoolActive.bind(null, id, false)} label="Switch off" confirm="Nobody at this school will be able to sign in." /> : <ActionButton action={setSchoolActive.bind(null, id, true)} label="Switch on" />}</div>
      <section><h2>School login</h2><p>User ID <b>{s.username}</b>. Last sign-in: {when(s.last_login_at)}.</p><div className="row">{s.email && <ActionButton action={sendSchoolLogin.bind(null, id, true)} label="Send login by mail" className="btn" />}<ActionButton action={sendSchoolLogin.bind(null, id, false)} label="Get a link to share" className="btn" /></div></section>
      <section><h2>Teachers ({teachers.filter((t) => t.active).length} of {s.user_limit})</h2><TeacherTable list={teachers} /><AddTeacher key={mine.length} schoolId={id} books={mine} /></section>
      <section><h2>Books</h2><ActionForm action={saveSchoolBooks.bind(null, id)} submit="Save books"><BookPicker books={books} selected={mine.map((b) => b.id)} /></ActionForm></section>
      <section><h2>Details and teacher limit</h2><ActionForm action={updateSchool.bind(null, id)} submit="Save details"><SchoolFields s={s} /></ActionForm></section>
    </>
  );
}
