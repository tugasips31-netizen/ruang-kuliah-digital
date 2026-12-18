-- ============================================================================
-- Ruang Kuliah Digital — schema for custom login + service-role access
-- ----------------------------------------------------------------------------
-- Run this ONCE in Supabase → SQL Editor. It is safe on a project that already
-- contains an older copy of this schema: missing columns/tables are added and
-- existing rows are left untouched.
--
-- Design:
--  * The app keeps its own login (nama + kode akses), so there is NO dependency
--    on Supabase Auth and no trigger on auth.users.
--  * All database reads/writes go through the Next.js server using the
--    service_role key. Role authorisation (admin / pj / mahasiswa) stays in the
--    application layer, exactly like the current SQLite build.
--  * Row Level Security is enabled and anon/authenticated privileges are
--    revoked, so the publishable (anon) key cannot read or write anything.
--  * The service_role key must only ever exist in .env.local on the server.
--
-- Safe to re-run: every object is created IF NOT EXISTS (or replaced).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Identity & sessions
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null default 'disabled',
  full_name text not null,
  role text not null default 'mahasiswa'
    check (role in ('admin', 'pj', 'mahasiswa')),
  is_active boolean not null default true,
  nim text,
  phone text,
  avatar_url text,
  access_code_hash text unique,
  access_code_hint text,
  access_code_updated_at timestamptz,
  access_code_disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_users_nim
  on public.users(nim) where nim is not null;
create index if not exists idx_users_full_name
  on public.users(lower(full_name));

-- The project may already contain an older copy of the schema. Bring it up to
-- date without dropping data, and detach any legacy auth.users foreign key so
-- custom (non-Supabase-Auth) accounts can be inserted.
do $$
declare c record;
begin
  if to_regclass('auth.users') is not null then
    for c in
      select conname
        from pg_constraint
       where conrelid = 'public.users'::regclass
         and contype = 'f'
         and confrelid = 'auth.users'::regclass
    loop
      execute format('alter table public.users drop constraint %I', c.conname);
    end loop;
  end if;
end $$;
alter table public.users add column if not exists password_hash text not null default 'disabled';
alter table public.users add column if not exists access_code_hash text;
alter table public.users add column if not exists access_code_hint text;
alter table public.users add column if not exists access_code_updated_at timestamptz;
alter table public.users add column if not exists access_code_disabled boolean not null default false;
alter table public.users add column if not exists phone text;
alter table public.users add column if not exists avatar_url text;
create unique index if not exists idx_users_access_code
  on public.users(access_code_hash) where access_code_hash is not null;

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_sessions_user on public.sessions(user_id);
create index if not exists idx_sessions_expires on public.sessions(expires_at);

create table if not exists public.theme_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  theme text not null default 'lavender'
    check (theme in ('lavender','sage','pink','blue','cream','light','dark')),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Academic data
-- ---------------------------------------------------------------------------
create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date,
  end_date date,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists idx_semesters_active
  on public.semesters(is_active) where is_active;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.users(id) on delete set null,
  nim text not null unique,
  name text not null,
  email text,
  phone text,
  angkatan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete restrict,
  code text,
  name text not null,
  lecturer text not null,
  day text,
  start_time time,
  end_time time,
  room text,
  online_link text,
  total_meetings integer not null default 16
    check (total_meetings between 1 and 60),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_courses_semester on public.courses(semester_id);

create table if not exists public.pj_assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null unique references public.courses(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists idx_pj_user on public.pj_assignments(user_id);

-- Append-only trail. No FK on purpose: history survives account/course delete.
create table if not exists public.pj_assignment_history (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null,
  user_id uuid not null,
  pj_name text,
  course_name text,
  assigned_by uuid,
  ended_by uuid,
  started_at timestamptz not null default now(),
    ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_pj_history_course
  on public.pj_assignment_history(course_id);
create index if not exists idx_pj_history_user
  on public.pj_assignment_history(user_id);
create unique index if not exists idx_pj_history_open
  on public.pj_assignment_history(course_id) where ended_at is null;

create table if not exists public.course_students (
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, student_id)
);
create index if not exists idx_course_students_student
  on public.course_students(student_id);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  meeting_no integer not null check (meeting_no > 0),
  date date,
  topic text,
  status text not null default 'terjadwal'
    check (status in ('terjadwal','berlangsung','selesai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, meeting_no)
);
create index if not exists idx_meetings_course on public.meetings(course_id);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('hadir','izin','sakit','alfa')),
  note text,
  updated_at timestamptz not null default now(),
  unique (meeting_id, student_id)
);
create index if not exists idx_attendance_student on public.attendance(student_id);

create table if not exists public.meeting_notes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.meetings(id) on delete cascade,
  materials text,
  speaker text,
  moderator text,
  questioners text,
  responders text,
  quiz_info text,
  notes text,
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  original_name text not null,
  stored_name text not null unique,
  mime_type text not null,
  size bigint not null,
  storage_path text,
  uploaded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  given_date date,
  due_date date,
  status text not null default 'dibuka'
    check (status in ('dibuka','ditutup','selesai')),
  attachment_id uuid references public.files(id) on delete set null,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tasks_course on public.tasks(course_id);
create index if not exists idx_tasks_due on public.tasks(due_date);

create table if not exists public.presentations (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  meeting_no integer,
  date date,
  group_name text,
  title text,
  moderator text,
  presenters text,
  members text,
  status text not null default 'direncanakan'
    check (status in ('direncanakan','berlangsung','selesai')),
  execution_notes text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_presentations_course
  on public.presentations(course_id);
create index if not exists idx_presentations_date on public.presentations(date);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  title text not null,
  content text not null,
  priority text not null default 'normal'
    check (priority in ('normal','penting')),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_announcements_course
  on public.announcements(course_id);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  category text,
  type text not null default 'file' check (type in ('file','tautan')),
  file_id uuid references public.files(id) on delete set null,
  external_url text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_materials_course on public.materials(course_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  message text,
  type text not null default 'info',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user
  on public.notifications(user_id, is_read);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  description text,
  created_at timestamptz not null default now()
  );
create index if not exists idx_activity_created on public.activity_logs(created_at);

-- ---------------------------------------------------------------------------
-- Access codes, throttling, lockout
-- ---------------------------------------------------------------------------
create table if not exists public.registration_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  code_hint text not null,
  role text not null check (role in ('admin','pj','mahasiswa')),
  course_id uuid references public.courses(id) on delete set null,
  note text,
  is_active boolean not null default true,
  used_by uuid references public.users(id) on delete set null,
  used_at timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_codes_role on public.registration_codes(role);
create index if not exists idx_codes_unused
  on public.registration_codes(is_active, used_at);

create table if not exists public.code_attempts (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now(),
  blocked_until timestamptz
);

create table if not exists public.login_locks (
  key text primary key,
  display_name text not null,
  attempts integer not null default 0,
  locked_at timestamptz,
  last_attempt_at timestamptz not null default now()
);

create table if not exists public.pj_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  parts text not null,
  link text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, meeting_id)
);
create index if not exists idx_pj_reminders_user on public.pj_reminders(user_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists idx_push_user on public.push_subscriptions(user_id);

-- Recovery requests for forgotten access codes (no old code stored/revealed)
create table if not exists public.access_code_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  full_name text not null,
  contact text,
  matched boolean not null default false,
  status text not null default 'pending' check (status in ('pending','resolved','rejected')),
  note text,
  resolved_by uuid references public.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_recovery_status on public.access_code_recovery_requests(status, created_at desc);
create index if not exists idx_recovery_user on public.access_code_recovery_requests(user_id);

-- Per-user notification preferences (in-app/push category toggles)
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  push_enabled boolean not null default true,
  task_reminders boolean not null default true,
  announcements boolean not null default true,
  schedule_changes boolean not null default true,
  attendance_reminders boolean not null default true,
  recovery_alerts boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at triggers (parity with the SQLite build)
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'users','students','courses','meetings','tasks','presentations','announcements'
  ] loop
    execute format('drop trigger if exists trg_%s_touch on public.%I', t, t);
    execute format(
      'create trigger trg_%s_touch before update on public.%I
       for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Lock everything down. Service role bypasses RLS; anon/authenticated get
-- nothing. The app performs role checks in server code before every query.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'users','sessions','theme_preferences','semesters','students','courses',
    'pj_assignments','pj_assignment_history','course_students','meetings',
    'attendance','meeting_notes','files','tasks','presentations','announcements',
    'materials','notifications','activity_logs','registration_codes',
    'code_attempts','login_locks','pj_reminders','push_subscriptions',
    'access_code_recovery_requests','notification_preferences'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Grants: the server (service_role) owns all access. Older copies of the
-- schema granted privileges only to anon/authenticated, which made service_role
-- fail with "permission denied"; restore them explicitly.
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Private storage bucket for uploaded course files
-- Object layout: course-files/<file_id>/<original filename>
-- No storage.objects policies: only the service role can read/write.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('course-files', 'course-files', false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Done. Next: run scripts/migrate-to-supabase.mjs to copy existing data.
-- ---------------------------------------------------------------------------
