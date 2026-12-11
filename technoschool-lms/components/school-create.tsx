import { createSchool } from "@/app/actions/people";
import { ActionForm, BookPicker } from "./forms";
import { SchoolFields, allBooks } from "./school";
export async function SchoolCreateForm() {
  return (
    <ActionForm action={createSchool} submit="Create school" reset>
      <SchoolFields />
      <fieldset><legend>Books for this school</legend><p className="muted">A school can have one series for every class, or different series for different classes.</p><BookPicker books={await allBooks()} selected={[]} /></fieldset>
      <label className="check"><input type="checkbox" name="send" defaultChecked /> Email the school its login now</label>
    </ActionForm>
  );
}
