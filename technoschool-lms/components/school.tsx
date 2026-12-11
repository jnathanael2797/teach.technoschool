import type { Row } from "@/lib/db";
import { q } from "@/lib/db";
import { when } from "@/lib/util";
import { ActionButton, ActionForm, TeacherBooks, type PickBook } from "./forms";
import { addTeachers, sendTeacherLogin } from "@/app/actions/people";

export const allBooks = () => q<PickBook>("select b.id,b.label,b.grade,s.name series,s.program from books b join series s on s.id=b.series_id order by s.program,s.sort,b.sort");
export const schoolBooks = (id: number) => q<PickBook>("select b.id,b.label,b.grade,s.name series,s.program from school_books x join books b on b.id=x.book_id join series s on s.id=b.series_id where x.school_id=$1 order by s.program,s.sort,b.sort", [id]);
export const teacherStats = (schoolId: number) => q(`select u.id,u.name,u.username,u.email,u.active,u.last_login_at,(u.pass_hash is null) waiting,
    (select count(*) from events e where e.user_id=u.id and e.kind='open' and e.at>now()-interval '30 days') opens,
    (select count(*) from events e where e.user_id=u.id and e.kind='class' and e.at>now()-interval '30 days') classes,
    (select count(*) from progress p where p.user_id=u.id) chapters
  from users u where u.school_id=$1 and u.role='teacher' order by u.active desc,u.name`, [schoolId]);

export function SchoolFields({ s }: { s?: Row }) {
  return (
    <>
      <label>School name<input name="name" required defaultValue={s?.name} /></label>
      <div className="two">{!s && <label>Short name for user IDs<input name="code" placeholder="Made from the name if empty" autoCapitalize="none" /><small>Example: stmarys gives stmarys.anita</small></label>}<label>City<input name="city" defaultValue={s?.city} /></label></div>
      <div className="two"><label>Contact person<input name="contact_name" defaultValue={s?.contact_name} /></label><label>Phone<input name="phone" type="tel" defaultValue={s?.phone} /></label></div>
      <label>Email<input name="email" type="email" defaultValue={s?.email} /></label>
      <div className="two"><label>Teacher limit<input name="user_limit" type="number" min={0} max={1000} defaultValue={s?.user_limit ?? 10} required /></label><label>Access until<input name="valid_until" type="date" defaultValue={s?.valid_until ?? ""} /><small>Leave empty for no end date</small></label></div>
    </>
  );
}
export function AddTeacher({ schoolId, books, openBoth }: { schoolId: number; books: PickBook[]; openBoth?: boolean }) {
  const send = <label className="check"><input type="checkbox" name="send" defaultChecked /> Email the login now</label>;
  return (
    <div className="cols">
      <details className="box" open><summary>Add a teacher</summary>
        <ActionForm action={addTeachers.bind(null, schoolId)} submit="Add teacher" reset>
          <label>Name<input name="name" required /></label>
          <div className="two"><label>Email<input name="email" type="email" /></label><label>Phone<input name="phone" type="tel" /></label></div>
          <TeacherBooks books={books} selected={[]} all />{send}
        </ActionForm></details>
      <details className="box" open={openBoth}><summary>Add several teachers at once</summary>
        <ActionForm action={addTeachers.bind(null, schoolId)} submit="Add all" reset>
          <label>One teacher on each line: name, email, phone<textarea name="list" rows={6} required placeholder={"Anita Rao, anita@example.com, 9800000000\nRavi Kumar, ravi@example.com"} /></label>
          <p className="muted">They get all the school&apos;s books. You can change that for each teacher later.</p>{send}
        </ActionForm></details>
    </div>
  );
}
export function TeacherTable({ list }: { list: Row[] }) {
  if (!list.length) return <p className="empty">No teachers yet. Add the first one below.</p>;
  return (
    <table><thead><tr><th>Teacher</th><th>Materials opened</th><th>Classes started</th><th>Chapters taught</th><th>Last sign-in</th><th>Login</th></tr></thead>
      <tbody>{list.map((t) => <tr key={t.id}><td><a href={`/teachers/${t.id}`}>{t.name}</a>{!t.active && <span className="off">Off</span>}<small>{t.username}</small></td><td>{t.opens}</td><td>{t.classes}</td><td>{t.chapters}</td><td>{t.waiting ? "Password not chosen yet" : when(t.last_login_at)}</td>
        <td>{t.active && (t.email ? <ActionButton action={sendTeacherLogin.bind(null, t.id, true)} label="Send mail" /> : <ActionButton action={sendTeacherLogin.bind(null, t.id, false)} label="Get link" />)}</td></tr>)}</tbody></table>
  );
}
