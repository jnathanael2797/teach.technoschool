import { notFound } from "next/navigation";
import { requireClass } from "@/lib/auth";
import { chaptersOf, getBook, materialsOf } from "@/lib/access";
import { ClassBar } from "@/components/classbar";
import { Chapters } from "@/components/ui";
export const metadata = { title: "Class" };
export default async function ClassBook({ params }: { params: Promise<{ book: string }> }) {
  const u = await requireClass(), id = Number((await params).book);
  const b = Number.isInteger(id) ? await getBook(u, id) : null;
  if (!b) notFound();
  return <div className="classroom"><ClassBar back="/class" /><main><h1>{b.series} {b.label}</h1><Chapters chapters={await chaptersOf(u, id)} materials={await materialsOf(u, id)} href={(m) => `/class/view/${m}`} tick /></main></div>;
}
