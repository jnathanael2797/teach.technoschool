"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Question } from "@/lib/const";

/* eslint-disable @typescript-eslint/no-explicit-any */
function Pdf({ src, onPage }: { src: string; onPage: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let task: any, gone = false;
    (async () => {
      try {
        const address = "/pdf/pdf.min.mjs";
        const lib = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ address);
        lib.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
        if (gone) return;
        task = lib.getDocument({ url: src, cMapUrl: "/pdf/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdf/standard_fonts/", wasmUrl: "/pdf/wasm/" });
        const d = await task.promise;
        if (!gone) setDoc(d);
      } catch { if (!gone) setError("This file could not be opened. Go back and try again."); }
    })();
    return () => { gone = true; task?.destroy(); };
  }, [src]);
  useEffect(() => {
    const o = new ResizeObserver(() => setWidth(box.current?.clientWidth ?? 0));
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!doc || !width) return;
    let job: any, gone = false;
    (async () => {
      const p = await doc.getPage(page);
      if (gone || !canvas.current || !box.current) return;
      const raw = p.getViewport({ scale: 1 });
      const fit = Math.min((width - 24) / raw.width, (box.current.clientHeight - 24) / raw.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2), v = p.getViewport({ scale: fit * zoom * ratio });
      const c = canvas.current;
      c.width = v.width; c.height = v.height;
      c.style.width = `${v.width / ratio}px`; c.style.height = `${v.height / ratio}px`;
      job = p.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: v });
      await job.promise.catch(() => {});
    })();
    return () => { gone = true; job?.cancel(); };
  }, [doc, page, zoom, width]);
  const go = (n: number) => { if (doc && n >= 1 && n <= doc.numPages) { setPage(n); onPage(); box.current?.scrollTo(0, 0); } };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "PageDown") go(page + 1); if (e.key === "ArrowLeft" || e.key === "PageUp") go(page - 1); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <>
      <div className="paper" ref={box}>{error ? <p>{error}</p> : !doc ? <p>Opening…</p> : <canvas ref={canvas} />}</div>
      {doc && <div className="pager">
        <button type="button" onClick={() => go(page - 1)} disabled={page === 1}>Previous</button>
        <label>Page <input inputMode="numeric" key={page} defaultValue={page} aria-label="Page number" onKeyDown={(e) => { if (e.key === "Enter") go(Number(e.currentTarget.value)); }} onBlur={(e) => Number(e.target.value) !== page && go(Number(e.target.value))} /> of {doc.numPages}</label>
        <button type="button" onClick={() => go(page + 1)} disabled={page === doc.numPages}>Next</button>
        <button type="button" onClick={() => { setZoom(Math.max(1, zoom - 0.5)); onPage(); }} disabled={zoom === 1} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => { setZoom(Math.min(4, zoom + 0.5)); onPage(); }} disabled={zoom === 4} aria-label="Zoom in">+</button>
      </div>}
    </>
  );
}

function Quiz({ items }: { items: Question[] }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<(number | null)[]>(items.map(() => null));
  const right = picked.filter((p, n) => p === items[n].answer).length;
  if (i === items.length) return <div className="quiz"><h2>{right} of {items.length} correct</h2><button type="button" className="btn primary big" onClick={() => { setI(0); setPicked(items.map(() => null)); }}>Start again</button></div>;
  const x = items[i], p = picked[i];
  return (
    <div className="quiz">
      <p>Question {i + 1} of {items.length}</p><h2>{x.q}</h2>
      <div className="answers">{x.options.map((o, n) => (
        <button key={n} type="button" disabled={p !== null} className={p === null ? "" : n === x.answer ? "right" : n === p ? "wrong" : ""} onClick={() => setPicked(picked.map((v, k) => (k === i ? n : v)))}>
          <b>{"ABCDEFGH"[n]}</b>{o}{p !== null && n === x.answer && <em>Correct answer</em>}{p === n && n !== x.answer && <em>Your answer</em>}
        </button>
      ))}</div>
      <div className="row"><button type="button" className="btn big" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button><button type="button" className="btn primary big" onClick={() => setI(i + 1)}>{i === items.length - 1 ? "See score" : "Next question"}</button></div>
    </div>
  );
}

const PENS = ["#e5231b", "#0057d9", "#111111", "#ffd400"];
function Ink({ pen, wipe }: { pen: string | null; wipe: number }) {
  const ref = useRef<HTMLCanvasElement>(null), last = useRef<[number, number] | null>(null);
  useEffect(() => {
    const c = ref.current!;
    const fit = () => { c.width = c.clientWidth; c.height = c.clientHeight; };
    const o = new ResizeObserver(fit);
    o.observe(c);
    return () => o.disconnect();
  }, []);
  useEffect(() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); }, [wipe]);
  const at = (e: PointerEvent): [number, number] => { const b = ref.current!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  return <canvas ref={ref} className="ink" style={{ pointerEvents: pen ? "auto" : "none" }}
    onPointerDown={(e) => { last.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}
    onPointerMove={(e) => {
      if (!last.current || !pen) return;
      const g = ref.current!.getContext("2d")!, p = at(e);
      g.strokeStyle = pen; g.lineWidth = 5; g.lineCap = "round";
      g.beginPath(); g.moveTo(...last.current); g.lineTo(...p); g.stroke();
      last.current = p;
    }} />;
}

export type View = { type: "pdf" | "video" | "audio" | "image" | "frame" | "quiz" | "open" | "file"; src?: string; quiz?: Question[]; download?: string };
export function Viewer({ title, view, back }: { title: string; view: View; back: string }) {
  const [pen, setPen] = useState<string | null>(null);
  const [wipe, setWipe] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const clear = () => setWipe((n) => n + 1);
  return (
    <div className="viewer" ref={root}>
      <header>
        <a className="btn" href={back}>Back</a><h1>{title}</h1>
        <div className="row tools">
          {pen && <>{PENS.map((c) => <button key={c} type="button" className="pen" style={{ background: c }} aria-label={`Pen colour ${["red", "blue", "black", "yellow"][PENS.indexOf(c)]}`} aria-pressed={pen === c} onClick={() => setPen(c)} />)}<button type="button" className="btn" onClick={clear}>Wipe</button></>}
          <button type="button" className="btn" aria-pressed={!!pen} onClick={() => { if (pen) clear(); setPen(pen ? null : PENS[0]); }}>{pen ? "Stop pen" : "Pen"}</button>
          {view.download && <a className="btn" href={view.download}>Download</a>}
          <button type="button" className="btn" onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.(); }}>Full screen</button>
        </div>
      </header>
      <div className="stage">
        <div className="content">
          {view.type === "pdf" && <Pdf src={view.src!} onPage={clear} />}
          {view.type === "video" && <video src={view.src} controls autoPlay playsInline controlsList="nodownload" />}
          {view.type === "audio" && <audio src={view.src} controls autoPlay />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {view.type === "image" && <img src={view.src} alt={title} />}
          {view.type === "frame" && <iframe src={view.src} title={title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />}
          {view.type === "quiz" && <Quiz items={view.quiz!} />}
          {view.type === "open" && <div className="quiz"><h2>This opens on its own page</h2><a className="btn primary big" href={view.src} target="_blank" rel="noreferrer">Open {title}</a></div>}
          {view.type === "file" && <div className="quiz"><h2>{view.download ? "Download this file to open it" : "This file type can't be shown here"}</h2>{view.download ? <a className="btn primary big" href={view.download}>Download</a> : <p>Ask whoever uploaded it to allow download, or to add it as a PDF.</p>}</div>}
        </div>
        <Ink pen={pen} wipe={wipe} />
      </div>
    </div>
  );
}
