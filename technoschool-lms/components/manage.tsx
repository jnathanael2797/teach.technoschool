import type { Row } from "@/lib/db";
import { KINDS } from "@/lib/const";
import { size } from "@/lib/util";
import { deleteMaterial } from "@/app/actions/content";
import { ActionButton } from "./forms";
export function ManageTable({ list, chapters }: { list: Row[]; chapters: Row[] }) {
  if (!list.length) return <p className="empty">Nothing added yet.</p>;
  const ch = (id: number | null) => { const i = chapters.findIndex((c) => c.id === id); return i < 0 ? "Whole book" : `${i + 1}. ${chapters[i].title}`; };
  return <table><thead><tr><th>Material</th><th>Chapter</th><th>Smartboard</th><th>Change</th></tr></thead><tbody>{list.map((m) => <tr key={m.id}><td><a href={`/view/${m.id}`}>{m.title}</a><small>{[KINDS[m.kind], size(m.size)].filter(Boolean).join(", ")}</small></td><td>{ch(m.chapter_id)}</td><td>{m.in_class ? "Shown" : "Hidden"}</td><td><span className="row"><a className="btn small" href={`/content/material/${m.id}`}>Edit</a><ActionButton action={deleteMaterial.bind(null, m.id)} label="Delete" confirm="This can't be undone." /></span></td></tr>)}</tbody></table>;
}
