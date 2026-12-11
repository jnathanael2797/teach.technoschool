import { requireRole } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { mailReady } from "@/lib/mail";
import { storageReady } from "@/lib/files";
import { when } from "@/lib/util";
import { saveSettings, testMail } from "@/app/actions/account";
import { ActionButton, ActionForm } from "@/components/forms";
export const metadata = { title: "Settings" };
export default async function Settings() {
  await requireRole("super_admin");
  const [coding, log] = await Promise.all([one("select value from settings where key='coding_url'"), q("select * from mail_log order by at desc limit 30")]);
  return (
    <>
      <h1>Settings</h1>
      <section><h2>Coding platform</h2><ActionForm action={saveSettings} submit="Save link"><label>Link to your coding platform<input name="coding_url" type="url" defaultValue={coding?.value} placeholder="https://" /><small>Teachers with a STEAM book see a button for it, in class mode too.</small></label></ActionForm></section>
      <section><h2>File storage</h2><p>{storageReady ? "Connected." : "Not connected. In Vercel, open Storage, create a private Blob store, connect it to this project and redeploy."}</p></section>
      <section><h2>Email</h2><p>{mailReady ? "Set up." : "Not set up. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in Vercel, then redeploy. Until then, share login links by copy or WhatsApp."}</p><ActionButton action={testMail} label="Send me a test email" className="btn" />
        {log.length > 0 && <table><thead><tr><th>To</th><th>Subject</th><th>Result</th><th>When</th></tr></thead><tbody>{log.map((m) => <tr key={m.id}><td>{m.to_email}</td><td>{m.subject}</td><td>{m.status === "sent" ? "Sent" : `Not sent: ${m.error}`}</td><td>{when(m.at)}</td></tr>)}</tbody></table>}</section>
    </>
  );
}
