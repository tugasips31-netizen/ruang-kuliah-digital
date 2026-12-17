-- Additive migration for access/profile/recovery/notification prefs.
-- Safe to run multiple times. Does NOT delete or modify existing data.

alter table public.users add column if not exists phone text;
alter table public.users add column if not exists avatar_url text;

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

alter table public.access_code_recovery_requests enable row level security;
alter table public.notification_preferences enable row level security;
revoke all on public.access_code_recovery_requests from anon, authenticated;
revoke all on public.notification_preferences from anon, authenticated;
