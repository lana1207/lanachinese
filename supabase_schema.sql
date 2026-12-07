-- =========================================================
-- HANYU CLASS - CAU TRUC CO SO DU LIEU SUPABASE
-- Copy toan bo noi dung file nay dan vao SQL Editor -> Run
-- =========================================================

-- 1. Bang ho so nguoi dung (Giao vien & Hoc sinh)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text not null,
  role text not null default 'student' check (role in ('teacher', 'student')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Tu dong tao profile khi co nguoi dang ky tai khoan moi
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'student'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Bang Bai hoc (On tap PDF, Video, Tu vung)
create table if not exists public.lessons (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text default '',
  video_url text default '',
  pdf_url text default '',
  vocab_json jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Bang Bai tap (Trac nghiem, Thu am noi, Viet chu Han)
create table if not exists public.assignments (
  id uuid default gen_random_uuid() primary key,
  lesson_id uuid references public.lessons(id) on delete set null,
  title text not null,
  type text not null check (type in ('quiz', 'speaking', 'handwriting')),
  instructions text default '',
  quiz_json jsonb default '[]'::jsonb,
  due_date date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Bang Bai nop & Tien do hoc vien
create table if not exists public.submissions (
  id uuid default gen_random_uuid() primary key,
  assignment_id uuid references public.assignments(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  quiz_answers jsonb default '[]'::jsonb,
  score integer,
  max_score integer,
  file_url text default '',
  teacher_feedback text default '',
  status text not null default 'submitted' check (status in ('submitted', 'graded')),
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(assignment_id, student_id)
);

-- 5. Bat Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

-- Helper kiem tra giao vien
create or replace function public.is_teacher()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$ language sql security definer;

-- Policies cho profiles
create policy "Xem profile ban than hoac giao vien xem tat ca"
  on public.profiles for select
  using (auth.uid() = id or public.is_teacher());

create policy "Cap nhat ten ban than"
  on public.profiles for update
  using (auth.uid() = id);

-- Policies cho lessons
create policy "Nguoi dang nhap xem duoc bai hoc"
  on public.lessons for select
  using (auth.role() = 'authenticated');

create policy "Giao vien quan ly bai hoc"
  on public.lessons for all
  using (public.is_teacher());

-- Policies cho assignments
create policy "Nguoi dang nhap xem duoc bai tap"
  on public.assignments for select
  using (auth.role() = 'authenticated');

create policy "Giao vien quan ly bai tap"
  on public.assignments for all
  using (public.is_teacher());

-- Policies cho submissions
create policy "Hoc sinh xem bai nop cua minh, giao vien xem tat ca"
  on public.submissions for select
  using (auth.uid() = student_id or public.is_teacher());

create policy "Hoc sinh nop bai cua minh"
  on public.submissions for insert
  with check (auth.uid() = student_id);

create policy "Hoc sinh sua bai nop cua minh hoac giao vien cham bai"
  on public.submissions for update
  using (auth.uid() = student_id or public.is_teacher());

-- 6. Tao Storage Bucket luu anh chu Han, file thu am va PDF
insert into storage.buckets (id, name, public)
values ('homework-files', 'homework-files', true)
on conflict (id) do nothing;

create policy "Cho phep nguoi dang nhap tai file len"
  on storage.objects for insert
  with check (bucket_id = 'homework-files' and auth.role() = 'authenticated');

create policy "Cho phep xem file trong homework-files"
  on storage.objects for select
  using (bucket_id = 'homework-files');
