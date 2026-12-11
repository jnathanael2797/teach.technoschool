import { requireAny } from "@/lib/auth";
import { changePassword, saveAccount } from "@/app/actions/account";
import { ActionForm } from "@/components/forms";
export const metadata = { title: "My account" };
export default async function Account() {
  const u = await requireAny();
  return (
    <>
      <h1>My account</h1><p className="lead">Your user ID is <b>{u.username}</b>.</p>
      <div className="cols"><div className="box"><h2>Details</h2><ActionForm action={saveAccount} submit="Save details"><label>Name<input name="name" defaultValue={u.name} required /></label><label>Email<input name="email" type="email" defaultValue={u.email} /></label><label>Phone<input name="phone" type="tel" defaultValue={u.phone} /></label></ActionForm></div>
        <div className="box"><h2>Password</h2><ActionForm action={changePassword} submit="Change password" reset><label>Current password<input name="old" type="password" autoComplete="current-password" required /></label><label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label><label>Type it again<input name="again" type="password" autoComplete="new-password" required /></label></ActionForm></div></div>
    </>
  );
}
