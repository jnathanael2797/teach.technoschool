import { checkPassword, clearTries, getSession, setBoard, tooMany } from "@/lib/auth";
import { one } from "@/lib/db";
import { sameSite, seeOther } from "@/lib/http";
export async function POST(r: Request) {
  const u = await getSession();
  if (!u?.board || u.from_code || !sameSite(r)) return seeOther("/");
  if (await tooMany(`exit:${u.id}`, 10)) return seeOther("/class/exit?wrong=wait");
  const { pass_hash } = (await one("select pass_hash from users where id=$1", [u.id]))!;
  if (!(await checkPassword(String((await r.formData()).get("password") ?? ""), pass_hash))) return seeOther("/class/exit?wrong=1");
  await clearTries(`exit:${u.id}`);
  await setBoard(false);
  return seeOther("/teach");
}
