import type { Row } from "./db";
import { q } from "./db";
import type { User } from "./auth";
import type { View } from "@/components/viewer";
import { localUploads, temporaryUrl } from "./files";

export const fileType = (name: string): "pdf" | "video" | "audio" | "image" | "office" | "other" => {
  const e = name.split(".").pop()!.toLowerCase();
  return e === "pdf" ? "pdf" : ["mp4", "webm", "m4v", "mov"].includes(e) ? "video" : ["mp3", "wav", "m4a", "ogg"].includes(e) ? "audio"
    : ["png", "jpg", "jpeg", "gif", "webp"].includes(e) ? "image" : ["ppt", "pptx", "ppsx", "doc", "docx", "xls", "xlsx"].includes(e) ? "office" : "other";
};
export function embed(url: string): string | null {
  try {
    const u = new URL(url), h = u.hostname.replace(/^(www|m)\./, "");
    const yt = h === "youtu.be" ? u.pathname.slice(1) : h === "youtube.com" ? u.searchParams.get("v") ?? /^\/(?:embed|shorts|live)\/([\w-]+)/.exec(u.pathname)?.[1] : null;
    if (yt && /^[\w-]+$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0`;
    const vm = h === "vimeo.com" && /^\/(\d+)(?:\/(\w+))?/.exec(u.pathname);
    if (vm) return `https://player.vimeo.com/video/${vm[1]}${vm[2] ? `?h=${vm[2]}` : ""}`;
    const gd = h === "drive.google.com" && /^\/file\/d\/([\w-]+)/.exec(u.pathname);
    if (gd) return `https://drive.google.com/file/d/${gd[1]}/preview`;
    const gs = h === "docs.google.com" && /^\/presentation\/d\/([\w-]+)/.exec(u.pathname);
    if (gs) return `https://docs.google.com/presentation/d/${gs[1]}/embed`;
  } catch { /* not a link */ }
  return null;
}
export async function buildView(u: User, r: Row): Promise<View> {
  if (u.role === "teacher") await q("insert into events(user_id,school_id,kind,resource_id,book_id,in_class) values($1,$2,'open',$3,$4,$5)", [u.id, u.school_id, r.id, r.book_id, u.board]);
  if (r.source === "quiz") return { type: "quiz", quiz: r.quiz };
  if (r.source === "link") { const e = embed(r.url); return e ? { type: "frame", src: e } : { type: "open", src: r.url }; }
  const type = fileType(r.file_name), src = `/api/file/${r.id}`, download = r.downloadable ? `${src}?dl=1` : undefined;
  if (type === "office") {
    // Microsoft's viewer fetches the file itself, so it gets an address that stops working after 20 minutes.
    if (localUploads) return { type: "file", download };
    return { type: "frame", src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(await temporaryUrl(r.file_path, 20))}`, download };
  }
  return type === "other" ? { type: "file", download } : { type, src, download };
}
