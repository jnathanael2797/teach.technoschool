"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { KINDS, type Question, type Result } from "@/lib/const";
import { addMaterial } from "@/app/actions/content";
import { Outcome } from "./forms";

type Ch = { id: number; unit: string; title: string };
const guess = (name: string, kind: string) => {
  const e = name.split(".").pop()!.toLowerCase();
  if (kind) return kind;
  return /^pptx?|ppsx$/.test(e) ? "ppt" : /^mp4|webm|mov|m4v$/.test(e) ? "cbt" : e === "pdf" ? "ebook" : /^docx?|xlsx?|sb3|zip$/.test(e) ? "template" : "aid";
};

export function Uploader({ bookId, chapters, userId, local, ready }: { bookId: number; chapters: Ch[]; userId: number; local: boolean; ready: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"file" | "link" | "quiz">("file");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [r, setR] = useState<Result | null>(null);
  const [chapterId, setChapter] = useState(0);
  const [kind, setKind] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [downloadable, setDl] = useState(false);
  const [inClass, setInClass] = useState(true);
  const blank = (): Question => ({ q: "", options: ["", "", "", ""], answer: 0 });
  const [quiz, setQuiz] = useState<Question[]>([blank()]);
  const edit = (i: number, p: Partial<Question>) => setQuiz((old) => old.map((x, n) => (n === i ? { ...x, ...p } : x)));

  async function save() {
    setR(null);
    const base = { bookId, chapterId: chapterId || null, downloadable, inClass };
    try {
      if (mode === "file") {
        if (!files.length) return setR({ error: "Choose one or more files." });
        let left = [...files];
        for (const [i, file] of files.entries()) {
          const label = `Uploading ${i + 1} of ${files.length}: ${file.name}`;
          setProgress(label);
          const path = `uploads/${userId}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
          let saved = path;
          if (local) {
            const res = await fetch(`/api/upload?path=${encodeURIComponent(path)}`, { method: "PUT", body: file });
            if (!res.ok) throw new Error("Upload failed");
          } else {
            const b = await upload(path, file, { access: "private", handleUploadUrl: "/api/upload", multipart: file.size > 20e6, onUploadProgress: (p) => setProgress(`${label} (${Math.round(p.percentage)}%)`) });
            saved = b.pathname;
          }
          const out = await addMaterial({ ...base, kind: guess(file.name, kind), title: files.length === 1 && title ? title : file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " "),
            file: { path: saved, name: file.name, mime: file.type || "application/octet-stream", size: file.size } });
          if (out.error) { setR(out); return; }
          left = left.slice(1);
          setFiles(left);
        }
        setR({ ok: files.length === 1 ? "Material added." : `${files.length} materials added.` });
      } else {
        const out = await addMaterial({ ...base, kind: mode === "quiz" ? "test" : kind || "cbt", title, ...(mode === "quiz" ? { quiz } : { url }) });
        setR(out);
        if (out.error) return;
        setUrl("");
        setQuiz([blank()]);
      }
      setTitle(""); setKind(""); setInClass(true); setDl(false);
      router.refresh();
    } catch {
      setR({ error: "The upload stopped before it finished. Files still listed here were not saved. Try again." });
    } finally {
      setProgress("");
    }
  }

  return (
    <div className="form">
      <div className="tabs" role="group" aria-label="What to add">
        {([["file", "Upload files"], ["link", "Add a link or video"], ["quiz", "Make a practice test"]] as const).map(([m, l]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setR(null); setKind(""); setInClass(true); setDl(false); }}>{l}</button>)}
      </div>
      {mode === "file" && !ready && <div className="msg bad">File storage isn&apos;t connected yet. Links and practice tests work now.</div>}
      {mode === "file" && (
        <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFiles([...e.dataTransfer.files]); }}>
          <input type="file" multiple onChange={(e) => { setFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
          {files.length ? <span>{files.map((f) => <span key={f.name}>{f.name}</span>)}</span> : <span><b>Choose files or drop them here</b><span>PDF, PowerPoint, video, Word, Excel, images. Pick many at once.</span></span>}
        </label>
      )}
      {mode === "link" && <label>Link<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /><small>YouTube, Vimeo and Google Drive open inside class mode.</small></label>}
      {(mode !== "file" || files.length === 1) && <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={mode === "file" ? files[0]?.name.replace(/\.[^.]+$/, "") : ""} /></label>}
      <div className="two">
        <label>Chapter<select value={chapterId} onChange={(e) => setChapter(Number(e.target.value))}><option value={0}>Whole book</option>{chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}</select></label>
        {mode !== "quiz" && <label>Type<select value={kind} onChange={(e) => { setKind(e.target.value); setInClass(e.target.value !== "guide"); if (e.target.value === "template") setDl(true); }}><option value="">{mode === "file" ? "Work it out from the file" : "Computer based tutorial"}</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      </div>
      {mode === "quiz" && quiz.map((x, i) => (
        <fieldset key={i}><legend>Question {i + 1}</legend>
          <input aria-label={`Question ${i + 1}`} value={x.q} onChange={(e) => edit(i, { q: e.target.value })} placeholder="Type the question" />
          {x.options.map((o, n) => (
            <div className="opt" key={n}><input type="radio" name={`a${i}`} aria-label={`Option ${n + 1} is correct`} checked={x.answer === n} onChange={() => edit(i, { answer: n })} />
              <input aria-label={`Option ${n + 1}`} value={o} onChange={(e) => edit(i, { options: x.options.map((v, k) => (k === n ? e.target.value : v)) })} placeholder={`Option ${n + 1}`} /></div>
          ))}
          <div className="row"><small>Select the round button beside the correct answer.</small>{quiz.length > 1 && <button type="button" className="btn small" onClick={() => setQuiz(quiz.filter((_, n) => n !== i))}>Remove question</button>}</div>
        </fieldset>
      ))}
      {mode === "quiz" && <button type="button" className="btn small" onClick={() => setQuiz([...quiz, blank()])}>Add another question</button>}
      <label className="check"><input type="checkbox" checked={inClass} onChange={(e) => setInClass(e.target.checked)} /> Show on the classroom smartboard</label>
      {mode === "file" && <label className="check"><input type="checkbox" checked={downloadable} onChange={(e) => setDl(e.target.checked)} /> Allow download</label>}
      <Outcome r={progress ? { ok: progress } : r} />
      <button type="button" className="btn primary" disabled={!!progress || (mode === "file" && !ready)} onClick={save}>{progress ? "Please wait…" : "Add to book"}</button>
    </div>
  );
}
