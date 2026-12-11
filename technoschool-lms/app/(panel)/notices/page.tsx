import { requireAny } from "@/lib/auth";
import { noticesFor } from "@/lib/access";
import { q } from "@/lib/db";
import { when } from "@/lib/util";
import { sendNotice } from "@/app/actions/people";
import { readNotices } from "@/app/actions/teach";
import { ActionForm } from "@/components/forms";
export const metadata = { title: "Notices" };
export default async function Notices() {
  const u = await requireAny();
  const list = await noticesFor(u), boss = u.role === "super_admin";
  const sent = boss || u.role === "school" ? await q("select n.title,n.created_at,s.name school from notices n left join schools s on s.id=n.school_id where n.created_by=$1 and n.book_id is null order by n.created_at desc limit 20", [u.id]) : [];
  const schools = boss ? await q("select id,name from schools where active order by name") : [];
  const link = (n: (typeof list)[number]) => (n.book_id ? (boss || u.role === "admin" ? `/content/book/${n.book_id}` : `/library/${n.book_id}`) : boss && n.title.includes("teacher place") ? "/schools" : null);
  return (
    <>
      <div className="top"><h1>Notices</h1>{list.some((n) => n.fresh) && <form action={readNotices}><button className="btn">Mark all as read</button></form>}</div>
      {list.length ? <ul className="notices">{list.map((n) => <li key={n.id} className={n.fresh ? "fresh" : ""}><b>{n.title}</b>{n.body && <p>{n.body}</p>}<small>{n.fresh ? "New. " : ""}From {n.sender}, {when(n.created_at)}</small>{link(n) && <a href={link(n)!}>{n.book_id ? "Open the book" : "Open schools"}</a>}</li>)}</ul> : <p className="empty">No notices yet.</p>}
      {(boss || u.role === "school") && <section className="box"><h2>{boss ? "Send a notice" : "Send a notice to your teachers"}</h2><ActionForm action={sendNotice} submit="Send notice" reset>
        {boss && <div className="two"><label>School<select name="school"><option value="">All schools</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Who gets it<select name="to"><option value="both">Schools and teachers</option><option value="school">School logins only</option><option value="teacher">Teachers only</option></select></label></div>}
        <label>Heading<input name="title" maxLength={150} required /></label><label>Message<textarea name="body" rows={4} maxLength={3000} /></label></ActionForm></section>}
      {sent.length > 0 && <section><h2>Sent by you</h2><ul className="plain">{sent.map((n, i) => <li key={i}>{n.title} <span className="muted">{boss ? `to ${n.school ?? "all schools"}, ` : ""}{when(n.created_at)}</span></li>)}</ul></section>}
    </>
  );
}
