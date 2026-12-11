import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CodePad } from "@/components/teach";
import { Gate } from "@/components/gate";
export const metadata = { title: "Class code" };
export default async function Board() {
  if ((await getSession())?.board) redirect("/class");
  return <Gate title="Enter your class code"><p>Get a code from the TechnoSchool home page on your phone or computer.</p><CodePad /><p><a href="/login">Sign in with a user ID</a></p></Gate>;
}
