-- Puts a daily backup back. Everything saved after that backup is lost, so use it only in an emergency.
-- See the backups:  select id, at from app.backups order by id desc;
-- Write the id in the next line.
do $$ declare wanted integer := 0; d jsonb; t text; cols text; s text; begin
  select data into d from app.backups where id = wanted;
  if d is null then raise exception 'There is no backup with this id.'; end if;
  -- a backup from the time of monthly fees
  d := jsonb_set(d, '{student_fees}', (select coalesce(jsonb_agg(case when f->>'fee_type' = 'Monthly' then f || '{"fee_type": "Semester"}' else f end), '[]') from jsonb_array_elements(d->'student_fees') f where f->>'semester' <> ''));
  truncate semester_changes, profiles, teachers, students, courses, session_years, subjects, attendance, attendance_reports, student_leaves, student_feedback, teacher_feedback,
    result_rules, student_results, student_fees, announcements, announcement_reads, messages, app.passwords, app.sessions, app.done;
  foreach t in array array['profiles', 'teachers', 'courses', 'session_years', 'students', 'semester_changes', 'subjects', 'attendance', 'attendance_reports', 'student_leaves', 'student_feedback', 'teacher_feedback',
    'result_rules', 'student_results', 'student_fees', 'announcements', 'announcement_reads', 'messages'] loop
    execute format('alter table public.%I disable trigger user', t);
    select string_agg(format('%I', column_name), ', ' order by ordinal_position) into cols from information_schema.columns where table_schema = 'public' and table_name = t and is_generated = 'NEVER';
    execute format('insert into public.%1$I (%2$s) overriding system value select %2$s from jsonb_populate_recordset(null::public.%1$I, $1)', t, cols) using d -> t;
    execute format('alter table public.%I enable trigger user', t);
    for s, cols in select pg_get_serial_sequence(format('public.%I', t), column_name), column_name from information_schema.columns where table_schema = 'public' and table_name = t and is_identity = 'YES' loop
      execute format('select setval(%L, greatest((select max(%I) from public.%I), 1))', s, cols, t);
    end loop;
  end loop;
  insert into app.passwords select * from jsonb_populate_recordset(null::app.passwords, d -> 'passwords');
end $$;
