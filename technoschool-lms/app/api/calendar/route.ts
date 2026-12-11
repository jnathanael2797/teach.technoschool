import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { nowIST } from "@/lib/util";
const esc = (s: string) => s.replace(/[\;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
export async function GET() {
  const u = await requireRole("teacher"), t = nowIST();
  const slots = await q("select t.*,b.label,s.name series from timetable t left join books b on b.id=t.book_id left join series s on s.id=b.series_id where t.user_id=$1 and (t.day is not null or t.on_date>=$2)", [u.id, t.date]);
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TechnoSchool//Timetable//EN", "X-WR-CALNAME:TechnoSchool classes"];
  for (const s of slots) {
    const date = s.on_date ?? new Date(Date.parse(t.date) + ((s.day - t.dow + 7) % 7) * 864e5).toISOString().slice(0, 10);
    const utc = (time: string) => new Date(`${date}T${time.slice(0, 5)}:00+05:30`).toISOString().replace(/[-:]|\.\d+/g, "");
    out.push("BEGIN:VEVENT", `UID:slot-${s.id}@technoschool`, `DTSTAMP:${stamp}`, `DTSTART:${utc(s.starts)}`, `DTEND:${utc(s.ends)}`);
    if (s.day) out.push("RRULE:FREQ=WEEKLY");
    out.push(`SUMMARY:${esc(s.class_name + (s.series ? ` (${s.series} ${s.label})` : ""))}`, ...(s.note ? [`DESCRIPTION:${esc(s.note)}`] : []), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Class starts soon", "TRIGGER:-PT10M", "END:VALARM", "END:VEVENT");
  }
  return new Response([...out, "END:VCALENDAR", ""].join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="technoschool-timetable.ics"', "Cache-Control": "no-store" } });
}
