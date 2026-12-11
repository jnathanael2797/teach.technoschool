import { TZ } from "./const";
export const when = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Never";
export const day = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "No end date";
/** Today in India: date, weekday (Monday = 1) and "HH:MM". */
export function nowIST() {
  const t = new Date(Date.now() + 5.5 * 3600_000);
  return { date: t.toISOString().slice(0, 10), dow: t.getUTCDay() || 7, time: t.toISOString().slice(11, 16) };
}
export const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
export const size = (n: number | null) => (!n ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
