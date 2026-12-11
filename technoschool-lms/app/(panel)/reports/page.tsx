import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { day, when } from "@/lib/util";
import { DayBars, Meter } from "@/components/charts";
import { daily, gaps, materialRows, readFilters, schoolRows, teacherRows, totals, unused } from "@/lib/reports";
export const metadata = { title: "Reports" };
export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireRole("super_admin", "admin"), p = await searchParams, f = readFilters(p), boss = u.role === "super_admin";
  const [schools, seriesList] = await Promise.all([q("select id,name from schools where active order by name"), q("select id,name,program from series order by program,sort")]);
  const [t, days, sRows, tRows, mRows, uRows, gRows] = await Promise.all([totals(f), daily(f), boss ? schoolRows(f) : [], boss ? teacherRows(f) : [], materialRows(f), unused(f), gaps(f)]);
  const qs = new URLSearchParams({ days: String(f.days), ...(f.school && { school: String(f.school) }), ...(f.series && { series: String(f.series) }) }).toString();
  const csv = (kind: string) => <a className="btn small" href={`/api/report?kind=${kind}&${qs}`}>Download spreadsheet</a>;
  const period = f.days === 365 ? "the last year" : `the last ${f.days} days`;
  return (
    <>
      <h1>Reports</h1>
      <form className="filterbar">
        <label>Period<select name="days" defaultValue={f.days}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last year</option></select></label>
        <label>School<select name="school" defaultValue={f.school ?? ""}><option value="">All schools</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Series<select name="series" defaultValue={f.series ?? ""}><option value="">All series</option>{seriesList.map((s) => <option key={s.id} value={s.id}>{s.program}: {s.name}</option>)}</select></label>
        <button className="btn primary">Show</button>{(f.school || f.series || f.days !== 30) && <a className="btn" href="/reports">Reset</a>}
      </form>
      <dl className="stats">
        <div><dt>Materials opened</dt><dd>{t.opens}</dd></div>
        <div><dt>Classes started</dt><dd>{t.classes}</dd></div>
        <div><dt>Teachers who used it</dt><dd>{t.teachers}</dd></div>
        {!f.school && <div><dt>Schools that used it</dt><dd>{t.schools}</dd></div>}
      </dl>
      <section className="panelbox"><h2>Materials opened each day</h2><p className="muted">{f.days > 90 ? "Last 90 days shown." : `Over ${period}.`} Point at a bar to see its number.</p><DayBars data={days} /></section>
      {boss && <section className="panelbox"><div className="top"><h2>Schools</h2>{csv("schools")}</div>
        {sRows.length ? <table><thead><tr><th>School</th><th>Teachers using it</th><th>Materials opened</th><th>Classes started</th><th>Last activity</th></tr></thead><tbody>{sRows.map((s) => (
          <tr key={s.id}><td><a href={`/schools/${s.id}`}>{s.name}</a><small>{s.city}</small></td><td><span className="mini" role="img" aria-label={`${s.active} of ${s.teachers}`}><span style={{ width: `${s.teachers ? (100 * s.active) / s.teachers : 0}%` }} /></span> {s.active} of {s.teachers}</td><td>{s.opens}</td><td>{s.classes}</td><td>{when(s.last)}</td></tr>
        ))}</tbody></table> : <p className="empty">No schools yet.</p>}</section>}
      {boss && <section className="panelbox"><div className="top"><h2>Teachers</h2>{csv("teachers")}</div>
        {tRows.length ? <table><thead><tr><th>Teacher</th><th>School</th><th>Materials opened</th><th>Classes started</th><th>Chapters taught</th><th>Last sign-in</th></tr></thead><tbody>{tRows.map((r) => (
          <tr key={r.id}><td><a href={`/teachers/${r.id}`}>{r.name}</a><small>{r.username}</small></td><td>{r.school}</td><td>{r.opens}</td><td>{r.classes}</td><td>{r.chapters}</td><td>{when(r.last_login_at)}</td></tr>
        ))}</tbody></table> : <p className="empty">No teachers yet.</p>}</section>}
      <div className="dash">
        <section className="panelbox wide"><div className="top"><h2>Most opened materials</h2>{csv("materials")}</div>
          {mRows.length ? <table><thead><tr><th>Material</th><th>Book</th><th>Opened</th><th>Teachers</th></tr></thead><tbody>{mRows.map((m) => <tr key={m.id}><td><a href={`/view/${m.id}`}>{m.title}</a><small>{KINDS[m.kind]}</small></td><td>{m.series} {m.label}</td><td>{m.opens}</td><td>{m.teachers}</td></tr>)}</tbody></table> : <p className="empty">Nothing opened in {period}.</p>}</section>
        <section className="panelbox"><div className="top"><h2>Not opened in {period}</h2>{uRows.length > 0 && csv("unused")}</div>
          {uRows.length ? <><p className="lead">{uRows.length}{uRows.length === 200 ? "+" : ""} materials nobody opened.</p><ul className="plain">{uRows.slice(0, 10).map((m) => <li key={m.id}><a href={`/view/${m.id}`}>{m.title}</a> <span className="muted">{m.series} {m.label}, added {day(new Date(m.created_at).toISOString().slice(0, 10))}</span></li>)}</ul></> : <p className="empty">Every material was opened at least once.</p>}</section>
      </div>
      <section className="panelbox"><div className="top"><h2>What still needs materials</h2>{csv("content")}</div><p className="muted">For each series: books with at least one material, books with an e-book, and chapters with at least one material.</p>
        <table><thead><tr><th>Series</th><th>Books with materials</th><th>Books with e-book</th><th>Chapters with materials</th></tr></thead><tbody>{gRows.map((g) => (
          <tr key={g.id}><td><a href={`/content/upload?series=${g.id}`}>{g.name}</a><small>{g.program}</small></td>
            <td><ul className="meters"><Meter label="" value={g.books_ready} max={g.books} /></ul></td><td><ul className="meters"><Meter label="" value={g.ebooks} max={g.books} /></ul></td><td><ul className="meters"><Meter label="" value={g.chapters_ready} max={g.chapters} /></ul></td></tr>
        ))}</tbody></table></section>
    </>
  );
}
