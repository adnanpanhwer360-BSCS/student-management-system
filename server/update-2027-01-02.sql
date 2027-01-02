-- Changes an older database to the version of 2 January 2027: login with exact letters, classes by semester, Promote Students, fees per semester.
-- Run it once, after making a backup. A new database does not need it, because schema.sql already has everything.
begin;
set local lock_timeout = '10s';

-- Every change of a student's semester (Promote Students, or Edit Student)
create table semester_changes (
  id integer generated always as identity primary key,
  student_id integer not null references students on delete cascade,
  from_semester text not null,
  to_semester text not null,
  changed_at timestamptz not null default now()
);
create index on semester_changes (student_id);
alter table semester_changes enable row level security;
revoke all on semester_changes from public;
grant select on semester_changes to sms_user;
create policy read on semester_changes for select to sms_user using ((select app.role()) = 'hod');

-- fees: from one per month to one per semester. Empty monthly records (Rs. 0, no semester) were made by the system for each new student.
delete from student_fees where fee_type = 'Monthly' and total_fee = 0 and paid_fee = 0 and semester = '';
alter table student_fees drop constraint fee_same, drop column fee_month, drop constraint student_fees_fee_type_check, drop constraint student_fees_semester_check;
update student_fees set fee_type = 'Semester' where fee_type = 'Monthly';
alter table student_fees alter column fee_period set default app.today(), alter column semester drop default,
  add constraint student_fees_fee_type_check check (fee_type in ('Semester', 'Exam', 'Admission', 'Annual', 'Transport', 'Other')),
  add constraint fee_semester check (length(semester) between 1 and 30);
create unique index fee_same on student_fees (student_id, lower(semester), fee_type);

create or replace function app.in_class(kid integer, subject integer, day date) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s join subjects b on b.course_id = s.course_id
    where s.id = kid and b.id = subject and b.semester <> '' and (s.semester = b.semester or b.semester = (
      select c.from_semester from semester_changes c
      where c.student_id = s.id and (c.changed_at at time zone 'Asia/Karachi')::date >= day and c.changed_at > now() - interval '30 days' order by c.id limit 1)))
$$;
create or replace function app.next_semester(semester text) returns text language sql immutable as $$
  select case when semester ~ '^Semester [1-7]$' then 'Semester ' || (right(semester, 1)::integer + 1) when semester = 'Semester 8' then 'Graduated' end
$$;
create or replace function app.my_students() returns setof integer language sql stable security definer set search_path = public as $$
  select s.id from students s where (s.course_id, s.semester) in (select course_id, semester from subjects where teacher_id = app.uid() and semester <> '')
  union select r.student_id from attendance_reports r join attendance a on a.id = r.attendance_id join subjects b on b.id = a.subject_id where b.teacher_id = app.uid()
  union select r.student_id from student_results r join subjects b on b.id = r.subject_id where b.teacher_id = app.uid()
$$;
create or replace function app.touch() returns trigger language plpgsql as $$ begin
  new.updated_at := now();
  -- a page that was opened before the change from monthly to semester fees still says Monthly
  if new.fee_type = 'Monthly' then new.fee_type := 'Semester'; end if;
  return new;
end $$;
create or replace function app.note_semester() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.semester <> old.semester then insert into semester_changes (student_id, from_semester, to_semester) values (new.id, old.semester, new.semester); end if;
  return new;
end $$;
create or replace function app.check_day() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if not exists (select 1 from students where session_id = new.session_id and app.in_class(id, new.subject_id, new.date)) then
    perform app.problem('This session has no students in the semester of this subject.');
  end if;
  return new;
end $$;
create or replace function app.check_report() returns trigger language plpgsql security definer set search_path = public as $$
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
create or replace function app.check_marks() returns trigger language plpgsql security definer set search_path = public as $$
declare a double precision; e double precision; begin
  select max_assignment, max_exam into a, e from result_rules where subject_id = new.subject_id;
  if new.assignment_marks > coalesce(a, 100) or new.exam_marks > coalesce(e, 100) then perform app.problem('The marks are more than the maximum.'); end if;
  if not exists (select 1 from student_results where student_id = new.student_id and subject_id = new.subject_id) and not app.in_class(new.student_id, new.subject_id, null) then
    perform app.problem('This student is not in this class.');
  end if;
  return new;
end $$;
create or replace function app.add_account(p jsonb, hash text, details jsonb) returns text language plpgsql security definer set search_path = public as $$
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
create or replace function app.promote(course integer, session integer, old_semester text, kids integer[]) returns text language plpgsql security definer set search_path = public as $$
declare next text := app.next_semester(old_semester); n integer; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can promote students.'); end if;
  if next is null then perform app.problem('Students of this semester cannot be promoted.'); end if;
  if coalesce(cardinality(kids), 0) = 0 then perform app.problem('Please select at least one student.'); end if;
  update students set semester = next where id = any(kids) and course_id = course and session_id = session and semester = old_semester;
  get diagnostics n = row_count;
  if n <> (select count(distinct k) from unnest(kids) k) then perform app.problem('The student list has changed. Nothing was moved. Please check the list and try again.'); end if;
  return json_build_object('moved', n, 'semester', next)::text;
end $$;
create or replace function app.find_login(mail text, address text) returns text language plpgsql security definer set search_path = public as $$
declare n integer; near integer; begin
  delete from app.attempts where at < now() - interval '15 minutes';
  select count(*), count(*) filter (where ip = address) into n, near from app.attempts where email = lower(mail);
  if near >= 10 or n >= 50 then perform app.problem('Too many wrong tries. Please wait 15 minutes and try again.'); end if;
  return (select json_build_object('id', p.id, 'role', p.role, 'hash', w.hash, 'username', p.username, 'email', p.email)::text
    from profiles p join app.passwords w on w.profile_id = p.id where mail in (p.email, p.username) order by p.email = mail desc limit 1);
end $$;
create trigger note_semester after update on students for each row execute function app.note_semester();
create trigger check_day before insert on attendance for each row execute function app.check_day();
revoke execute on function app.in_class(integer, integer, date), app.next_semester(text), app.note_semester(), app.check_day(), app.promote(integer, integer, text, integer[]) from public;
grant execute on function app.in_class(integer, integer, date), app.next_semester(text), app.note_semester(), app.check_day(), app.promote(integer, integer, text, integer[]) to sms_user;
commit;
