import { notFound } from "next/navigation";
import { requireClass } from "@/lib/auth";
import { getResource } from "@/lib/access";
import { buildView } from "@/lib/view";
import { Viewer } from "@/components/viewer";
export const metadata = { title: "Class" };
export default async function ClassView({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireClass(), r = await getResource(u, Number((await params).id));
  if (!r) notFound();
  return <Viewer title={r.title} view={await buildView(u, r)} back={`/class/${r.book_id}`} />;
}
