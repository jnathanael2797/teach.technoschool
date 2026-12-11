import { requireRole } from "@/lib/auth";
import { one } from "@/lib/db";
import { askForPlaces } from "@/app/actions/people";
import { ActionForm } from "@/components/forms";
import { AddTeacher, TeacherTable, schoolBooks, teacherStats } from "@/components/school";
export const metadata = { title: "Teachers" };
export default async function Teachers() {
  const u = await requireRole("school"), id = u.school_id!;
  const [list, books, s] = await Promise.all([teacherStats(id), schoolBooks(id), one("select user_limit from schools where id=$1", [id])]);
  const used = list.filter((t) => t.active).length;
  return (
    <>
      <div className="top"><h1>Teachers</h1>{used < s!.user_limit && <a className="btn primary big" href="/teachers/new">Add a teacher</a>}</div><p className="lead">{used} of {s!.user_limit} teacher places used.</p>
      <TeacherTable list={list} />
      {used >= s!.user_limit && <p className="empty">All your teacher places are in use. Switch off a teacher who has left, or ask for more places below.</p>}
      <AddTeacher schoolId={id} books={books} />
      <details className="box"><summary>Ask for more teacher places</summary><ActionForm action={askForPlaces} submit="Send request"><label>How many more teachers?<input name="n" type="number" min={1} max={500} defaultValue={5} required /></label></ActionForm></details>
    </>
  );
}
