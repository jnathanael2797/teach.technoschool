import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession } from "@/lib/auth";
import { localPath, localUploads } from "@/lib/files";
async function uploader(pathname: string) {
  const u = await getSession();
  if (!u || u.board || u.role === "teacher" || !pathname.startsWith(`uploads/${u.id}/`) || pathname.includes("..")) throw new Error("Not allowed");
}
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as HandleUploadBody;
    return Response.json(await handleUpload({ body, request, onBeforeGenerateToken: async (pathname) => { await uploader(pathname); return { addRandomSuffix: true, maximumSizeInBytes: 2 * 1024 ** 3 }; } }));
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
/** Only on your own computer, with LOCAL_UPLOADS=1. */
export async function PUT(request: Request) {
  if (!localUploads) return new Response("Not available", { status: 404 });
  const p = new URL(request.url).searchParams.get("path") ?? "";
  try { await uploader(p); } catch { return new Response("Not allowed", { status: 403 }); }
  const file = localPath(p);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(request.body as never), createWriteStream(file));
  return new Response("ok");
}
