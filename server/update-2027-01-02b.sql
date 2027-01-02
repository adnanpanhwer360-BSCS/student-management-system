-- Changes a database of 2 January 2027 (after update-2027-01-02.sql): records are protected from deleting, promotions can be undone,
-- no attendance for future days, a wrong day can be deleted, credit hours for the GPA.
-- Run it once, after making a backup. A new database does not need it, because schema.sql already has everything.
begin;
set local lock_timeout = '10s';
alter table semester_changes add column promotion uuid;
alter table subjects add column credit_hours smallint not null default 3 constraint subject_credits check (credit_hours between 1 and 6);
grant insert (credit_hours), update (credit_hours) on subjects to sms_user;
grant delete on attendance to sms_user;
create policy remove on attendance for delete to sms_user using (subject_id in (select app.my_subjects()));
create or replace function app.my_days() returns setof integer language sql stable security definer set search_path = public as $$
  select a.id from attendance a join subjects b on b.id = a.subject_id where b.teacher_id = app.uid()
  union select a.id from attendance a join students s on s.session_id = a.session_id join subjects b on b.id = a.subject_id and b.course_id = s.course_id where s.profile_id = app.uid()
  -- and the old classes of a student who changed course or session
  union select a.id from attendance a where (a.subject_id, a.session_id) in (
    select o.subject_id, o.session_id from attendance o join attendance_reports r on r.attendance_id = o.id join students s on s.id = r.student_id where s.profile_id = app.uid())
$$;
create or replace function app.has_records(subject integer) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from attendance where subject_id = subject) or exists (select 1 from student_results where subject_id = subject)
$$;
create or replace function app.check_subject() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if not exists (select 1 from profiles where id = new.teacher_id and role = 'teacher') then perform app.problem('Please select a valid teacher.'); end if;
  if tg_op = 'UPDATE' and (new.semester <> old.semester or new.course_id <> old.course_id) and app.has_records(old.id) then
    perform app.problem('This subject already has attendance or marks, so its semester and course cannot be changed. Add a new subject instead.');
  end if;
  return new;
end $$;
create or replace function app.keep_records() returns trigger language plpgsql security definer set search_path = public as $$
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
create or replace function app.note_semester() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.semester <> old.semester then insert into semester_changes (student_id, from_semester, to_semester, promotion)
    values (new.id, old.semester, new.semester, nullif(current_setting('app.promotion', true), '')::uuid); end if;
  return new;
end $$;
create or replace function app.check_day() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.date > app.today() then perform app.problem('Attendance cannot be taken for a future date.'); end if;
  if not exists (select 1 from students where session_id = new.session_id and app.in_class(id, new.subject_id, new.date)) then
    perform app.problem('This session has no students in the semester of this subject.');
  end if;
  return new;
end $$;
create or replace function app.promote(course integer, session integer, old_semester text, kids integer[]) returns text language plpgsql security definer set search_path = public as $$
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
create or replace function app.undo_promotion(batch uuid) returns text language plpgsql security definer set search_path = public as $$
declare n integer; begin
  if app.role() is distinct from 'hod' then perform app.problem('Only the HOD can promote students.'); end if;
  perform set_config('app.promotion', '', true);
  update students s set semester = c.from_semester from semester_changes c where c.promotion = batch and c.student_id = s.id and s.semester = c.to_semester;
  get diagnostics n = row_count;
  if n = 0 then perform app.problem('This promotion can no longer be undone.'); end if;
  update semester_changes set promotion = null where promotion = batch;
  return json_build_object('moved', n)::text;
end $$;
create trigger keep_records before delete on profiles for each row execute function app.keep_records();
create trigger keep_records before delete on courses for each row execute function app.keep_records();
create trigger keep_records before delete on session_years for each row execute function app.keep_records();
create trigger keep_records before delete on subjects for each row execute function app.keep_records();
create trigger keep_records before delete on students for each row execute function app.keep_records();
revoke execute on function app.undo_promotion(uuid), app.has_records(integer), app.keep_records() from public;
grant execute on function app.undo_promotion(uuid), app.has_records(integer), app.keep_records() to sms_user;
commit;
