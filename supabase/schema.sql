-- ============================================================================
-- Ruang Kuliah Digital — Supabase schema (production target)
-- ----------------------------------------------------------------------------
-- The application currently persists to local SQLite (node:sqlite) so it runs
-- with zero external setup. This file is the ready-to-apply Supabase schema
-- with Row Level Security for the migration described in README.md.
--
-- IMPORTANT
--  * Run this in Supabase SQL Editor or via `supabase db push`.
--  * Create auth users through Supabase Auth; the trigger below mirrors each
--    auth user into public.users.
--  * Never use the service_role key in the browser.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Core identity
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nim text,
  full_name text not null,
  role text not null default 'mahasiswa'
    check (role in ('admin', 'pj', 'mahasiswa')),
  is_active boolean not null default true,
  -- Access code (managed by admins). Raw codes are never stored: the server
  -- keeps only sha256(pepper:code) plus a masked hint for admin lists.
  access_code_hash text unique,
  access_code_hint text,
  access_code_updated_at timestamptz,
  access_code_disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_users_nim on public.users(nim) where nim is not null;

create table if not exists public.theme_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  theme text not null default 'lavender'
    check (theme in ('lavender','sage','pink','blue','cream','light','dark')),
  updated_at timestamptz not null default now()
);

-- Optionally keep sessions in Supabase; the local app uses hashed session
-- tokens. In production Supabase Auth sessions replace this table, but it is
-- included for parity with the local schema.
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_sessions_user on public.sessions(user_id);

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
  on public.semesters (is_active) where is_active;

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
  total_meetings integer not null default 16 check (total_meetings between 1 and 60),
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

-- Append-only PJ assignment trail. At most one row per course has ended_at
-- null (the active assignment); snapshots keep history after account deletion.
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
create index if not exists idx_pj_history_course on public.pj_assignment_history(course_id);
create index if not exists idx_pj_history_user on public.pj_assignment_history(user_id);
create unique index if not exists idx_pj_history_open
  on public.pj_assignment_history(course_id) where ended_at is null;

create table if not exists public.course_students (
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, student_id)
);
create index if not exists idx_course_students_student on public.course_students(student_id);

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

-- File metadata. In Supabase, store the object in Storage and keep its path
-- here; the local app stores bytes under storage/uploads instead.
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
create index if not exists idx_presentations_course on public.presentations(course_id);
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
create index if not exists idx_announcements_course on public.announcements(course_id);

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
create index if not exists idx_notifications_user on public.notifications(user_id, is_read);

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
-- Access codes (reusable, hashed, server-validated)
-- ---------------------------------------------------------------------------
-- Codes live on public.users (access_code_hash / hint / disabled). Raw codes
-- are NEVER stored: the server hashes the normalized code with a secret pepper
-- (ACCESS_CODE_PEPPER) and stores only `access_code_hash`. The hint is a masked
-- display value (e.g. ABCD-••••-JKLM) for admin lists and the owner's profile.
-- Only the server (service_role) writes these columns; admins reset/replace
-- codes through server actions.

-- Failed-attempt throttling, keyed by normalized name + hashed IP. Only the
-- server touches this table.
create table if not exists public.code_attempts (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now(),
  blocked_until timestamptz
);

-- ---------------------------------------------------------------------------
-- Web Push subscriptions (one row per device)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER to avoid recursive RLS evaluation)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.users
     where id = auth.uid() and role = 'admin' and is_active
  );
$$;

create or replace function public.is_course_pj(p_course uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.pj_assignments
     where course_id = p_course and user_id = auth.uid()
  );
$$;

create or replace function public.is_enrolled(p_course uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.course_students cs
      join public.students st on st.id = cs.student_id
     where cs.course_id = p_course and st.user_id = auth.uid()
  );
$$;

create or replace function public.can_access_course(p_course uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or public.is_course_pj(p_course)
      or public.is_enrolled(p_course);
$$;

create or replace function public.can_manage_course(p_course uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin() or public.is_course_pj(p_course);
$$;

-- Student-level helpers are SECURITY DEFINER so policies never evaluate each
-- other recursively (students -> course_students -> students ...).
create or replace function public.is_self_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.students
     where id = p_student and user_id = auth.uid()
  );
$$;

create or replace function public.can_read_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or public.is_self_student(p_student)
      or exists (
        select 1
          from public.course_students cs
          join public.pj_assignments pa on pa.course_id = cs.course_id
         where cs.student_id = p_student and pa.user_id = auth.uid()
      );
$$;

create or replace function public.meeting_course(p_meeting uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select course_id from public.meetings where id = p_meeting;
$$;

create or replace function public.can_manage_meeting(p_meeting uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.can_manage_course(public.meeting_course(p_meeting));
$$;

-- updated_at helper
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

-- Mirror new auth users into public.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''), '@', 1)),
    'mahasiswa'
  )
  on conflict (id) do nothing;

  insert into public.theme_preferences (user_id, theme)
  values (new.id, 'lavender')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.theme_preferences enable row level security;
alter table public.sessions enable row level security;
alter table public.semesters enable row level security;
alter table public.students enable row level security;
alter table public.courses enable row level security;
alter table public.pj_assignments enable row level security;
alter table public.pj_assignment_history enable row level security;
alter table public.course_students enable row level security;
alter table public.meetings enable row level security;
alter table public.attendance enable row level security;
alter table public.meeting_notes enable row level security;
alter table public.files enable row level security;
alter table public.tasks enable row level security;
alter table public.presentations enable row level security;
alter table public.announcements enable row level security;
alter table public.materials enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.code_attempts enable row level security;
alter table public.push_subscriptions enable row level security;

-- users ---------------------------------------------------------------------
create policy "users read self or admin" on public.users
  for select using (id = auth.uid() or public.is_admin());
create policy "users update self" on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "users admin write" on public.users
  for all using (public.is_admin()) with check (public.is_admin());

-- Users may edit their own profile but never promote themselves or toggle
-- their own active flag. Service-role operations (auth.uid() is null) bypass
-- this guard.
create or replace function public.guard_user_privileges()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Peran hanya dapat diubah oleh admin.';
    end if;
    if new.is_active is distinct from old.is_active then
      raise exception 'Status akun hanya dapat diubah oleh admin.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_users_guard on public.users;
create trigger trg_users_guard
  before update on public.users
  for each row execute function public.guard_user_privileges();

-- theme_preferences ---------------------------------------------------------
create policy "theme self" on public.theme_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- sessions ------------------------------------------------------------------
create policy "sessions self" on public.sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- semesters -----------------------------------------------------------------
create policy "semesters read authenticated" on public.semesters
  for select using (auth.uid() is not null);
create policy "semesters admin write" on public.semesters
  for all using (public.is_admin()) with check (public.is_admin());

-- students ------------------------------------------------------------------
create policy "students read related" on public.students
  for select using (public.can_read_student(id));
create policy "students admin write" on public.students
  for all using (public.is_admin()) with check (public.is_admin());

-- courses -------------------------------------------------------------------
create policy "courses read members" on public.courses
  for select using (public.can_access_course(id) or public.is_enrolled(id));
create policy "courses admin write" on public.courses
  for all using (public.is_admin()) with check (public.is_admin());

-- pj_assignments ------------------------------------------------------------
create policy "pj assignments read" on public.pj_assignments
  for select using (user_id = auth.uid() or public.is_admin());
create policy "pj assignments admin write" on public.pj_assignments
  for all using (public.is_admin()) with check (public.is_admin());

-- pj_assignment_history ------------------------------------------------------
create policy "pj history admin only" on public.pj_assignment_history
  for all using (public.is_admin()) with check (public.is_admin());

-- course_students -----------------------------------------------------------
create policy "course students read" on public.course_students
  for select using (
    public.is_admin()
    or public.is_course_pj(course_id)
    or public.is_self_student(student_id)
  );
create policy "course students admin write" on public.course_students
  for all using (public.is_admin()) with check (public.is_admin());

-- meetings ------------------------------------------------------------------
create policy "meetings read members" on public.meetings
  for select using (public.can_access_course(course_id));
create policy "meetings managers write" on public.meetings
  for all using (public.can_manage_course(course_id))
  with check (public.can_manage_course(course_id));

-- attendance ----------------------------------------------------------------
create policy "attendance read" on public.attendance
  for select using (
    public.is_admin()
    or public.can_manage_meeting(meeting_id)
    or public.is_self_student(student_id)
  );
create policy "attendance managers write" on public.attendance
  for all using (public.can_manage_meeting(meeting_id))
  with check (public.can_manage_meeting(meeting_id));

-- meeting_notes -------------------------------------------------------------
create policy "meeting notes read members" on public.meeting_notes
  for select using (
    public.can_access_course(public.meeting_course(meeting_id))
  );
create policy "meeting notes managers write" on public.meeting_notes
  for all using (public.can_manage_meeting(meeting_id))
  with check (public.can_manage_meeting(meeting_id));

-- files ---------------------------------------------------------------------
create policy "files read authenticated" on public.files
  for select using (auth.uid() is not null);
create policy "files managers write" on public.files
  for all using (public.is_admin() or uploaded_by = auth.uid())
  with check (public.is_admin() or uploaded_by = auth.uid());

-- tasks ---------------------------------------------------------------------
create policy "tasks read members" on public.tasks
  for select using (public.can_access_course(course_id));
create policy "tasks managers write" on public.tasks
  for all using (public.can_manage_course(course_id))
  with check (public.can_manage_course(course_id));

-- presentations -------------------------------------------------------------
create policy "presentations read members" on public.presentations
  for select using (public.can_access_course(course_id));
create policy "presentations managers write" on public.presentations
  for all using (public.can_manage_course(course_id))
  with check (public.can_manage_course(course_id));

-- announcements -------------------------------------------------------------
create policy "announcements read" on public.announcements
  for select using (
    course_id is null or public.can_access_course(course_id)
  );
create policy "announcements managers write" on public.announcements
  for all using (
    public.is_admin() or (course_id is not null and public.is_course_pj(course_id))
  )
  with check (
    public.is_admin() or (course_id is not null and public.is_course_pj(course_id))
  );

-- materials -----------------------------------------------------------------
create policy "materials read members" on public.materials
  for select using (public.can_access_course(course_id));
create policy "materials managers write" on public.materials
  for all using (public.can_manage_course(course_id))
  with check (public.can_manage_course(course_id));

-- notifications -------------------------------------------------------------
create policy "notifications self" on public.notifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- activity_logs -------------------------------------------------------------
create policy "activity admin read" on public.activity_logs
  for select using (public.is_admin());
create policy "activity insert authenticated" on public.activity_logs
  for insert with check (auth.uid() is not null and user_id = auth.uid());

-- access_code columns on users ------------------------------------------------
-- Admins may read/update account rows through existing users policies; the
-- hash itself is only useful to the server. Raw codes are never exposed.
-- code_attempts: no policy on purpose. RLS denies every anon/authenticated
-- request; only service_role (server) can read or write throttling state.

-- push_subscriptions --------------------------------------------------------
create policy "push subscriptions self" on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Service-role-only access-code helpers
-- ---------------------------------------------------------------------------
-- Access codes are verified by the server (service_role): it normalizes the
-- input, computes sha256(`${ACCESS_CODE_PEPPER}:${code}`), and compares it with
-- users.access_code_hash using a constant-time comparison while
-- access_code_disabled is false. Codes are reusable, so no claim/consume
-- function exists. Failed attempts are recorded in code_attempts (10 per name +
-- IP per 15 minutes). Admin create/reset actions write the new hash and hint and
-- must never log or return the raw code after it is shown once.

-- ---------------------------------------------------------------------------
-- Storage (optional): create a private bucket for course files
-- Object layout convention: course-files/<course_id>/<filename>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('course-files', 'course-files', false)
on conflict (id) do nothing;

create or replace function public.storage_course_id(object_name text)
returns uuid
language plpgsql stable
as $$
declare
  folders text[];
  candidate text;
begin
  folders := storage.foldername(object_name);
  if folders is null or array_length(folders, 1) is null then
    return null;
  end if;
  candidate := folders[1];
  if candidate ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return candidate::uuid;
  end if;
  return null;
end;
$$;

drop policy if exists "course files read authenticated" on storage.objects;
drop policy if exists "course files upload managers" on storage.objects;
drop policy if exists "course files read members" on storage.objects;
drop policy if exists "course files manage managers" on storage.objects;

create policy "course files read members"
  on storage.objects for select
  using (
    bucket_id = 'course-files'
    and public.can_access_course(public.storage_course_id(name))
  );

create policy "course files manage managers"
  on storage.objects for all
  using (
    bucket_id = 'course-files'
    and public.can_manage_course(public.storage_course_id(name))
  )
  with check (
    bucket_id = 'course-files'
    and public.can_manage_course(public.storage_course_id(name))
  );

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
