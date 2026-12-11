import type { Book } from "@/lib/access";
import type { Row } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { ChapterTick } from "./teach";

/** Drawn like the covers in the printed catalogue: a folded ribbon and two waves. */
export function Cover({ b, href, note }: { b: Pick<Book, "label" | "series" | "program">; href: string; note?: string }) {
  return (
    <a className={`cover ${b.program === "STEAM" ? "steam" : ""}`} href={href}>
      <span className="ribbon">{b.label}</span><strong>{b.series}</strong>{note && <small>{note}</small>}
      <svg viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true"><path className="w1" d="M0 30 C35 5 60 5 95 30 S160 62 200 34 V70 H0Z" /><path className="w2" d="M60 70 C95 40 130 18 200 22 V70Z" /></svg>
    </a>
  );
}
export const count = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function Materials({ list, href }: { list: Row[]; href: (id: number) => string }) {
  return <ul className="materials">{list.map((m) => <li key={m.id}><a href={href(m.id)} className={`mat k-${m.kind}`}><i>{KINDS[m.kind]}</i><b>{m.title}</b></a></li>)}</ul>;
}
export function Chapters({ chapters, materials, href, tick }: { chapters: Row[]; materials: Row[]; href: (id: number) => string; tick: boolean }) {
  const ebooks = materials.filter((m) => m.kind === "ebook");
  const inChapter = (id: number) => materials.filter((m) => m.kind !== "ebook" && m.chapter_id === id);
  const loose = materials.filter((m) => m.kind !== "ebook" && !chapters.some((c) => c.id === m.chapter_id));
  return (
    <div className="chapters">
      <section className="ebooks"><h2>E-book</h2>{ebooks.length ? <Materials list={ebooks} href={href} /> : <p className="muted">The e-book for this book hasn&apos;t been added yet.</p>}</section>
      {chapters.map((c, i) => {
        const list = inChapter(c.id);
        return (
          <section key={c.id} id={`c${c.id}`}>
            {c.unit && c.unit !== chapters[i - 1]?.unit && <p className="unit">{c.unit}</p>}
            <div className="chead"><h3><span>{i + 1}</span>{c.title}</h3>{tick && <ChapterTick id={c.id} done={c.done} />}</div>
            {list.length > 0 ? <Materials list={list} href={href} /> : <p className="muted nomat">No materials for this chapter yet.</p>}
          </section>
        );
      })}
      {loose.length > 0 && <section><h2>Other materials</h2><Materials list={loose} href={href} /></section>}
    </div>
  );
}
