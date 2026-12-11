import { getSession } from "@/lib/auth";
import { getResource } from "@/lib/access";
import { localUploads, readFileBody, temporaryUrl } from "@/lib/files";
import { fileType } from "@/lib/view";
export const maxDuration = 300;
// The type comes from this list, never from the upload, so an uploaded web page can't run here.
const MIME: Record<string, string> = { pdf: "application/pdf", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", ogg: "audio/ogg", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return new Response("Sign in first", { status: 401 });
  const r = await getResource(u, Number((await params).id));
  if (!r?.file_path) return new Response("Not found", { status: 404 });
  const dl = new URL(req.url).searchParams.has("dl"), type = fileType(r.file_name);
  if (dl ? !r.downloadable && u.role === "teacher" : type === "other" || type === "office") return new Response("Not available", { status: 403 });
  // Video goes straight from storage so that jumping around in it works.
  if (!dl && (type === "video" || type === "audio") && !localUploads) return new Response(null, { status: 302, headers: { Location: await temporaryUrl(r.file_path, 180), "Cache-Control": "no-store" } });
  const f = await readFileBody(r.file_path, req.headers.get("range"));
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, { status: f.status, headers: { ...f.headers, "Content-Type": (!dl && MIME[r.file_name.split(".").pop().toLowerCase()]) || "application/octet-stream", "Content-Disposition": `${dl ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(r.file_name)}`, "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'; sandbox", ...(localUploads ? { "Accept-Ranges": "bytes" } : {}) } });
}
