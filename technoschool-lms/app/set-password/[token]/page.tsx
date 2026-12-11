import { one } from "@/lib/db";
import { sha } from "@/lib/auth";
import { setPassword } from "@/app/actions/account";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/gate";
import { Password } from "@/components/password";
export const metadata = { title: "Choose a password", referrer: "no-referrer" as const };
export default async function SetPassword({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const u = await one("select u.username,u.name from tokens t join users u on u.id=t.user_id where t.token_hash=$1 and t.expires_at>now()", [sha(token)]);
  if (!u) return <Gate title="This link no longer works"><p>It has been used or has expired. Ask your school or TechnoSchool for a new one.</p><a className="btn" href="/login">Go to sign in</a></Gate>;
  return (
    <Gate title={`Welcome, ${u.name}`}>
      <p>Your user ID is <b>{u.username}</b>. Choose a password to go with it.</p>
      <ActionForm action={setPassword.bind(null, token)} submit="Save password">
        <input type="hidden" name="username" autoComplete="username" value={u.username} readOnly />
        <label>Password<Password name="password"  autoComplete="new-password" minLength={8} required /><small>At least 8 characters</small></label>
        <label>Type it again<Password name="again"  autoComplete="new-password" required /></label>
      </ActionForm>
    </Gate>
  );
}
