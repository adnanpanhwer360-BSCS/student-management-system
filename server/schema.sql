-- BIG DREAM Student Management System: tables, rules and security
create schema if not exists app;
revoke all on schema app from public;
create role sms_user nologin nobypassrls;
grant sms_user to current_user with inherit false, set true;
grant usage on schema app, public to sms_user;
alter default privileges in schema app revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public;

create function app.today() returns date language sql stable as $$ select (now() at time zone 'Asia/Karachi')::date $$;
create function app.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create function app.problem(text) returns void language plpgsql as $$ begin raise exception '%', $1 using errcode = 'P0001'; end $$;

-- ---------- tables ----------
create table profiles (
  id uuid primary key default gen_random_uuid(),
  user_no integer generated always as identity unique,
  role text not null check (role in ('hod', 'teacher', 'student')),
  username text not null check (username <> '' and length(username) <= 150),
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 150),
  first_name text not null check (length(first_name) between 1 and 150),
  last_name text not null check (length(last_name) between 1 and 150),
  photo_path text not null default '',
  last_login timestamptz,
  created_at timestamptz not null default now()
);
create unique index profiles_username on profiles (lower(username));
create unique index profiles_email on profiles (lower(email));

create table courses (
  id integer generated always as identity primary key,
  name text not null check (length(name) between 1 and 255)
);
create unique index courses_name on courses (lower(name));

create table session_years (
  id integer generated always as identity primary key,
  start_date date not null,
  end_date date not null,
  constraint session_order check (end_date > start_date),
  constraint session_same unique (start_date, end_date)
);

create table teachers (
  profile_id uuid primary key references profiles on delete cascade,
  address text not null default ''
);

create table students (
  id integer generated always as identity primary key,
  profile_id uuid not null unique references profiles on delete cascade,
  gender text not null check (gender in ('Male', 'Female')),
  address text not null default '',
  course_id integer references courses on delete set null,
  session_id integer not null constraint session_in_use references session_years on delete restrict,
  semester text not null default '' check (length(semester) <= 30)
);
create index on students (course_id);
create index on students (session_id);

-- Every change of a student's semester (Promote Students, or Edit Student)
create table semester_changes (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  from_semester text not null,
  to_semester text not null,
  changed_at timestamptz not null default now(),
  promotion uuid -- the students of one Promote Students action have the same number, so the action can be undone
);
create index on semester_changes (student_id);

create table subjects (
  id integer generated always as identity primary key,
  name text not null check (length(name) between 1 and 255),
  course_id integer not null references courses on delete cascade,
  teacher_id uuid not null references profiles on delete cascade,
  semester text not null default '' check (length(semester) <= 30),
  credit_hours smallint not null default 3 constraint subject_credits check (credit_hours between 1 and 6) -- used for the GPA
);
create unique index subjects_same on subjects (lower(name), course_id, semester);
create index on subjects (course_id);
create index on subjects (teacher_id);

create table attendance (
  id integer generated always as identity primary key,
  subject_id integer not null references subjects on delete cascade,
  session_id integer not null references session_years on delete cascade,
  date date not null,
  constraint attendance_same unique (subject_id, session_id, date)
);
create index on attendance (session_id);

create table attendance_reports (
  id integer generated always as identity primary key,
  attendance_id integer not null references attendance on delete cascade,
  student_id integer not null references students on delete cascade,
  present boolean not null,
  unique (attendance_id, student_id)
);
create index on attendance_reports (student_id);

create table student_leaves (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  start_date date not null,
  end_date date,
  reason text not null check (length(reason) between 1 and 5000),
  status smallint not null default 0 check (status in (0, 1, 2)),
  created_at timestamptz not null default now(),
  constraint leave_order check (end_date is null or end_date >= start_date)
);
create index on student_leaves (student_id);

create table student_feedback (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  feedback text not null check (length(feedback) between 1 and 2000),
  reply text not null default '' check (length(reply) <= 2000),
  created_at timestamptz not null default now()
);
create index on student_feedback (student_id);
create table teacher_feedback (
  id integer generated always as identity primary key,
  teacher_id uuid not null references profiles on delete cascade,
  feedback text not null check (length(feedback) between 1 and 2000),
  reply text not null default '' check (length(reply) <= 2000),
  created_at timestamptz not null default now()
);
create index on teacher_feedback (teacher_id);

create table result_rules (
  subject_id integer primary key references subjects on delete cascade,
  max_assignment double precision not null default 100 check (max_assignment > 0 and max_assignment <= 1000),
  max_exam double precision not null default 100 check (max_exam > 0 and max_exam <= 1000),
  pass_percent double precision not null default 40 check (pass_percent between 0 and 100),
  pass_on text not null default 'exam' check (pass_on in ('exam', 'total')),
  grade_scale jsonb not null check (jsonb_typeof(grade_scale) = 'array' and jsonb_array_length(grade_scale) between 1 and 30)
);

create table student_results (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  subject_id integer not null references subjects on delete cascade,
  assignment_marks double precision not null check (assignment_marks >= 0),
  exam_marks double precision not null check (exam_marks >= 0),
  unique (student_id, subject_id)
);
create index on student_results (subject_id);

create table student_fees (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  fee_period date not null default app.today(), -- from the time of monthly fees; now only the day when the fee was added
  fee_type text not null check (fee_type in ('Semester', 'Exam', 'Admission', 'Annual', 'Transport', 'Other')),
  semester text not null constraint fee_semester check (length(semester) between 1 and 30),
  total_fee numeric(10, 2) not null default 0 check (total_fee >= 0),
  paid_fee numeric(10, 2) not null default 0 check (paid_fee >= 0),
  due_date date,
  paid_date date,
  updated_at timestamptz not null default now(),
  constraint fee_paid check (paid_fee <= total_fee)
);
-- One fee of each type for one student in one semester
create unique index fee_same on student_fees (student_id, lower(semester), fee_type);

create table announcements (
  id integer generated always as identity primary key,
  title text not null check (length(title) between 1 and 255),
  message text not null check (length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table announcement_reads (
  user_id uuid not null references profiles on delete cascade,
  announcement_id integer not null references announcements on delete cascade,
  primary key (user_id, announcement_id)
);
create index on announcement_reads (announcement_id);

create table messages (
  id integer generated always as identity primary key,
  sender_id uuid not null references profiles on delete cascade,
  receiver_id uuid not null references profiles on delete cascade,
  body text not null default '' check (length(body) <= 1000),
  attachment_path text not null default '',
  attachment_name text not null default '' check (length(attachment_name) <= 200),
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id),
  check (body <> '' or attachment_path <> '')
);
create index on messages (sender_id, receiver_id);
create index on messages (receiver_id, is_read);

-- Passwords and sign-ins. No website user can read these.
create table app.passwords (profile_id uuid primary key references profiles on delete cascade, hash text not null);
create table app.sessions (
  token_hash text primary key,
  profile_id uuid not null references profiles on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);
create index on app.sessions (profile_id);
create table app.attempts (email text not null, ip text not null, at timestamptz not null default now());
create index on app.attempts (email, at);

-- Changes that were already saved. If the internet stops halfway and the browser sends a change again, it is not saved twice.
create table app.done (op uuid not null, profile_id uuid not null references profiles on delete cascade, result text, at timestamptz not null default now(), primary key (op, profile_id));
create index on app.done (profile_id);
create index on app.done (at);
alter table app.done enable row level security;

-- ---------- who is asking ----------
create function app.role() returns text language sql stable security definer set search_path = public as
  $$ select role from profiles where id = app.uid() $$;
create function app.student_id() returns integer language sql stable security definer set search_path = public as
  $$ select id from students where profile_id = app.uid() $$;
create function app.my_subjects() returns setof integer language sql stable security definer set search_path = public as
  $$ select id from subjects where teacher_id = app.uid() $$;
-- A teacher's students: in the course and semester of one of their subjects, or already marked in one of their subjects
create function app.my_students() returns setof integer language sql stable security definer set search_path = public as $$
  select s.id from students s where (s.course_id, s.semester) in (select course_id, semester from subjects where teacher_id = app.uid() and semester <> '')
  union select r.student_id from attendance_reports r join attendance a on a.id = r.attendance_id join subjects b on b.id = a.subject_id where b.teacher_id = app.uid()
  union select r.student_id from student_results r join subjects b on b.id = r.subject_id where b.teacher_id = app.uid()
$$;
create function app.my_days() returns setof integer language sql stable security definer set search_path = public as $$
  select a.id from attendance a join subjects b on b.id = a.subject_id where b.teacher_id = app.uid()
  union select a.id from attendance a join students s on s.session_id = a.session_id join subjects b on b.id = a.subject_id and b.course_id = s.course_id where s.profile_id = app.uid()
  -- and the old classes of a student who changed course or session
  union select a.id from attendance a where (a.subject_id, a.session_id) in (
    select o.subject_id, o.session_id from attendance o join attendance_reports r on r.attendance_id = o.id join students s on s.id = r.student_id where s.profile_id = app.uid())
$$;

-- Is this student in the class of this subject: same course and same semester?
-- With a date it is also true when the student was in that semester on that date and moved up in the last 30 days,
-- because a phone without internet can send its saved attendance a little later.
create function app.in_class(kid integer, subject integer, day date) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s join subjects b on b.course_id = s.course_id
    where s.id = kid and b.id = subject and b.semester <> '' and (s.semester = b.semester or b.semester = (
      select c.from_semester from semester_changes c
      where c.student_id = s.id and (c.changed_at at time zone 'Asia/Karachi')::date >= day and c.changed_at > now() - interval '30 days' order by c.id limit 1)))
$$;
create function app.next_semester(semester text) returns text language sql immutable as $$
  select case when semester ~ '^Semester [1-7]$' then 'Semester ' || (right(semester, 1)::integer + 1) when semester = 'Semester 8' then 'Graduated' end
$$;

-- ---------- row level security ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    execute format('grant select on public.%I to sms_user', t);
  end loop;
end $$;
alter table app.passwords enable row level security;
alter table app.sessions enable row level security;
alter table app.attempts enable row level security;

-- only the columns that the site may write
grant insert (name), update (name), delete on courses to sms_user;
grant insert (start_date, end_date), update (start_date, end_date), delete on session_years to sms_user;
grant insert (name, course_id, teacher_id, semester, credit_hours), update (name, course_id, teacher_id, semester, credit_hours), delete on subjects to sms_user;
grant insert (subject_id, session_id, date), delete on attendance to sms_user;
grant insert (attendance_id, student_id, present), update (attendance_id, student_id, present) on attendance_reports to sms_user;
grant insert (student_id, start_date, end_date, reason), update (status), delete on student_leaves to sms_user;
grant insert (student_id, feedback), update (reply) on student_feedback to sms_user;
grant insert (teacher_id, feedback), update (reply) on teacher_feedback to sms_user;
grant insert (subject_id, max_assignment, max_exam, pass_percent, pass_on, grade_scale), update (subject_id, max_assignment, max_exam, pass_percent, pass_on, grade_scale) on result_rules to sms_user;
grant insert (student_id, subject_id, assignment_marks, exam_marks), update (student_id, subject_id, assignment_marks, exam_marks) on student_results to sms_user;
grant insert (student_id, fee_period, fee_type, semester, total_fee, paid_fee, due_date, paid_date), update (student_id, fee_period, fee_type, semester, total_fee, paid_fee, due_date, paid_date), delete on student_fees to sms_user;
grant insert (title, message), update (title, message), delete on announcements to sms_user;
grant insert (user_id, announcement_id), update (user_id, announcement_id) on announcement_reads to sms_user;
grant insert (sender_id, receiver_id, body, attachment_path, attachment_name), update (is_read) on messages to sms_user;

-- "(select ...)" makes Postgres ask the question once, not once per row
create policy read on profiles for select to sms_user using (id = (select app.uid()) or (select app.role()) = 'hod');
create policy read on teachers for select to sms_user using (profile_id = (select app.uid()) or (select app.role()) = 'hod');
create policy read on students for select to sms_user using (profile_id = (select app.uid()) or (select app.role()) = 'hod' or ((select app.role()) = 'teacher' and id in (select app.my_students())));

do $$ declare t text; begin
  foreach t in array array['courses', 'session_years', 'subjects', 'announcements'] loop
    execute format('create policy read on %I for select to sms_user using ((select app.role()) is not null)', t);
    execute format('create policy hod on %I for all to sms_user using ((select app.role()) = ''hod'') with check ((select app.role()) = ''hod'')', t);
  end loop;
end $$;
create policy read on semester_changes for select to sms_user using ((select app.role()) = 'hod');
create policy hod on student_fees for all to sms_user using ((select app.role()) = 'hod') with check ((select app.role()) = 'hod');
create policy own on student_fees for select to sms_user using (student_id = (select app.student_id()));

create policy read on attendance for select to sms_user using (
  (select app.role()) = 'hod' or subject_id in (select app.my_subjects()) or id in (select app.my_days()));
create policy add on attendance for insert to sms_user with check (subject_id in (select app.my_subjects()));
create policy remove on attendance for delete to sms_user using (subject_id in (select app.my_subjects()));
create policy read on attendance_reports for select to sms_user using (
  (select app.role()) = 'hod' or student_id = (select app.student_id()) or ((select app.role()) = 'teacher' and student_id in (select app.my_students())));
create policy add on attendance_reports for insert to sms_user with check ((select app.role()) = 'teacher' and attendance_id in (select app.my_days()));
create policy edit on attendance_reports for update to sms_user
  using ((select app.role()) = 'teacher' and attendance_id in (select app.my_days())) with check ((select app.role()) = 'teacher' and attendance_id in (select app.my_days()));

create policy read on student_leaves for select to sms_user using (
  (select app.role()) = 'hod' or student_id = (select app.student_id()) or ((select app.role()) = 'teacher' and student_id in (select app.my_students())));
create policy apply on student_leaves for insert to sms_user with check (student_id = (select app.student_id()) and status = 0);
create policy decide on student_leaves for update to sms_user using ((select app.role()) = 'hod') with check ((select app.role()) = 'hod');
create policy cancel on student_leaves for delete to sms_user using (student_id = (select app.student_id()) and status = 0);

create policy read on student_feedback for select to sms_user using ((select app.role()) = 'hod' or student_id = (select app.student_id()));
create policy send on student_feedback for insert to sms_user with check (student_id = (select app.student_id()));
create policy reply on student_feedback for update to sms_user using ((select app.role()) = 'hod') with check ((select app.role()) = 'hod');
create policy read on teacher_feedback for select to sms_user using ((select app.role()) = 'hod' or teacher_id = (select app.uid()));
create policy send on teacher_feedback for insert to sms_user with check (teacher_id = (select app.uid()) and (select app.role()) = 'teacher');
create policy reply on teacher_feedback for update to sms_user using ((select app.role()) = 'hod') with check ((select app.role()) = 'hod');

create policy read on result_rules for select to sms_user using ((select app.role()) is not null);
create policy own on result_rules for all to sms_user using (subject_id in (select app.my_subjects())) with check (subject_id in (select app.my_subjects()));
create policy read on student_results for select to sms_user using ((select app.role()) = 'hod' or student_id = (select app.student_id()) or subject_id in (select app.my_subjects()));
create policy add on student_results for insert to sms_user with check (subject_id in (select app.my_subjects()));
create policy edit on student_results for update to sms_user using (subject_id in (select app.my_subjects())) with check (subject_id in (select app.my_subjects()));

create policy own on announcement_reads for all to sms_user using (user_id = (select app.uid())) with check (user_id = (select app.uid()));

create policy read on messages for select to sms_user using ((select app.uid()) in (sender_id, receiver_id));
create policy send on messages for insert to sms_user with check (sender_id = (select app.uid()));
create policy seen on messages for update to sms_user using (receiver_id = (select app.uid())) with check (receiver_id = (select app.uid()));

-- ---------- rules that need more than one row ----------
create function app.keep_role() returns trigger language plpgsql as $$ begin
  if new.role <> old.role or new.id <> old.id then perform app.problem('The role of an account cannot be changed.'); end if;
  return new;
end $$;
create trigger keep_role before update on profiles for each row execute function app.keep_role();

create function app.has_records(subject integer) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from attendance where subject_id = subject) or exists (select 1 from student_results where subject_id = subject)
$$;
create function app.check_subject() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if not exists (select 1 from profiles where id = new.teacher_id and role = 'teacher') then perform app.problem('Please select a valid teacher.'); end if;
  if tg_op = 'UPDATE' and (new.semester <> old.semester or new.course_id <> old.course_id) and app.has_records(old.id) then
    perform app.problem('This subject already has attendance or marks, so its semester and course cannot be changed. Add a new subject instead.');
  end if;
  return new;
end $$;
create trigger check_subject before insert or update on subjects for each row execute function app.check_subject();

create function app.touch() returns trigger language plpgsql as $$ begin
  new.updated_at := now();
  -- a page that was opened before the change from monthly to semester fees still says Monthly
  if new.fee_type = 'Monthly' then new.fee_type := 'Semester'; end if;
  return new;
end $$;
create trigger touch before insert or update on student_fees for each row execute function app.touch();

create function app.check_leave() returns trigger language plpgsql as $$ begin
  if new.status <> old.status and coalesce(old.end_date, old.start_date) < app.today() then
    perform app.problem('The dates of this leave have passed, so its decision can no longer be changed.');
  end if;
  return new;
end $$;
create trigger check_leave before update on student_leaves for each row execute function app.check_leave();

-- Nothing that has attendance, marks or fees can be deleted
create function app.keep_records() returns trigger language plpgsql security definer set search_path = public as $$
declare n integer; begin
  if tg_table_name = 'profiles' then
    select count(*) into n from subjects where teacher_id = old.id;
    if n > 0 then perform app.problem(format('This teacher still has %s subject%s, so the account cannot be deleted. Give the subjects to another teacher first.', n, case when n = 1 then '' else 's' end)); end if;
  elsif tg_table_name = 'courses' then
    if exists (select 1 from subjects where course_id = old.id) or exists (select 1 from students where course_id = old.id) then
      perform app.problem('This course still has subjects or students, so it cannot be deleted.');
    end if;
  elsif tg_table_name = 'session_years' then
    if exists (select 1 from attendance where session_id = old.id) then perform app.problem('This session has old attendance, so it cannot be deleted.'); end if;
  elsif tg_table_name = 'subjects' then
    if app.has_records(old.id) then perform app.problem('This subject has attendance or marks, so it cannot be deleted.'); end if;
  elsif exists (select 1 from attendance_reports where student_id = old.id) or exists (select 1 from student_results where student_id = old.id) or exists (select 1 from student_fees where student_id = old.id) then
    perform app.problem('This student has attendance, marks or fees, so the account cannot be deleted. If the student left, choose the semester "Left" in Edit Student.');
  end if;
  return old;
end $$;
create trigger keep_records before delete on profiles for each row execute function app.keep_records();
create trigger keep_records before delete on courses for each row execute function app.keep_records();
create trigger keep_records before delete on session_years for each row execute function app.keep_records();
create trigger keep_records before delete on subjects for each row execute function app.keep_records();
create trigger keep_records before delete on students for each row execute function app.keep_records();

create function app.note_semester() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.semester <> old.semester then insert into semester_changes (student_id, from_semester, to_semester, promotion)
    values (new.id, old.semester, new.semester, nullif(current_setting('app.promotion', true), '')::uuid); end if;
  return new;
end $$;
create trigger note_semester after update on students for each row execute function app.note_semester();

-- Attendance only for today or an earlier day, and only for a session that has students in the course and semester of the subject
create function app.check_day() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.date > app.today() then perform app.problem('Attendance cannot be taken for a future date.'); end if;
  if not exists (select 1 from students where session_id = new.session_id and app.in_class(id, new.subject_id, new.date)) then
    perform app.problem('This session has no students in the semester of this subject.');
  end if;
  return new;
end $$;
create trigger check_day before insert on attendance for each row execute function app.check_day();

-- A mark that is already saved can still be corrected after the student moved to the next semester
create function app.check_report() returns trigger language plpgsql security definer set search_path = public as $$
declare day attendance; begin
  if exists (select 1 from attendance_reports where attendance_id = new.attendance_id and student_id = new.student_id) then return new; end if;
  select * into day from attendance where id = new.attendance_id;
  if not app.in_class(new.student_id, day.subject_id, day.date) or not exists (select 1 from students where id = new.student_id and session_id = day.session_id) then
    perform app.problem('This student is not in this class.');
  end if;
  if exists (select 1 from student_leaves where student_id = new.student_id and status = 1 and day.date between start_date and coalesce(end_date, start_date)) then
    perform app.problem('This student is on leave for this date.');
  end if;
  return new;
end $$;
create trigger check_report before insert or update on attendance_reports for each row execute function app.check_report();

create function app.check_marks() returns trigger language plpgsql security definer set search_path = public as $$
declare a double precision; e double precision; begin
  select max_assignment, max_exam into a, e from result_rules where subject_id = new.subject_id;
  if new.assignment_marks > coalesce(a, 100) or new.exam_marks > coalesce(e, 100) then perform app.problem('The marks are more than the maximum.'); end if;
  if not exists (select 1 from student_results where student_id = new.student_id and subject_id = new.subject_id) and not app.in_class(new.student_id, new.subject_id, null) then
    perform app.problem('This student is not in this class.');
  end if;
  return new;
end $$;
create trigger check_marks before insert or update on student_results for each row execute function app.check_marks();

-- ---------- what the site can ask for ----------
-- Starts a request: finds the person behind the sign-in key
create function app.start(token text) returns text language plpgsql security definer set search_path = public as $$
declare who uuid; begin
  perform set_config('app.uid', '', true);
  select profile_id into who from app.sessions where token_hash = token and expires_at > now();
  if who is null then raise exception 'signed out' using errcode = '28000'; end if;
  perform set_config('app.uid', who::text, true);
  -- a person who uses the site stays signed in
  update app.sessions set expires_at = now() + interval '30 days' where token_hash = token and expires_at < now() + interval '29 days';
  return who::text;
end $$;

-- Everybody can see who is in the system (for Messages), but not their email or last login
create function app.people() returns setof jsonb language sql stable security definer set search_path = public as $$
  select case when p.id = app.uid() or app.role() = 'hod' then to_jsonb(p)
    else to_jsonb(p) || '{"email": "", "last_login": null, "created_at": null}' end
  from profiles p where app.role() is not null order by p.user_no
$$;

-- wanted: {"courses": "<fingerprint the browser already has>", ...}. Tables that did not change are not sent again.
create function app.read(wanted jsonb, files_every integer) returns text language plpgsql stable as $$
declare t text; old text; list text; mark text; parts text[] := '{}'; r text := app.role(); begin
  for t, old in select * from jsonb_each_text(wanted) loop
    if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t) then perform app.problem('Unknown table.'); end if;
    if t = 'profiles' then select coalesce(json_agg(x)::text, '[]') into list from app.people() x;
    elsif t = 'student_leaves' and r = 'teacher' then
      select coalesce(json_agg(to_jsonb(x) - 'reason' order by id)::text, '[]') into list from student_leaves x;
    elsif t in ('announcement_reads', 'teachers', 'result_rules') then execute format('select coalesce(json_agg(x order by x)::text, ''[]'') from public.%I x', t) into list;
    else execute format('select coalesce(json_agg(x order by id)::text, ''[]'') from public.%I x', t) into list; end if;
    mark := md5(list || case when t in ('profiles', 'messages') then floor(extract(epoch from now()) / files_every)::text else '' end);
    parts := parts || (to_json(t)::text || ':{"h":"' || mark || '"' || case when mark = old then '' else ',"d":' || list end || '}');
  end loop;
  return '{' || array_to_string(parts, ',') || '}';
end $$;

-- insert, update or "insert, or update if it exists". Column rights and row rules decide what is allowed.
create function app.write(t text, list jsonb, row_id integer, keys text[]) returns text language plpgsql as $$
declare rec jsonb; cols text; sets text; q text; done jsonb; n integer; begin
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t) then perform app.problem('Unknown table.'); end if;
  for rec in select * from jsonb_array_elements(list) loop
    select string_agg(format('%I', k), ', '), string_agg(format('%1$I = x.%1$I', k), ', ') into cols, sets from jsonb_object_keys(rec) k;
    if row_id is not null then
      q := format('update public.%1$I t set %2$s from jsonb_populate_record(null::public.%1$I, $1) x where t.id = $2 returning to_jsonb(t)', t, sets);
    else
      q := format('insert into public.%1$I as t (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) x', t, cols);
      if keys is not null then
        q := q || format(' on conflict (%s) do update set %s', (select string_agg(format('%I', k), ', ') from unnest(keys) k), (select string_agg(format('%1$I = excluded.%1$I', k), ', ') from jsonb_object_keys(rec) k));
      end if;
      q := q || ' returning to_jsonb(t)';
    end if;
    execute q into done using rec, row_id;
    get diagnostics n = row_count;
    if n = 0 then perform app.problem('This record no longer exists.'); end if;
  end loop;
  return done::text;
end $$;

create function app.erase(t text, row_id integer) returns text language plpgsql as $$
declare n integer; begin
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t) then perform app.problem('Unknown table.'); end if;
  execute format('delete from public.%I where id = $1', t) using row_id;
  get diagnostics n = row_count;
  if n = 0 then perform app.problem('This record no longer exists.'); end if;
  return 'true';
end $$;

create function app.done_before(o uuid) returns text language sql volatile security definer set search_path = public as
  $$ select result from app.done where op = o and profile_id = app.uid() $$;
create function app.mark_done(o uuid, r text) returns void language sql security definer set search_path = public as $$
  delete from app.done where at < now() - interval '60 days';
  insert into app.done (op, profile_id, result) values (o, app.uid(), r) $$;
-- One change. o is its own number, made by the browser.
create function app.apply(o uuid, t text, list jsonb, row_id integer, keys text[]) returns text language plpgsql as $$
declare r text := app.done_before(o); begin
  if r is not null then return r; end if;
  r := coalesce(case when list is null then app.erase(t, row_id) else app.write(t, list, row_id, keys) end, 'null');
  perform app.mark_done(o, r);
  return r;
end $$;

create function app.seen(sender uuid) returns text language sql as $$
  with x as (update messages set is_read = true where sender_id = sender and receiver_id = app.uid() and not is_read returning 1) select count(*)::text from x
$$;

-- ---------- accounts ----------
create function app.add_account(p jsonb, hash text, details jsonb) returns text language plpgsql security definer set search_path = public as $$
declare who uuid; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can add accounts.'); end if;
  if coalesce(p->>'role', '') not in ('teacher', 'student') then perform app.problem('Please select a valid role.'); end if;
  insert into profiles (role, username, email, first_name, last_name, photo_path)
    values (p->>'role', p->>'username', p->>'email', p->>'first_name', p->>'last_name', coalesce(p->>'photo_path', '')) returning id into who;
  insert into app.passwords values (who, hash);
  if p->>'role' = 'teacher' then
    insert into teachers values (who, coalesce(details->>'address', ''));
  else
    insert into students (profile_id, gender, address, course_id, session_id, semester)
      values (who, details->>'gender', coalesce(details->>'address', ''), (details->>'course_id')::integer, (details->>'session_id')::integer, coalesce(details->>'semester', ''));
  end if;
  return to_json(who)::text;
end $$;

-- The HOD changes every account. Everybody else only their own name, photo, address and password.
-- Gives back the old photo, so the file can be deleted.
create function app.edit_account(who uuid, p jsonb, hash text, details jsonb, keep_token text) returns text language plpgsql security definer set search_path = public as $$
declare boss boolean := app.role() is not distinct from 'hod'; old profiles; begin
  if app.uid() is null or not (boss or who = app.uid()) then perform app.problem('You are not allowed to do this.'); end if;
  select * into old from profiles where id = who for update;
  if old.id is null then perform app.problem('This account no longer exists.'); end if;
  update profiles set
    first_name = coalesce(p->>'first_name', first_name), last_name = coalesce(p->>'last_name', last_name), photo_path = coalesce(p->>'photo_path', photo_path),
    username = case when boss then coalesce(p->>'username', username) else username end,
    email = case when boss then coalesce(p->>'email', email) else email end
  where id = who;
  if hash is not null then
    insert into app.passwords values (who, hash) on conflict (profile_id) do update set hash = excluded.hash;
    delete from app.sessions where profile_id = who and token_hash <> keep_token;
  end if;
  if old.role = 'teacher' and details ? 'address' then update teachers set address = details->>'address' where profile_id = who; end if;
  if old.role = 'student' and details is not null then
    update students set address = coalesce(details->>'address', address) where profile_id = who;
    if boss then
      update students set gender = coalesce(details->>'gender', gender), semester = coalesce(details->>'semester', semester),
        course_id = coalesce((details->>'course_id')::integer, course_id), session_id = coalesce((details->>'session_id')::integer, session_id) where profile_id = who;
    end if;
  end if;
  return json_build_array(case when p ? 'photo_path' then old.photo_path else '' end)::text;
end $$;

-- Gives back the files that belonged to the account
create function app.remove_account(who uuid) returns text language plpgsql security definer set search_path = public as $$
declare files json; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can delete accounts.'); end if;
  if not exists (select 1 from profiles where id = who) then perform app.problem('This account no longer exists.'); end if;
  if (select role from profiles where id = who) = 'hod' then perform app.problem('The HOD account cannot be deleted.'); end if;
  select json_agg(f) into files from (select photo_path f from profiles where id = who union all select attachment_path from messages where who in (sender_id, receiver_id)) x where f <> '';
  delete from profiles where id = who;
  return coalesce(files, '[]')::text;
end $$;

-- Promote Students: moves the chosen students to the next semester, all of them or none.
-- Attendance, marks and fees are not touched, so they stay under the old semester.
create function app.promote(course integer, session integer, old_semester text, kids integer[]) returns text language plpgsql security definer set search_path = public as $$
declare next text := app.next_semester(old_semester); n integer; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can promote students.'); end if;
  if next is null then perform app.problem('Students of this semester cannot be promoted.'); end if;
  if coalesce(cardinality(kids), 0) = 0 then perform app.problem('Please select at least one student.'); end if;
  perform set_config('app.promotion', gen_random_uuid()::text, true);
  update students set semester = next where id = any(kids) and course_id = course and session_id = session and semester = old_semester;
  get diagnostics n = row_count;
  if n <> (select count(distinct k) from unnest(kids) k) then perform app.problem('The student list has changed. Nothing was moved. Please check the list and try again.'); end if;
  return json_build_object('moved', n, 'semester', next)::text;
end $$;

-- Takes one Promote Students action back. Students who were changed again after it stay as they are.
create function app.undo_promotion(batch uuid) returns text language plpgsql security definer set search_path = public as $$
declare n integer; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can promote students.'); end if;
  perform set_config('app.promotion', '', true);
  update students s set semester = c.from_semester from semester_changes c where c.promotion = batch and c.student_id = s.id and s.semester = c.to_semester;
  get diagnostics n = row_count;
  if n = 0 then perform app.problem('This promotion can no longer be undone.'); end if;
  update semester_changes set promotion = null where promotion = batch;
  return json_build_object('moved', n)::text;
end $$;

-- Used by the server before somebody is signed in. The site role cannot run these.
-- The username or email must match exactly, with capital and small letters.
create function app.find_login(mail text, address text) returns text language plpgsql security definer set search_path = public as $$
declare n integer; near integer; begin
  delete from app.attempts where at < now() - interval '15 minutes';
  select count(*), count(*) filter (where ip = address) into n, near from app.attempts where email = lower(mail);
  if near >= 10 or n >= 50 then perform app.problem('Too many wrong tries. Please wait 15 minutes and try again.'); end if;
  return (select json_build_object('id', p.id, 'role', p.role, 'hash', w.hash, 'username', p.username, 'email', p.email)::text
    from profiles p join app.passwords w on w.profile_id = p.id where mail in (p.email, p.username) order by p.email = mail desc limit 1);
end $$;
create function app.failed_login(mail text, address text) returns text language sql security definer as $$ insert into app.attempts values (lower(mail), address); select 'true' $$;
-- ---------- automatic backup ----------
-- Once a day, when somebody signs in, a copy of every table is kept here. The newest 14 copies stay.
create table app.backups (id integer generated always as identity primary key, at timestamptz not null default now(), data jsonb not null);
alter table app.backups enable row level security;
create function app.backup() returns void language plpgsql security definer set search_path = public as $$
declare t text; list jsonb; everything jsonb := '{}'; begin
  if exists (select 1 from app.backups where at > now() - interval '20 hours') then return; end if;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into list;
    everything := everything || jsonb_build_object(t, list);
  end loop;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') into list from app.passwords x;
  insert into app.backups (data) values (everything || jsonb_build_object('passwords', list));
  delete from app.backups where id not in (select id from app.backups order by id desc limit 14);
exception when others then raise warning 'backup: %', sqlerrm; -- signing in must always work
end $$;
create function app.open_session(who uuid, token text, mail text, address text) returns text language sql security definer set search_path = public as $$
  delete from app.attempts where email = lower(mail) and ip = address;
  delete from app.sessions where expires_at < now();
  insert into app.sessions (token_hash, profile_id) values (token, who);
  update profiles set last_login = now() where id = who;
  select app.backup();
  select 'true' $$;
create function app.close_session(token text) returns text language sql security definer as $$ delete from app.sessions where token_hash = token; select 'true' $$;
-- The very first account. Works only while the system is empty.
create function app.first_admin(p jsonb, hash text) returns text language plpgsql security definer set search_path = public as $$
declare who uuid; begin
  lock table profiles in exclusive mode;
  if exists (select 1 from profiles) then perform app.problem('The admin account already exists. Please sign in.'); end if;
  insert into profiles (role, username, email, first_name, last_name) values ('hod', p->>'username', p->>'email', p->>'first_name', p->>'last_name') returning id into who;
  insert into app.passwords values (who, hash);
  return 'true';
end $$;

revoke execute on all functions in schema app from public;
grant execute on function app.today(), app.uid(), app.problem(text), app.role(), app.student_id(), app.my_subjects(), app.my_students(), app.my_days(),
  app.keep_role(), app.check_subject(), app.check_leave(), app.check_report(), app.check_marks(), app.touch(), app.note_semester(), app.check_day(), app.in_class(integer, integer, date), app.next_semester(text),
  app.people(), app.read(jsonb, integer), app.write(text, jsonb, integer, text[]), app.erase(text, integer), app.seen(uuid),
  app.done_before(uuid), app.mark_done(uuid, text), app.apply(uuid, text, jsonb, integer, text[]),
  app.add_account(jsonb, text, jsonb), app.edit_account(uuid, jsonb, text, jsonb, text), app.remove_account(uuid), app.promote(integer, integer, text, integer[]), app.undo_promotion(uuid), app.has_records(integer), app.keep_records() to sms_user;
