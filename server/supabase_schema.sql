-- Run this in Supabase SQL Editor to create the required tables.
-- It matches the tables your existing API expects.

create table if not exists public.users (
  id bigserial primary key,
  full_name text not null,
  email text not null unique,
  college text,
  password text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.internship_applications (
  id bigserial primary key,
  user_id bigint not null references public.users(id) on delete cascade,
  company_name text not null,
  role text not null,
  platform text,
  application_date text not null,
  deadline_date text,
  status text not null default 'Applied',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.diary_entries (
  id bigserial primary key,
  user_id bigint not null references public.users(id) on delete cascade,
  date text not null,
  work_done text,
  skills_learned text,
  remarks text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id bigserial primary key,
  user_id bigint not null references public.users(id) on delete cascade,
  message text not null,
  type text not null default 'deadline',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

