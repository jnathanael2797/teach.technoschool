import { requireRole } from "@/lib/auth";
import { one } from "@/lib/db";
import { askForPlaces } from "@/app/actions/people";
import { ActionForm } from "@/components/forms";
import { AddTeacher, schoolBooks } from "@/components/school";
export const metadata = { title: "Add a teacher" };
export default async function NewTeacher() {
  const u = await requireRole("school"), id = u.school_id!;
  const [s, books] = await Promise.all([one<{ user_limit: number; used: number }>("select user_limit,(select count(*) from users where school_id=$1 and role='teacher' and active) used from schools where id=$1", [id]), schoolBooks(id)]);
  const left = s!.user_limit - s!.used;
  return (
    <>
      <p><a href="/teachers">All teachers</a></p>
      <h1>Add a teacher</h1>
      <p className="lead">{left > 0 ? `You can add ${left} more ${left === 1 ? "teacher" : "teachers"} (${s!.used} of ${s!.user_limit} places used).` : `All ${s!.user_limit} teacher places are in use.`} Each teacher gets a user ID, and you send them the login by email, Gmail or WhatsApp.</p>
      {!books.length ? <p className="empty">Your school has no books yet. TechnoSchool will add them; then you can add teachers.</p>
        : left > 0 ? <AddTeacher schoolId={id} books={books} />
        : <div className="box"><h2>Need more places?</h2><p>Switch off a teacher who has left on the <a href="/teachers">Teachers</a> page, or ask TechnoSchool for more places.</p><ActionForm action={askForPlaces} submit="Ask for more places"><label>How many more teachers?<input name="n" type="number" min={1} max={500} defaultValue={5} required /></label></ActionForm></div>}
    </>
  );
}
