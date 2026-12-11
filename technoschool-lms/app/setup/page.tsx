import { redirect } from "next/navigation";
import { hasDb, q } from "@/lib/db";
import { setup } from "@/app/actions/account";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/gate";
import { Password } from "@/components/password";
export const metadata = { title: "Set up" };
export default async function Setup() {
  if (!hasDb) return <Gate title="Almost ready: connect the database"><p>In Vercel, open this project, go to Storage, choose Neon (Postgres) and connect it. Then redeploy and come back to this page.</p></Gate>;
  if ((await q("select 1 from users where role='super_admin'")).length) redirect("/login");
  return (
    <Gate title="Create the first super admin">
      <ActionForm action={setup} submit="Create account" go>
        <label>Setup key<Password name="key"  required /><small>The SETUP_KEY value from your Vercel project</small></label>
        <label>Your name<input name="name" autoComplete="name" required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" /></label>
        <label>User ID<input name="username" autoCapitalize="none" required /></label>
        <label>Password<Password name="password"  autoComplete="new-password" minLength={8} required /></label>
      </ActionForm>
    </Gate>
  );
}
