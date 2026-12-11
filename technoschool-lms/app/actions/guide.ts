"use server";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { requireAny } from "@/lib/auth";
export async function setGuide(hidden: boolean) {
  const u = await requireAny();
  await q("update users set guide_hidden=$2 where id=$1", [u.id, hidden]);
  revalidatePath("/", "layout");
}
