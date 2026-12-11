import { requireClass } from "@/lib/auth";
import { Gate } from "@/components/gate";
import { Password } from "@/components/password";
export const metadata = { title: "End class" };
export default async function Exit({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  const u = await requireClass(), { wrong } = await searchParams;
  return (
    <Gate title="End this class?">
      {!u.from_code && <form className="form" action="/api/class/exit" method="post">{wrong && <div className="msg bad" role="alert">{wrong === "wait" ? "Too many tries. Wait 15 minutes, or sign out." : "That password isn't right."}</div>}<label>Your password<Password name="password"  autoComplete="off" required /></label><button className="btn primary">Go to my home page</button></form>}
      <form action="/api/logout?to=board" method="post"><button className={u.from_code ? "btn primary" : "btn"}>{u.from_code ? "End class" : "Sign out of this device"}</button></form>
      <p><a href="/class">Keep teaching</a></p>
    </Gate>
  );
}
