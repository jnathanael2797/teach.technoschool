import type { ReactNode } from "react";
import { requireAny } from "@/lib/auth";
import { noticesFor } from "@/lib/access";
import { q } from "@/lib/db";
import { ROLE_NAME, type Role } from "@/lib/const";
import { nowIST } from "@/lib/util";
import { Reminders } from "@/components/teach";
import { NavLinks } from "@/components/nav";

const NAV: Record<Role, [string, string][]> = {
  super_admin: [["/overview", "Overview"], ["/users", "Users"], ["/schools", "Schools"], ["/content/upload", "Upload materials"], ["/content", "All books"], ["/settings", "Settings"]],
  admin: [["/content/upload", "Upload materials"], ["/content", "All books"]],
  school: [["/school", "Overview"], ["/teachers", "Teachers"], ["/library", "Books"]],
  teacher: [["/teach", "Today"], ["/library", "My books"], ["/timetable", "Timetable"]],
};
// Plain links, not client-side ones: the browser must not keep these pages where a Back press in class could show them.
export default async function Panel({ children }: { children: ReactNode }) {
  const u = await requireAny(), t = nowIST();
  const fresh = (await noticesFor(u)).filter((n) => n.fresh && n.created_by !== u.id).length;
  const slots = u.role === "teacher" ? await q("select id,starts,class_name from timetable where user_id=$1 and (day=$2 or on_date=$3)", [u.id, t.dow, t.date]) : [];
  return (
    <div className="panel">
      <aside>
        <a href="/" className="logo"><img src="/logo.png" alt="TechnoSchool home" width={190} height={32} /></a>
        <NavLinks links={[...NAV[u.role], ["/notices", fresh ? `Notices (${fresh} new)` : "Notices"], ["/account", "My account"]]} />
        <div className="who"><b>{u.name}</b><span>{u.school_name ?? ROLE_NAME[u.role]}</span><form action="/api/logout" method="post"><button className="link">Sign out</button></form></div>
      </aside>
      <main>{children}</main>
      {slots.length > 0 && <Reminders slots={slots as never} now={t.time} />}
    </div>
  );
}
