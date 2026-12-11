import nodemailer from "nodemailer";
import { q } from "./db";
import { appUrl, passwordLink } from "./auth";
import type { Share } from "./const";

export const mailReady = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendMail(to: string, subject: string, lines: string[], button?: { label: string; url: string }): Promise<"sent" | "failed" | "off"> {
  let status: "sent" | "failed" | "off" = "off", error = "";
  if (mailReady) {
    try {
      const port = Number(process.env.SMTP_PORT || 465);
      const t = nodemailer.createTransport({
        host: process.env.SMTP_HOST, port, secure: port === 465, connectionTimeout: 10_000, greetingTimeout: 10_000,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await t.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject,
        text: [...lines, button ? `${button.label}: ${button.url}` : "", "TechnoSchool"].join("\n\n"),
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#22312f;font-size:16px;line-height:1.5">
          <img src="${await appUrl()}/logo.png" alt="TechnoSchool" width="220" style="margin:16px 0">
          ${lines.map((l) => `<p>${esc(l).replace(/\n/g, "<br>")}</p>`).join("")}
          ${button ? `<p style="margin:28px 0"><a href="${esc(button.url)}" style="background:#0b756e;color:#fff;padding:13px 22px;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p>` : ""}
        </div>`,
      });
      status = "sent";
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message.slice(0, 300) : "Unknown error";
    }
  } else error = "Email is not set up yet";
  await q("insert into mail_log(to_email,subject,status,error) values($1,$2,$3,$4)", [to, subject, status, error]);
  return status;
}

/** Makes the login link for a person and, if asked, emails it. */
export async function invite(u: { id: number; name: string; username: string; email: string; role: string; school_name?: string | null }, send: boolean): Promise<Share> {
  const link = await passwordLink(u.id);
  const what = u.role === "school"
    ? "Your school's TechnoSchool account is ready. From it you can add your teachers, choose their books and follow how the materials are used."
    : u.role === "teacher"
      ? `${u.school_name ?? "Your school"} now has TechnoSchool, and your teacher account is ready. Your e-books, presentations and tutorials are inside, ready to open on the classroom smartboard.`
      : "Your TechnoSchool staff account is ready.";
  const mail = !u.email ? "none" : !send ? "skipped"
    : await sendMail(u.email, "Your TechnoSchool login", [`Dear ${u.name},`, what, `Your user ID: ${u.username}`, "Choose your password with the button below. The link works once and is valid for 7 days."], { label: "Choose my password", url: link });
  return { name: u.name, username: u.username, email: u.email, link, mail };
}
