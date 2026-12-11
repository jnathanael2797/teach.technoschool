import { notFound } from "next/navigation";
import { requireAny } from "@/lib/auth";
import { getResource } from "@/lib/access";
import { buildView } from "@/lib/view";
import { Viewer } from "@/components/viewer";
export const metadata = { title: "Material" };
export default async function View({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAny(), r = await getResource(u, Number((await params).id));
  if (!r) notFound();
  return <Viewer title={r.title} view={await buildView(u, r)} back={`${u.role === "teacher" || u.role === "school" ? "/library" : "/content/book"}/${r.book_id}`} />;
}
