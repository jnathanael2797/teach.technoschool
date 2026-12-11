import { requireRole } from "@/lib/auth";
import { createSchool } from "@/app/actions/people";
import { ActionForm, BookPicker } from "@/components/forms";
import { SchoolFields, allBooks } from "@/components/school";
export const metadata = { title: "Add a school" };
export default async function NewSchool() {
  await requireRole("super_admin");
  return (
    <>
      <p><a href="/schools">All schools</a></p><h1>Add a school</h1>
      <ActionForm action={createSchool} submit="Create school" reset>
        <SchoolFields />
        <fieldset><legend>Books for this school</legend><p className="muted">A school can have one series for every class, or different series for different classes.</p><BookPicker books={await allBooks()} selected={[]} /></fieldset>
        <label className="check"><input type="checkbox" name="send" defaultChecked /> Email the school its login now</label>
      </ActionForm>
    </>
  );
}
