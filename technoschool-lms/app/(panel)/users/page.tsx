import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { ROLE_NAME, type Role } from "@/lib/const";
import { when } from "@/lib/util";
import { sendSchoolLogin, sendStaffLogin, sendTeacherLogin, setSchoolActive, setStaffActive, setTeacherActive } from "@/app/actions/people";
import { ActionButton } from "@/components/forms";
import { CreateTiles } from "@/components/users";
export const metadata = { title: "Users" };
const FILTERS: [string, string][] = [["", "Everyone"], ["staff", "TechnoSchool staff"], ["school", "Schools"], ["teacher", "Teachers"]];
export default async function Users({ searchParams }: { searchParams: Promise<{ role?: string; school?: string; q?: string }> }) {
  const me = await requireRole("super_admin");
  const p = await searchParams, role = FILTERS.some(([k]) => k === p.role) ? p.role! : "", school = Number(p.school) || null, find = (p.q ?? "").trim();
  const [list, counts, schools] = await Promise.all([
    q(`select u.id,u.role,u.username,u.name,u.email,u.active,u.last_login_at,(u.pass_hash is null) waiting,u.school_id,s.name school,s.active school_active
       from users u left join schools s on s.id=u.school_id
       where ($1='' or (case when $1='staff' then u.role in ('admin','super_admin') else u.role=$1 end)) and ($2::int is null or u.school_id=$2)
         and ($3='' or u.name ilike '%'||$3||'%' or u.username ilike '%'||$3||'%' or u.email ilike '%'||$3||'%')
       order by case u.role when 'super_admin' then 0 when 'admin' then 1 when 'school' then 2 else 3 end, s.name nulls first, u.name limit 500`, [role, school, find]),
    q("select case when role in ('admin','super_admin') then 'staff' else role end k, count(*) n from users group by 1"),
    q("select id,name from schools order by name")]);
  const n = (k: string) => (k ? counts.find((c) => c.k === k)?.n ?? 0 : counts.reduce((a, c) => a + c.n, 0));
  const link = (r: string) => `/users?${new URLSearchParams({ ...(r && { role: r }), ...(school && { school: String(school) }), ...(find && { q: find }) })}`;
  return (
    <>
      <h1>Users</h1>
      <section><h2>Create a user</h2><CreateTiles /></section>
      <section>
        <h2>Everyone with a login</h2>
        <nav className="filters" aria-label="Show">{FILTERS.map(([k, l]) => <a key={k} href={link(k)} aria-current={role === k ? "true" : undefined}>{l} <b>{n(k)}</b></a>)}</nav>
        <form className="search">{role && <input type="hidden" name="role" value={role} />}
          <select name="school" defaultValue={school ?? ""} aria-label="School"><option value="">All schools</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input name="q" defaultValue={find} placeholder="Name, user ID or email" aria-label="Find a person" /><button className="btn">Find</button></form>
        {list.length ? (
          <table><thead><tr><th>Name</th><th>Type</th><th>School</th><th>Status</th><th>Last sign-in</th><th>Login and access</th></tr></thead>
            <tbody>{list.map((u) => {
              const staff = u.role === "admin" || u.role === "super_admin";
              const status = !u.active ? "Off" : u.school_active === false ? "School is off" : u.waiting ? "Waiting for password" : "Active";
              const send = u.role === "teacher" ? sendTeacherLogin.bind(null, u.id, !!u.email) : u.role === "school" ? sendSchoolLogin.bind(null, u.school_id, !!u.email) : sendStaffLogin.bind(null, u.id, !!u.email);
              const toggle = u.role === "teacher" ? setTeacherActive.bind(null, u.id, !u.active) : u.role === "school" ? setSchoolActive.bind(null, u.school_id, !u.school_active) : setStaffActive.bind(null, u.id, !u.active);
              const on = u.role === "school" ? u.school_active : u.active;
              return (
                <tr key={u.id}>
                  <td>{u.role === "teacher" ? <a href={`/teachers/${u.id}`}>{u.name}</a> : u.role === "school" ? <a href={`/schools/${u.school_id}`}>{u.name}</a> : u.name}<small>{u.username}{u.email && ` · ${u.email}`}</small></td>
                  <td>{staff ? (u.role === "super_admin" ? "Super admin" : "TechnoSchool admin") : ROLE_NAME[u.role as Role]}</td>
                  <td>{u.school ?? "TechnoSchool"}</td>
                  <td><span className={`status ${status === "Active" ? "ok" : status.startsWith("Waiting") ? "wait" : "off"}`}>{status}</span></td>
                  <td>{when(u.last_login_at)}</td>
                  <td>{u.id === me.id ? "You" : <span className="row">{on && <ActionButton action={send} label={u.email ? "Send login mail" : "Get login link"} />}<ActionButton action={toggle} label={on ? (u.role === "school" ? "Switch school off" : "Switch off") : "Switch on"} confirm={on ? (u.role === "school" ? "Nobody at this school will be able to sign in." : "They will be signed out everywhere.") : undefined} /></span>}</td>
                </tr>
              );
            })}</tbody></table>
        ) : <p className="empty">Nobody matches. Clear the search or choose Everyone.</p>}
      </section>
    </>
  );
}
