import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { HOME } from "@/lib/const";
export default async function Home() { const u = await getSession(); redirect(!u ? "/login" : u.board ? "/class" : HOME[u.role]); }
