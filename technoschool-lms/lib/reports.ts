import { q } from "./db";

export type Filters = { days: number; school: number | null; series: number | null };
export function readFilters(p: { days?: string; school?: string; series?: string }): Filters {
  const days = [7, 30, 90, 365].includes(Number(p.days)) ? Number(p.days) : 30;
  return { days, school: Number(p.school) || null, series: Number(p.series) || null };
}
// $1 days, $2 school, $3 series
const P = (f: Filters) => [f.days, f.school, f.series];
const OPEN = "e.kind='open' and ($3::int is null or e.book_id in (select id from books where series_id=$3))";

export const schoolRows = (f: Filters) => q(`select s.id,s.name,s.city,s.user_limit,
    (select count(*) from users where school_id=s.id and role='teacher' and active) teachers,
    count(distinct e.user_id) filter (where u.role='teacher') active,
    count(e.id) filter (where ${OPEN}) opens, count(e.id) filter (where e.kind='class') classes, max(e.at) last
  from schools s left join events e on e.school_id=s.id and e.at>now()-make_interval(days=>$1::int) left join users u on u.id=e.user_id
  where s.active and ($2::int is null or s.id=$2) group by s.id order by opens desc, s.name`, P(f));

export const teacherRows = (f: Filters) => q(`select u.id,u.name,u.username,s.name school,u.last_login_at,
    count(e.id) filter (where ${OPEN}) opens, count(e.id) filter (where e.kind='class') classes,
    (select count(*) from progress p join chapters c on c.id=p.chapter_id join books b on b.id=c.book_id where p.user_id=u.id and ($3::int is null or b.series_id=$3)) chapters
  from users u join schools s on s.id=u.school_id left join events e on e.user_id=u.id and e.at>now()-make_interval(days=>$1::int)
  where u.role='teacher' and u.active and s.active and ($2::int is null or u.school_id=$2) group by u.id,s.name order by opens desc, u.name limit 200`, P(f));

export const materialRows = (f: Filters) => q(`select r.id,r.title,r.kind,b.label,se.name series,count(*) opens,count(distinct e.user_id) teachers
  from events e join resources r on r.id=e.resource_id join books b on b.id=r.book_id join series se on se.id=b.series_id
  where e.kind='open' and e.at>now()-make_interval(days=>$1::int) and ($2::int is null or e.school_id=$2) and ($3::int is null or b.series_id=$3)
  group by r.id,b.id,se.id order by opens desc limit 20`, P(f));

export const unused = (f: Filters) => q(`select r.id,r.title,r.kind,b.label,se.name series,r.created_at from resources r join books b on b.id=r.book_id join series se on se.id=b.series_id
  where r.school_id is null and ($3::int is null or b.series_id=$3)
    and not exists(select 1 from events e where e.resource_id=r.id and e.at>now()-make_interval(days=>$1::int) and ($2::int is null or e.school_id=$2))
  order by r.created_at limit 200`, P(f));

export const gaps = (f: Filters) => q(`select se.id,se.name,se.program,count(distinct b.id) books,
    count(distinct b.id) filter (where exists(select 1 from resources r where r.book_id=b.id and r.school_id is null)) books_ready,
    count(c.id) chapters, count(c.id) filter (where exists(select 1 from resources r where r.chapter_id=c.id and r.school_id is null)) chapters_ready,
    count(distinct b.id) filter (where exists(select 1 from resources r where r.book_id=b.id and r.kind='ebook' and r.school_id is null)) ebooks
  from series se join books b on b.series_id=se.id left join chapters c on c.book_id=b.id
  where ($3::int is null or se.id=$3) and $1::int > 0 and ($2::int is null or $2::int > 0) group by se.id order by se.program,se.sort`, P(f));

export const daily = (f: Filters) => q<{ day: string; n: number }>(`select d::date::text as day, count(e.id) as n
  from generate_series((now() at time zone 'Asia/Kolkata')::date-(least($1::int,90)-1),(now() at time zone 'Asia/Kolkata')::date,interval '1 day') d
  left join events e on ${OPEN} and ($2::int is null or e.school_id=$2) and (e.at at time zone 'Asia/Kolkata')::date=d::date group by d order by d`, P(f));

export const totals = async (f: Filters) => (await q(`select count(*) filter (where ${OPEN}) opens, count(*) filter (where e.kind='class') classes,
    count(distinct e.user_id) filter (where u.role='teacher') teachers, count(distinct e.school_id) schools
  from events e join users u on u.id=e.user_id where e.at>now()-make_interval(days=>$1::int) and ($2::int is null or e.school_id=$2)`, P(f)))[0];
