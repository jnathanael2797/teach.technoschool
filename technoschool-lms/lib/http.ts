/** A relative redirect after a form post, so it works on any domain. */
export const seeOther = (to: string) => new Response(null, { status: 303, headers: { Location: to } });
/** Refuses form posts that come from another website. */
export const sameSite = (r: Request) => { const s = r.headers.get("sec-fetch-site"); return !s || s === "same-origin" || s === "none"; };
