create table if not exists settings(key text primary key, value text not null);
create table if not exists schools(
  id serial primary key, name text not null, code text not null unique, city text not null default '',
  contact_name text not null default '', email text not null default '', phone text not null default '',
  user_limit int not null default 10 check (user_limit >= 0), valid_until date, active boolean not null default true,
  created_at timestamptz not null default now());
create table if not exists users(
  id serial primary key, role text not null check (role in ('super_admin','admin','school','teacher')),
  username text not null unique, name text not null, email text not null default '', phone text not null default '',
  school_id int references schools(id), pass_hash text, active boolean not null default true,
  all_books boolean not null default true, notices_read_at timestamptz not null default now(),
  last_login_at timestamptz, created_at timestamptz not null default now(),
  check ((role in ('school','teacher')) = (school_id is not null)));
create table if not exists series(
  id serial primary key, program text not null check (program in ('ICT','STEAM')), name text not null, note text not null default '',
  sort int not null default 0, unique(program,name));
create table if not exists books(
  id serial primary key, series_id int not null references series(id) on delete cascade, label text not null, grade int, sort int not null default 0,
  unique(series_id,label));
create table if not exists chapters(
  id serial primary key, book_id int not null references books(id) on delete cascade, unit text not null default '', title text not null, sort int not null default 0);
create index if not exists chapters_book on chapters(book_id);
create table if not exists resources(
  id serial primary key, book_id int not null references books(id) on delete cascade, chapter_id int references chapters(id) on delete set null,
  school_id int references schools(id), kind text not null, title text not null, source text not null check (source in ('file','link','quiz')),
  url text, file_path text, file_name text, mime text, size bigint, quiz jsonb,
  downloadable boolean not null default false, in_class boolean not null default true,
  created_by int references users(id) on delete set null, created_at timestamptz not null default now());
create index if not exists resources_book on resources(book_id);
create table if not exists school_books(school_id int references schools(id) on delete cascade, book_id int references books(id) on delete cascade, primary key(school_id,book_id));
create table if not exists teacher_books(user_id int references users(id) on delete cascade, book_id int references books(id) on delete cascade, primary key(user_id,book_id));
create table if not exists timetable(
  id serial primary key, user_id int not null references users(id) on delete cascade, day int check (day between 1 and 7), on_date date,
  starts time not null, ends time not null, class_name text not null, book_id int references books(id) on delete set null,
  chapter_id int references chapters(id) on delete set null, note text not null default '',
  check ((day is null) <> (on_date is null)), check (ends > starts));
create index if not exists timetable_user on timetable(user_id);
create table if not exists notices(
  id serial primary key, title text not null, body text not null default '', roles text[] not null, school_id int references schools(id) on delete cascade,
  book_id int references books(id) on delete cascade, created_by int references users(id) on delete set null, sender text not null, created_at timestamptz not null default now());
create table if not exists sessions(
  token_hash text primary key, user_id int not null references users(id) on delete cascade, board boolean not null default false,
  from_code boolean not null default false, expires_at timestamptz not null);
create table if not exists tokens(token_hash text primary key, user_id int not null references users(id) on delete cascade, expires_at timestamptz not null);
create table if not exists board_codes(code text primary key, user_id int not null unique references users(id) on delete cascade, expires_at timestamptz not null);
create table if not exists attempts(key text not null, at timestamptz not null default now());
create index if not exists attempts_key on attempts(key, at);
create table if not exists events(
  id bigserial primary key, user_id int not null references users(id) on delete cascade, school_id int, kind text not null,
  resource_id int references resources(id) on delete set null, book_id int references books(id) on delete set null, in_class boolean not null default false, at timestamptz not null default now());
create index if not exists events_school on events(school_id, at);
create index if not exists events_user on events(user_id, at);
create table if not exists progress(user_id int references users(id) on delete cascade, chapter_id int references chapters(id) on delete cascade, done_at timestamptz not null default now(), primary key(user_id,chapter_id));
create table if not exists mail_log(id serial primary key, to_email text not null, subject text not null, status text not null, error text not null default '', at timestamptz not null default now());
alter table users add column if not exists guide_hidden boolean not null default false;
