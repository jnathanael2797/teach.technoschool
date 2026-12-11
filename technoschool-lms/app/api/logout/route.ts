import { endSession } from "@/lib/auth";
import { sameSite, seeOther } from "@/lib/http";
export async function POST(r: Request) { if (sameSite(r)) await endSession(); return seeOther(new URL(r.url).searchParams.get("to") === "board" ? "/board" : "/login"); }
