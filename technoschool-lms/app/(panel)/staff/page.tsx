import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { ROLE_NAME, type Role } from "@/lib/const";
import { when } from "@/lib/util";
import { addStaff, sendStaffLogin, setStaffActive } from "@/app/actions/people";
import { ActionButton, ActionForm } from "@/components/forms";
export const metadata = { title: "Staff" };
export default async function Staff() {
  const u = await requireRole("super_admin"), list = await q("select * from users where role in ('admin','super_admin') order by role desc,name");
  return (
    <>
      <h1>Staff</h1><p className="lead">Content admins upload books and materials. Super admins also manage schools, teachers and staff.</p>
      <table><thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th>Login</th></tr></thead><tbody>{list.map((s) => <tr key={s.id}><td>{s.name}{!s.active && <span className="off">Off</span>}<small>{s.username}</small></td><td>{ROLE_NAME[s.role as Role]}</td><td>{when(s.last_login_at)}</td><td>{s.id === u.id ? "You" : <span className="row">{s.active && <ActionButton action={sendStaffLogin.bind(null, s.id, !!s.email)} label={s.email ? "Send mail" : "Get link"} />}<ActionButton action={setStaffActive.bind(null, s.id, !s.active)} label={s.active ? "Switch off" : "Switch on"} /></span>}</td></tr>)}</tbody></table>
      <div className="box"><h2>Add staff</h2><ActionForm action={addStaff} submit="Add person" reset><div className="two"><label>Name<input name="name" required /></label><label>User ID<input name="username" autoCapitalize="none" required /></label></div><div className="two"><label>Email<input name="email" type="email" /></label><label>Role<select name="role"><option value="admin">Content admin</option><option value="super_admin">Super admin</option></select></label></div><label className="check"><input type="checkbox" name="send" defaultChecked /> Email the login now</label></ActionForm></div>
    </>
  );
}
