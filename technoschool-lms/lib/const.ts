export type Role = "super_admin" | "admin" | "school" | "teacher";
export const ROLE_NAME: Record<Role, string> = { super_admin: "Super admin", admin: "Content admin", school: "School", teacher: "Teacher" };
export const HOME: Record<Role, string> = { super_admin: "/overview", admin: "/content/upload", school: "/school", teacher: "/teach" };
export const KINDS: Record<string, string> = {
  ebook: "E-book", ppt: "Presentation", aid: "Teaching aid", cbt: "Computer based tutorial", template: "Practice template",
  worksheet: "Worksheet", test: "Practice test", video: "Project video", code: "Coding activity", guide: "Teacher guide",
};
export const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const TZ = "Asia/Kolkata";
export type Question = { q: string; options: string[]; answer: number };
export type Share = { name: string; username: string; link: string; email: string; mail: "sent" | "failed" | "off" | "skipped" | "none" };
export type Result = { ok?: string; error?: string; shares?: Share[]; code?: string };
