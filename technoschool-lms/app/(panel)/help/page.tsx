import { requireAny } from "@/lib/auth";
import { setGuide } from "@/app/actions/guide";
import type { Role } from "@/lib/const";
export const metadata = { title: "Help" };
type Topic = [question: string, steps: string[]];
const HELP: Record<Role, Topic[]> = {
  super_admin: [
    ["Add a new school", ["Go to Users and choose School.", "Type the school's name, contact person and email. The teacher limit starts at 10.", "Under Books, use “Give … to classes … to …” to add a series for a range of classes. Do it again for another series. Each book can also be chosen on its own.", "Press Create school. The login goes by email, or press Send invite with Gmail, Copy login or WhatsApp."]],
    ["Add a teacher for a school", ["Go to Users and choose Teacher.", "Pick the school and press Continue.", "Type the teacher's name and email. Leave “All books the school has” selected, or choose only some books.", "Press Add teacher and send the invite."]],
    ["Give a school more teacher places", ["Go to Schools and open the school.", "In Details and teacher limit, change Teacher limit.", "Press Save details. The school can add more teachers straight away."]],
    ["Upload books and materials", ["Go to Upload materials.", "Choose the series, then the class.", "Choose the chapter, or leave Whole book.", "Choose what kind of material it is, or let it decide from each file.", "Drag the files in, or press Choose files from computer. Check the titles, then press Upload. Keep the page open until every file says Added."]],
    ["Switch off a school or a person", ["Go to Users, find them, and press Switch off. They are signed out at once.", "Press Switch on to give access back. Switching off a teacher frees their place."]],
    ["A person didn't get their invite or forgot their password", ["Go to Users and find them.", "Press Send login mail or Get login link. A new link replaces the old one.", "People can also use Forgot password on the sign-in page if they have an email address saved."]],
  ],
  admin: [
    ["Upload books and materials", ["Go to Upload materials.", "Choose the series, then the class.", "Choose the chapter, or leave Whole book.", "Choose what kind of material it is, or let it decide from each file.", "Drag the files in, or press Choose files from computer. Check the titles, then press Upload. Keep the page open until every file says Added."]],
    ["Upload a video", ["Videos must be MP4 to play on every smartboard. Other formats get a warning.", "In ICT books a video is marked as a Computer based tutorial, in STEAM books as a Project video. Change it with the type box beside the file.", "Long videos are better as an unlisted YouTube link: use the YouTube or other link tab."]],
    ["Make a practice test", ["Open the book in Upload materials and choose the Practice test tab.", "Type the test name, each question and its options.", "Select the round button beside the correct answer, then press Save test. Teachers can run it on the smartboard."]],
    ["Change or delete a material", ["In Upload materials, open the book. The list on the right shows what is in it.", "Press Edit to change the title, chapter or type, or to hide it from the smartboard.", "To delete, open All books, then the series and the book, and press Delete next to the material."]],
    ["Change a book's chapter list", ["Open All books, then the series and the book.", "Open Edit the chapter list. Put one chapter on each line. Start a line with # for a unit heading.", "Press Save chapters."]],
  ],
  school: [
    ["Add a teacher", ["Go to Teachers.", "Type the teacher's name and email in Add a teacher.", "Leave “All books the school has” selected, or choose only the books they teach.", "Press Add teacher. The invite goes by email, or use the Gmail, Copy login or WhatsApp button."]],
    ["Add many teachers at once", ["Go to Teachers and open Add several teachers at once.", "Type one teacher on each line: name, email, phone.", "Press Add all. Everyone gets the school's books, which you can change for each teacher later."]],
    ["Change a teacher's books", ["Go to Teachers and press the teacher's name.", "Under Books, choose “Only the books I choose” and select them.", "Press Save changes."]],
    ["A teacher has left", ["Go to Teachers, press their name, and press Switch off.", "Their place is now free for a new teacher."]],
    ["You need more teacher places", ["Go to Teachers and open Ask for more teacher places.", "Type how many more you need and press Send request. TechnoSchool will raise your limit."]],
    ["See how teachers use TechnoSchool", ["Overview shows, for each teacher, materials opened, classes started and chapters taught in the last 30 days.", "Press a teacher's name to see what they opened and their progress in each book."]],
  ],
  teacher: [
    ["Teach a class on the smartboard", ["On the smartboard, open the TechnoSchool website and sign in. Tick “This is a classroom smartboard”.", "Or, to keep your password private: on your phone press Get a class code on Today, then on the smartboard choose Use a class code and type the six numbers.", "Choose the book and the material. Press Full screen for a bigger view, and Pen to write on it.", "Class mode shows only teaching materials: no names, timetable or notices.", "Press End class when you finish."]],
    ["Make your timetable", ["Go to Timetable.", "Type the class, such as 5 A, choose the days, start time and end time, and the book.", "Press Add to timetable. Each day, Today shows your classes with a Start class button that opens the right book."]],
    ["Get reminders before class", ["On Timetable, press Download calendar file and open it on your phone. Your phone reminds you 10 minutes before each class.", "Or press Turn on reminders on this device to get them while TechnoSchool is open."]],
    ["Find a chapter or material quickly", ["Go to My books and type a word in the search box, such as Scratch or Excel.", "Press a result to open it."]],
    ["Keep track of what you've taught", ["In a book, tick Taught beside each chapter when you finish it. You can do it on the smartboard too.", "My books shows how many chapters of each book you've taught."]],
    ["Forgot your password", ["On the sign-in page press Forgot password and type your user ID. A link arrives by email.", "No email? Ask your school to send you a new login link."]],
  ],
};
export default async function Help() {
  const u = await requireAny();
  return (
    <>
      <h1>Help</h1>
      <p className="lead">Short steps for the things you do most. Press a question to open it.</p>
      <div className="help">{HELP[u.role].map(([title, steps], i) => (
        <details key={title} open={i === 0}><summary>{title}</summary><ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol></details>
      ))}</div>
      <p className="muted">Still stuck? Contact TechnoSchool support and say which page you were on.</p>
      <form action={setGuide.bind(null, false)}><button className="link">Show the getting-started list on my home page again</button></form>
    </>
  );
}
