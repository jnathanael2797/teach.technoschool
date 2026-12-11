"use client";
import { useEffect, useState, useTransition } from "react";
import { makeBoardCode, boardLogin } from "@/app/actions/account";
import { markChapter } from "@/app/actions/teach";
import { clock } from "@/lib/util";

export function BoardCode() {
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(0);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => { setLeft(left - 1); if (left === 1) setCode(""); }, 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div className="boardcode">
      {code ? <><output>{code.slice(0, 3)} {code.slice(3)}</output><p>On the smartboard, open this site, choose <b>Use a class code</b> and type these numbers. Valid for {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}.</p></>
        : <p>Open class mode on the smartboard without typing your password in front of students.</p>}
      {bad && <p role="alert">Could not get a code. Try again.</p>}
      <button type="button" className="btn" onClick={async () => { try { const r = await makeBoardCode(); setCode(r.code!); setLeft(300); setBad(false); } catch { setBad(true); } }}>{code ? "New code" : "Get a class code"}</button>
    </div>
  );
}
export function CodePad() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const add = (d: string) => {
    const next = (code + d).slice(0, 6);
    setCode(next); setError("");
    if (next.length === 6 && code.length < 6) start(async () => {
      const f = new FormData();
      f.set("code", next);
      try {
        const r = await boardLogin(f);
        if (r.ok) window.location.replace(r.ok);
        else { setError(r.error!); setCode(""); }
      } catch { setError("No connection. Check the internet and try again."); setCode(""); }
    });
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) add(e.key); if (e.key === "Backspace") setCode(code.slice(0, -1)); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  return (
    <div className="pad">
      <output aria-label="Code entered">{Array.from({ length: 6 }, (_, i) => <span key={i}>{code[i] ?? ""}</span>)}</output>
      {error && <div className="msg bad" role="alert">{error}</div>}
      <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button type="button" key={d} disabled={busy} onClick={() => add(d)}>{d}</button>)}
        <button type="button" className="word" onClick={() => setCode("")}>Clear</button><button type="button" disabled={busy} onClick={() => add("0")}>0</button><button type="button" className="word" onClick={() => setCode(code.slice(0, -1))}>Delete</button></div>
    </div>
  );
}
export function ChapterTick({ id, done }: { id: number; done: boolean }) {
  const [on, setOn] = useState(done);
  const [busy, start] = useTransition();
  return <label className="tick"><input type="checkbox" checked={on} disabled={busy} onChange={(e) => { const v = e.target.checked; setOn(v); start(async () => { try { await markChapter(id, v); } catch { setOn(!v); } }); }} /> Taught</label>;
}
/** Reminds the teacher 10 minutes before each class while the app is open. */
export function Reminders({ slots, now }: { slots: { id: number; starts: string; class_name: string }[]; now: string }) {
  const [show, setShow] = useState("");
  const key = JSON.stringify(slots);
  useEffect(() => {
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const timers = (JSON.parse(key) as typeof slots).map((s) => {
      const wait = mins(s.starts) - mins(now);
      if (wait <= 0) return;
      return setTimeout(() => {
        const seen = `reminded-${new Date().toDateString()}-${s.id}`;
        try { if (sessionStorage.getItem(seen)) return; sessionStorage.setItem(seen, "1"); } catch { /* storage can be off */ }
        const text = `${s.class_name} starts at ${clock(s.starts)}`;
        setShow(text);
        try { if ("Notification" in window && Notification.permission === "granted") new Notification(text, { icon: "/icon-192.png", tag: `slot${s.id}` }); } catch { /* some phones only show the message on the page */ }
      }, Math.max(0, wait - 10) * 60_000 + 500);
    });
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [key, now]);
  return show ? <div className="toast" role="status">{show}<button type="button" onClick={() => setShow("")}>Close</button></div> : null;
}
export function AllowReminders() {
  const [state, setState] = useState("");
  useEffect(() => setState("Notification" in window ? Notification.permission : "none"), []);
  if (state !== "default") return state === "granted" ? <p className="muted">Reminders are on. They appear 10 minutes before class while TechnoSchool is open.</p> : null;
  return <button type="button" className="btn small" onClick={async () => setState(await Notification.requestPermission())}>Turn on reminders on this device</button>;
}
