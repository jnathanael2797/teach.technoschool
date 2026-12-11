import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { login } from "@/app/actions/account";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/gate";
import { Password } from "@/components/password";
export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ id?: string; ready?: string }> }) {
  if (await getSession()) redirect("/");
  const p = await searchParams;
  return (
    <Gate title="Sign in">
      {p.ready && <div className="msg good">Your password is saved. Sign in to start.</div>}
      <ActionForm action={login} submit="Sign in" go>
        <label>User ID<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={p.id} required /></label>
        <label>Password<Password name="password"  autoComplete="current-password" required /></label>
        <label className="check"><input type="checkbox" name="board" /> This is a classroom smartboard (show teaching materials only)</label>
      </ActionForm>
      <p className="row"><a href="/board">Use a class code</a><a href="/forgot">Forgot password</a></p>
    </Gate>
  );
}
