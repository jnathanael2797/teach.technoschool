/** Class mode shows no names, notices or timetable. */
export function ClassBar({ back }: { back?: string }) {
  return <header className="classbar"><img src="/logo.png" alt="TechnoSchool" width={220} height={37} /><div className="row">{back && <a className="btn big" href={back}>All books</a>}<a className="btn big" href="/class/exit">End class</a></div></header>;
}
