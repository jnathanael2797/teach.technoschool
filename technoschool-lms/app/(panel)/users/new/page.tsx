import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { addStaff } from "@/app/actions/people";
import { ActionForm } from "@/components/forms";
import { AddTeacher, schoolBooks } from "@/components/school";
import { SchoolCreateForm } from "@/components/school-create";
import { CreateTiles } from "@/components/users";
export const metadata = { title: "Create a user" };
export default async function NewUser({ searchParams }: { searchParams: Promise<{ type?: string; school?: string }> }) {
  await requireRole("super_admin");
  const p = await searchParams, type = p.type ?? "";
  return (
    <>
      <p><a href="/users">All users</a></p><h1>Create a user</h1>
      <CreateTiles current={type} />
      {type === "staff" && <section className="box"><h2>New TechnoSchool admin</h2>
        <ActionForm action={addStaff} submit="Create admin" reset>
          <div className="two"><label>Name<input name="name" required /></label><label>User ID<input name="username" autoCapitalize="none" placeholder="priya.content" required /></label></div>
          <label>Email<input name="email" type="email" /><small>The login link is sent here</small></label>
          <fieldset><legend>What can they do?</legend>
            <label className="check"><input type="radio" name="role" value="admin" defaultChecked /> Content admin: upload and manage books and materials</label>
            <label className="check"><input type="radio" name="role" value="super_admin" /> Super admin: everything, including schools, teachers and users</label></fieldset>
          <label className="check"><input type="checkbox" name="send" defaultChecked /> Email the login now</label>
        </ActionForm></section>}
      {type === "school" && <section className="box"><h2>New school</h2><SchoolCreateForm /></section>}
      {type === "teacher" && <TeacherStep school={Number(p.school) || null} />}
    </>
  );
}
async function TeacherStep({ school }: { school: number | null }) {
  const schools = await q("select s.id,s.name,s.user_limit,(select count(*) from users where school_id=s.id and role='teacher' and active) used from schools s where s.active order by s.name");
  if (!schools.length) return <p className="empty">Create a school first. Teachers always belong to a school. <a href="/users/new?type=school">Create a school</a></p>;
  const s = school ? schools.find((x) => x.id === school) : null;
  return (
    <section className="box"><h2>New teacher</h2>
      <form className="search"><input type="hidden" name="type" value="teacher" />
        <select name="school" defaultValue={s?.id ?? ""} aria-label="School" required><option value="" disabled>Choose the school</option>{schools.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.used} of {x.user_limit} teachers)</option>)}</select>
        <button className="btn primary">{s ? "Change school" : "Continue"}</button></form>
      {s && (s.used >= s.user_limit
        ? <p className="empty">{s.name} has used all {s.user_limit} teacher places. <a href={`/schools/${s.id}`}>Raise the limit</a> to add more.</p>
        : (await one("select 1 from school_books where school_id=$1 limit 1", [s.id]))
          ? <><p className="lead">{s.name}: {s.user_limit - s.used} of {s.user_limit} places free.</p><AddTeacher schoolId={s.id} books={await schoolBooks(s.id)} /></>
          : <p className="empty">{s.name} has no books yet. <a href={`/schools/${s.id}`}>Allot its books</a> first, then add teachers.</p>)}
    </section>
  );
}
