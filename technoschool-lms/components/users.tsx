const TILES: [string, string, string][] = [
  ["staff", "TechnoSchool admin", "Your own team: uploads books and materials, or manages everything as a super admin"],
  ["school", "School", "A new school with its books, teacher limit and a school login"],
  ["teacher", "Teacher", "A teacher at a school you have already created"],
];
export function CreateTiles({ current }: { current?: string }) {
  return (
    <div className="create">{TILES.map(([k, t, d]) => (
      <a key={k} href={`/users/new?type=${k}`} aria-current={current === k ? "page" : undefined} className={`k-${k}`}><b>{t}</b><span>{d}</span></a>
    ))}</div>
  );
}
