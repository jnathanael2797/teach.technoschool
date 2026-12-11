import { createReadStream } from "node:fs";
import { stat, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { del, get, issueSignedToken, presignUrl } from "@vercel/blob";

export const localUploads = process.env.LOCAL_UPLOADS === "1" && !process.env.VERCEL;
export const storageReady = localUploads || Boolean(process.env.BLOB_READ_WRITE_TOKEN);
export const localPath = (p: string) => {
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), ".uploads");
  const full = path.resolve(root, p);
  if (!full.startsWith(root + path.sep)) throw new Error("Bad path");
  return full;
};

/** A temporary direct address for one stored file. Anyone holding it can read that file until it expires. */
export async function temporaryUrl(pathname: string, minutes: number) {
  const validUntil = Date.now() + minutes * 60_000;
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  return (await presignUrl(token, { operation: "get", pathname, access: "private", validUntil })).presignedUrl;
}
export async function readFileBody(pathname: string, range: string | null): Promise<{ body: ReadableStream; status: number; headers: Record<string, string> } | null> {
  if (localUploads) {
    const file = localPath(pathname);
    const { size } = await stat(file);
    const m = range && /^bytes=(\d+)-(\d*)$/.exec(range);
    const start = m ? +m[1] : 0, end = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    return {
      body: Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, status: m ? 206 : 200,
      headers: { "Content-Length": String(end - start + 1), ...(m ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) },
    };
  }
  const r = await get(pathname, { access: "private" });
  return r?.stream ? { body: r.stream, status: 200, headers: {} } : null;
}
export async function removeFile(pathname: string) {
  try {
    if (localUploads) await unlink(localPath(pathname));
    else await del(pathname);
  } catch (e) {
    console.error("Could not delete stored file", e);
  }
}
