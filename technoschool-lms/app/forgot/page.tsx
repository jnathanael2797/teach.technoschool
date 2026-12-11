import { forgot } from "@/app/actions/account";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/gate";
export const metadata = { title: "Forgot password" };
export default function Forgot() {
  return <Gate title="Get a new password link"><ActionForm action={forgot} submit="Email me a link"><label>User ID<input name="username" autoCapitalize="none" required /></label></ActionForm><p><a href="/login">Back to sign in</a></p></Gate>;
}
