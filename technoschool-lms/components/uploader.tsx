"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { KINDS, type Question, type Result } from "@/lib/const";
import { addMaterial } from "@/app/actions/content";
import { Outcome } from "./forms";

type Ch = { id: number; unit: string; title: string };
type Item = { key: string; file: File; title: string; kind: string; state: "ready" | "uploading" | "done" | "failed"; pct: number; note?: string };
const ext = (n: string) => n.split(".").pop()!.toLowerCase();
const VIDEO = ["mp4", "m4v", "webm", "mov", "avi", "mkv", "wmv", "flv"];
const guess = (name: string, program: string) => {
  const e = ext(name);
  return ["ppt", "pptx", "ppsx", "pps"].includes(e) ? "ppt" : VIDEO.includes(e) ? (program === "STEAM" ? "video" : "cbt") : e === "pdf" ? "ebook"
    : ["doc", "docx", "xls", "xlsx", "sb3", "zip"].includes(e) ? "template" : "aid";
};
const warn = (name: string) => {
  const e = ext(name);
  return ["avi", "mkv", "wmv", "flv"].includes(e) ? "This video format won't play in class. Convert it to MP4 first." : e === "mov" ? "MOV may not play on every smartboard. MP4 is safer." : "";
};
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const TYPES = ["ebook", "ppt", "cbt", "video", "aid", "template", "worksheet", "code", "guide"];
const LABEL = (k: string) => (k === "ebook" ? "E-book (whole book)" : KINDS[k]);

export function Uploader({ bookId, chapters, userId, local, ready, program = "ICT", initialChapter = 0 }: { bookId: number; chapters: Ch[]; userId: number; local: boolean; ready: boolean; program?: string; initialChapter?: number }) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "link" | "quiz">("file");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<Result | null>(null);
  const [chapterId, setChapter] = useState(initialChapter);
  const [kind, setKind] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [downloadable, setDl] = useState(false);
  const [inClass, setInClass] = useState(true);
  const [over, setOver] = useState(false);
  const blank = (): Question => ({ q: "", options: ["", "", "", ""], answer: 0 });
  const [quiz, setQuiz] = useState<Question[]>([blank()]);
  const edit = (i: number, p: Partial<Question>) => setQuiz((old) => old.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const patch = (key: string, p: Partial<Item>) => setItems((old) => old.map((x) => (x.key === key ? { ...x, ...p } : x)));

  useEffect(() => {
    if (!busy) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [busy]);

  const add = (list: FileList | File[]) => {
    const files = [...list]; // copy now: the browser empties the list when the picker is reset
    setR(null);
    setItems((old) => [...old.filter((x) => x.state !== "done"), ...files.map((file) => ({
      key: `${file.name}-${file.size}-${Math.random()}`, file, title: file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim(), kind: kind || guess(file.name, program), state: "ready" as const, pct: 0, note: warn(file.name),
    }))]);
  };
  const chooseKind = (k: string) => { setKind(k); setInClass(k !== "guide"); if (k === "template") setDl(true); if (k) setItems((old) => old.map((x) => (x.state === "done" ? x : { ...x, kind: k }))); };

  async function uploadAll() {
    const todo = items.filter((x) => x.state === "ready" || x.state === "failed");
    if (!todo.length) return setR({ error: "Choose one or more files first." });
    if (!chapterId && todo.some((x) => x.kind !== "ebook")) return setR({ error: "Choose the chapter these files belong to. Only e-books go with the whole book." });
    setBusy(true); setR(null);
    let ok = 0;
    for (const it of todo) {
      patch(it.key, { state: "uploading", pct: 0, note: "" });
      try {
        const path = `uploads/${userId}/${Date.now()}-${it.file.name.replace(/[^\w.-]+/g, "_")}`;
        let saved = path;
        if (local) {
          const res = await fetch(`/api/upload?path=${encodeURIComponent(path)}`, { method: "PUT", body: it.file });
          if (!res.ok) throw new Error();
        } else {
          const b = await upload(path, it.file, { access: "private", handleUploadUrl: "/api/upload", multipart: it.file.size > 20e6, onUploadProgress: (p) => patch(it.key, { pct: Math.round(p.percentage) }) });
          saved = b.pathname;
        }
        const out = await addMaterial({ bookId, chapterId: chapterId || null, downloadable, inClass, kind: it.kind, title: it.title || it.file.name,
          file: { path: saved, name: it.file.name, mime: it.file.type || "application/octet-stream", size: it.file.size } });
        if (out.error) throw new Error(out.error);
        patch(it.key, { state: "done", pct: 100 });
        ok++;
      } catch (e) {
        patch(it.key, { state: "failed", note: (e as Error).message || "The upload stopped. Check the internet and press Upload again." });
      }
    }
    setBusy(false);
    setR(ok === todo.length ? { ok: `${ok === 1 ? "1 file" : `${ok} files`} added to the book.` } : { error: `${todo.length - ok} of ${todo.length} files didn't upload. They are marked below. Press Upload to try them again.` });
    router.refresh();
  }
  async function saveOther() {
    if (!chapterId) return setR({ error: "Choose the chapter this belongs to." });
    setBusy(true); setR(null);
    try {
      const out = await addMaterial({ bookId, chapterId: chapterId || null, downloadable, inClass, kind: mode === "quiz" ? "test" : kind || (program === "STEAM" ? "video" : "cbt"), title, ...(mode === "quiz" ? { quiz } : { url }) });
      setR(out);
      if (!out.error) { setUrl(""); setTitle(""); setQuiz([blank()]); router.refresh(); }
    } catch { setR({ error: "That didn't go through. Try again." }); }
    setBusy(false);
  }

  const groups = chapters.reduce<{ unit: string; list: (Ch & { n: number })[] }[]>((g, c, i) => {
    if (!g.length || g[g.length - 1].unit !== c.unit) g.push({ unit: c.unit, list: [] });
    g[g.length - 1].list.push({ ...c, n: i + 1 });
    return g;
  }, []);
  const waiting = items.filter((x) => x.state === "ready" || x.state === "failed").length;

  return (
    <div className="uploader">
      <div className="tabs" role="group" aria-label="What to add">
        {([["file", "Files and videos"], ["link", "YouTube or other link"], ["quiz", "Practice test"]] as const).map(([m, l]) => <button key={m} type="button" aria-pressed={mode === m} disabled={busy} onClick={() => { setMode(m); setR(null); }}>{l}</button>)}
      </div>

      <label className="field">Which chapter is it for?
        <select value={chapterId} onChange={(e) => setChapter(Number(e.target.value))} className={!chapterId && (mode !== "file" || items.some((x) => x.state !== "done" && x.kind !== "ebook")) ? "need" : ""}>
          <option value={0}>Choose a chapter</option>
          {groups.map((g, i) => g.unit ? <optgroup key={i} label={g.unit}>{g.list.map((c) => <option key={c.id} value={c.id}>{c.n}. {c.title}</option>)}</optgroup> : g.list.map((c) => <option key={c.id} value={c.id}>{c.n}. {c.title}</option>))}
        </select><small>E-books always go with the whole book, so they don&apos;t need a chapter.</small></label>

      {mode !== "quiz" && <fieldset className="types"><legend>What kind of material?</legend>
        <div className="typegrid">
          {mode === "file" && <label className="type auto"><input type="radio" name="kind" checked={kind === ""} onChange={() => chooseKind("")} /><span>Decide from each file</span></label>}
          {TYPES.filter((k) => mode === "file" || k !== "ebook").map((k) => <label key={k} className={`type k-${k}`}><input type="radio" name="kind" checked={kind === k} onChange={() => chooseKind(k)} /><span>{LABEL(k)}</span></label>)}
        </div></fieldset>}

      {mode === "file" && (!ready ? <div className="msg bad">File storage isn&apos;t connected yet. Links and practice tests work now.</div> : <>
        <div className={`drop ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
          <b>Drag files here</b><span>E-books (PDF), presentations (PPT, PPTX), videos (MP4) and more. You can add many at once.</span>
          <button type="button" className="btn" onClick={() => pick.current?.click()} disabled={busy}>Choose files from computer</button>
          <input ref={pick} type="file" multiple hidden onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
        </div>
        {items.length > 0 && <ul className="filelist">{items.map((it) => (
          <li key={it.key} className={it.state}>
            <span className="fname"><input aria-label={`Title for ${it.file.name}`} value={it.title} disabled={it.state !== "ready" && it.state !== "failed"} onChange={(e) => patch(it.key, { title: e.target.value })} /><small>{it.file.name}, {size(it.file.size)}</small></span>
            <select aria-label={`Type for ${it.file.name}`} value={it.kind} disabled={it.state !== "ready" && it.state !== "failed"} onChange={(e) => patch(it.key, { kind: e.target.value })}>{Object.entries(KINDS).filter(([k]) => k !== "test").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <span className="fstate">{it.state === "uploading" ? <><progress value={it.pct} max={100} aria-label={`Uploading ${it.file.name}`} /><small>{it.pct}%</small></> : it.state === "done" ? <b>Added</b> : it.state === "failed" ? <b>Not uploaded</b> : <button type="button" className="link" onClick={() => setItems(items.filter((x) => x.key !== it.key))}>Remove</button>}</span>
            {it.note && <p className="fnote">{it.note}</p>}
          </li>
        ))}</ul>}
      </>)}

      {mode === "link" && <><label className="field">Link<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." /><small>YouTube, Vimeo, Google Drive and Google Slides play inside class mode.</small></label>
        <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="How a computer works" /></label></>}

      {mode === "quiz" && <><label className="field">Test name<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Quick check: parts of a computer" /></label>
        {quiz.map((x, i) => (
          <fieldset key={i}><legend>Question {i + 1}</legend>
            <input aria-label={`Question ${i + 1}`} value={x.q} onChange={(e) => edit(i, { q: e.target.value })} placeholder="Type the question" />
            {x.options.map((o, n) => (
              <div className="opt" key={n}><input type="radio" name={`a${i}`} aria-label={`Option ${n + 1} is correct`} checked={x.answer === n} onChange={() => edit(i, { answer: n })} />
                <input aria-label={`Option ${n + 1}`} value={o} onChange={(e) => edit(i, { options: x.options.map((v, k) => (k === n ? e.target.value : v)) })} placeholder={`Option ${n + 1}`} /></div>
            ))}
            <div className="row"><small>Select the round button beside the correct answer.</small>{quiz.length > 1 && <button type="button" className="btn small" onClick={() => setQuiz(quiz.filter((_, n) => n !== i))}>Remove question</button>}</div>
          </fieldset>
        ))}
        <button type="button" className="btn small" onClick={() => setQuiz([...quiz, blank()])}>Add another question</button></>}

      <div className="row opts">
        <label className="check"><input type="checkbox" checked={inClass} onChange={(e) => setInClass(e.target.checked)} /> Show on the classroom smartboard</label>
        {mode === "file" && <label className="check"><input type="checkbox" checked={downloadable} onChange={(e) => setDl(e.target.checked)} /> Teachers can download it</label>}
      </div>
      <Outcome r={r} />
      {mode === "file"
        ? <button type="button" className="btn primary big" disabled={busy || !ready || !waiting} onClick={uploadAll}>{busy ? "Uploading… keep this page open" : waiting ? `Upload ${waiting === 1 ? "1 file" : `${waiting} files`}` : "Upload"}</button>
        : <button type="button" className="btn primary big" disabled={busy} onClick={saveOther}>{busy ? "Please wait…" : mode === "quiz" ? "Save test" : "Add link"}</button>}
    </div>
  );
}
