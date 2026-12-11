"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import type { Result, Share } from "@/lib/const";

export function Shares({ list }: { list: Share[] }) {
  const [copied, setCopied] = useState("");
  return (
    <ul className="shares">
      {list.map((s) => {
        const text = `TechnoSchool login for ${s.name}\nUser ID: ${s.username}\nChoose your password here (valid 7 days): ${s.link}`;
        const subject = "Your TechnoSchool login";
        const body = `Dear ${s.name},\n\nYour TechnoSchool account is ready.\n\nYour user ID: ${s.username}\n\nChoose your password with this link. It works once and is valid for 7 days:\n${s.link}\n\nAfter that, sign in at ${new URL(s.link).origin}/login\n\nTechnoSchool`;
        const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(s.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        const mailto = `mailto:${encodeURIComponent(s.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        const status = s.mail === "sent" ? `Invite emailed to ${s.email}` : s.mail === "none" ? "No email address saved. Copy the login or send it by WhatsApp."
          : s.mail === "skipped" ? "Not emailed yet. Send it with a button below." : "Automatic email isn't working yet, so send the invite with Gmail or your email app below.";
        return (
          <li key={s.username}>
            <div><b>{s.name}</b><span>User ID: <b>{s.username}</b></span><span className="muted">{status}</span></div>
            <div className="row">
              {s.email && s.mail !== "sent" && <><a className="btn small primary" target="_blank" rel="noreferrer" href={gmail}>Send invite with Gmail</a><a className="btn small" href={mailto}>Use my email app</a></>}
              <button type="button" className="btn small" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(s.username); }}>{copied === s.username ? "Copied" : "Copy login"}</button>
              <a className="btn small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>WhatsApp</a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
export function Outcome({ r }: { r: Result | null }) {
  if (!r) return null;
  return <div className={r.error ? "msg bad" : "msg good"} role={r.error ? "alert" : "status"}>{r.error ?? r.ok}{r.shares && <Shares list={r.shares} />}</div>;
}

/** Keeps what was typed when something is wrong, and clears after success if `reset` is set. */
export function ActionForm({ action, children, submit, reset, go, className }: {
  action: (f: FormData) => Promise<Result>; children?: ReactNode; submit: string; reset?: boolean; go?: boolean; className?: string;
}) {
  const [r, setR] = useState<Result | null>(null);
  const [busy, start] = useTransition();
  const [round, setRound] = useState(0);
  return (
    <form className={className ?? "form"} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      start(async () => {
        try {
          const out = await action(data);
          if (go && out?.ok) { window.location.replace(out.ok); return; }
          setR(out ?? null);
          if (out?.ok && reset) setRound((n) => n + 1);
        } catch (err) {
          if (String((err as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) throw err;
          setR({ error: "That didn't go through. Check your connection and try again." });
        }
      });
    }}>
      <div key={round} className="fields">{children}</div>
      <Outcome r={r} />
      <button className="btn primary" disabled={busy}>{busy ? "Please wait…" : submit}</button>
    </form>
  );
}

export function ActionButton({ action, label, confirm, className = "btn small" }: { action: () => Promise<Result>; label: string; confirm?: string; className?: string }) {
  const [r, setR] = useState<Result | null>(null);
  const [ask, setAsk] = useState(false);
  const [busy, start] = useTransition();
  const run = () => start(async () => {
    setAsk(false);
    try { setR(await action()); } catch { setR({ error: "That didn't go through. Try again." }); }
  });
  return (
    <span className="action">
      {ask
        ? <span className="ask">{confirm} <button type="button" className="btn small danger" onClick={run}>{label}</button> <button type="button" className="btn small" onClick={() => setAsk(false)}>Cancel</button></span>
        : <button type="button" className={className} disabled={busy} onClick={() => (confirm ? setAsk(true) : run())}>{busy ? "Please wait…" : label}</button>}
      <Outcome r={r} />
    </span>
  );
}

export type PickBook = { id: number; label: string; grade: number | null; series: string; program: string };
/** Chooses books. "Quick allot" covers the usual case: one series for a range of classes. */
export function BookPicker({ books, selected, quick = true }: { books: PickBook[]; selected: number[]; quick?: boolean }) {
  const [on, setOn] = useState(() => new Set(selected));
  const from = useRef<HTMLSelectElement>(null), to = useRef<HTMLSelectElement>(null), ser = useRef<HTMLSelectElement>(null);
  const groups = [...new Set(books.map((b) => b.series))].map((name) => ({ name, books: books.filter((b) => b.series === name) }));
  const graded = groups.filter((g) => g.books.some((b) => b.grade));
  const toggle = (ids: number[], add: boolean) => setOn((old) => { const n = new Set(old); ids.forEach((i) => (add ? n.add(i) : n.delete(i))); return n; });
  const grades = [...new Set(books.map((b) => b.grade).filter(Boolean) as number[])].sort((a, b) => a - b);
  return (
    <div className="picker">
      {quick && graded.length > 0 && (
        <div className="quick">
          <span>Give</span>
          <select ref={ser} aria-label="Series">{graded.map((g) => <option key={g.name}>{g.name}</option>)}</select>
          <span>to classes</span>
          <select ref={from} aria-label="From class">{grades.map((g) => <option key={g}>{g}</option>)}</select>
          <span>to</span>
          <select ref={to} aria-label="To class" defaultValue={5}>{grades.map((g) => <option key={g}>{g}</option>)}</select>
          <button type="button" className="btn small" onClick={() => {
            const a = Number(from.current!.value), b = Number(to.current!.value);
            toggle(books.filter((x) => x.series === ser.current!.value && x.grade && x.grade >= Math.min(a, b) && x.grade <= Math.max(a, b)).map((x) => x.id), true);
          }}>Add these</button>
        </div>
      )}
      {groups.map((g) => {
        const all = g.books.every((b) => on.has(b.id));
        return (
          <div className="pickrow" key={g.name}>
            <button type="button" className="pickname" onClick={() => toggle(g.books.map((b) => b.id), !all)}><b>{g.name}</b><small>{all ? "Clear all" : "Choose all"}</small></button>
            <div className="chips">{g.books.map((b) => (
              <label key={b.id} className="chip"><input type="checkbox" name="book" value={b.id} checked={on.has(b.id)} onChange={(e) => toggle([b.id], e.target.checked)} /><span>{b.label}</span></label>
            ))}</div>
          </div>
        );
      })}
      <p className="muted" aria-live="polite">{on.size} {on.size === 1 ? "book" : "books"} chosen</p>
    </div>
  );
}
export function TeacherBooks({ books, selected, all }: { books: PickBook[]; selected: number[]; all: boolean }) {
  const [some, setSome] = useState(!all);
  return (
    <fieldset><legend>Books</legend>
      <label className="check"><input type="radio" name="all_books" value="all" checked={!some} onChange={() => setSome(false)} /> All books the school has</label>
      <label className="check"><input type="radio" name="all_books" value="some" checked={some} onChange={() => setSome(true)} /> Only the books I choose</label>
      {some && <BookPicker books={books} selected={selected} quick={false} />}
    </fieldset>
  );
}
export function SlotWhen({ today }: { today: string }) {
  const [once, setOnce] = useState(false);
  return (
    <fieldset><legend>When</legend>
      <div className="row"><label className="check"><input type="radio" name="repeat" value="weekly" checked={!once} onChange={() => setOnce(false)} /> Every week</label>
        <label className="check"><input type="radio" name="repeat" value="once" checked={once} onChange={() => setOnce(true)} /> One day only</label></div>
      {once ? <label>Date<input type="date" name="on_date" defaultValue={today} min={today} /></label>
        : <div className="chips">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => <label key={d} className="chip"><input type="checkbox" name="day" value={i + 1} /><span>{d}</span></label>)}</div>}
      <div className="two"><label>Starts<input type="time" name="starts" required /></label><label>Ends<input type="time" name="ends" required /></label></div>
    </fieldset>
  );
}
