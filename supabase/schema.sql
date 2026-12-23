-- =========================================================
-- 11Z CLASS MEMORIES — SUPABASE DATABASE SCHEMA & RLS
-- Supabase Dashboard -> SQL Editor-da bu skripti işə salın.
-- =========================================================

-- Extensions
create extension if not exists "pgcrypto";

-- =========================================================
-- 1. TABLES
-- =========================================================

create table if not exists public.teachers (
    id uuid primary key default gen_random_uuid(),
    full_name text not null,
    subject text default '',
    description text default '',
    photo_url text default '',
    created_at timestamptz not null default now()
);

create table if not exists public.students (
    id uuid primary key default gen_random_uuid(),
    auth_id uuid unique references auth.users(id) on delete set null,
    username text not null unique,
    email text,
    full_name text not null,
    nickname text default '',
    bio text default '',
    note text default '',
    avatar_url text default '',
    role text not null default 'member' check (role in ('member', 'admin')),
    best_friend_id uuid references public.students(id) on delete set null,
    favourite_teacher_id uuid references public.teachers(id) on delete set null,
    created_at timestamptz not null default now()
);

create table if not exists public.themes (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    description text default '',
    cover_url text default '',
    visibility text not null default 'public' check (visibility in ('public', 'private')),
    created_at timestamptz not null default now()
);

create table if not exists public.posts (
    id uuid primary key default gen_random_uuid(),
    author_id uuid references public.students(id) on delete cascade,
    media_url text not null,
    media_type text not null default 'photo' check (media_type in ('photo', 'video')),
    caption text default '',
    visibility text not null default 'public' check (visibility in ('public', 'private')),
    created_at timestamptz not null default now()
);

create table if not exists public.theme_items (
    id uuid primary key default gen_random_uuid(),
    theme_id uuid not null references public.themes(id) on delete cascade,
    post_id uuid not null references public.posts(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (theme_id, post_id)
);

create table if not exists public.comments (
    id uuid primary key default gen_random_uuid(),
    post_id uuid not null references public.posts(id) on delete cascade,
    author_id uuid references public.students(id) on delete cascade,
    content text not null,
    created_at timestamptz not null default now()
);

create table if not exists public.likes (
    id uuid primary key default gen_random_uuid(),
    post_id uuid not null references public.posts(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (post_id, student_id)
);

create table if not exists public.memories (
    id uuid primary key default gen_random_uuid(),
    year_label text not null,
    title text not null,
    description text default '',
    sort_order integer not null default 0,
    created_at timestamptz not null default now()
);

create table if not exists public.awards (
    id uuid primary key default gen_random_uuid(),
    icon text not null default '🏆',
    title text not null,
    description text default '',
    created_at timestamptz not null default now()
);

create table if not exists public.letters (
    id uuid primary key default gen_random_uuid(),
    author_id uuid references public.students(id) on delete set null,
    recipient_type text not null default 'self' check (recipient_type in ('self', 'class', 'student')),
    recipient_student_id uuid references public.students(id) on delete set null,
    title text not null,
    content text not null,
    open_at timestamptz not null,
    created_at timestamptz not null default now()
);

create table if not exists public.settings (
    key text primary key,
    value text default ''
);

-- Default settings
insert into public.settings (key, value) values
    ('class_name', '11Z'),
    ('est_year', '2024'),
    ('graduation_date', ''),
    ('new_year_date', ''),
    ('home_image', ''),
    ('class_teacher_id', ''),
    ('representative_id', '')
on conflict (key) do nothing;

-- =========================================================
-- 2. HELPER FUNCTIONS (SECURITY DEFINER)
-- =========================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.students
        where auth_id = auth.uid()
          and role = 'admin'
    );
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
    select id
    from public.students
    where auth_id = auth.uid()
    limit 1;
$$;

-- Safe username -> email lookup for login (avoids exposing full students.email column publicly)
create or replace function public.get_login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = public
as $$
    select email
    from public.students
    where lower(username) = lower(trim(p_username))
    limit 1;
$$;

grant execute on function public.get_login_email(text) to anon, authenticated;

-- Public-safe view for students (without email/auth_id leakage)
create or replace view public.students_public as
select
    id,
    username,
    full_name,
    nickname,
    bio,
    note,
    avatar_url,
    role,
    best_friend_id,
    favourite_teacher_id,
    created_at
from public.students;

grant select on public.students_public to anon, authenticated;

-- Safe view for letters: hides content until open_at is reached!
create or replace view public.letters_safe as
select
    id,
    author_id,
    recipient_type,
    recipient_student_id,
    title,
    case
        when open_at <= now() or public.is_admin() then content
        else null
    end as content,
    open_at,
    created_at
from public.letters
where
    recipient_type = 'class'
    or author_id = public.current_student_id()
    or recipient_student_id = public.current_student_id()
    or public.is_admin();

grant select on public.letters_safe to authenticated;

-- =========================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- =========================================================

alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.themes enable row level security;
alter table public.posts enable row level security;
alter table public.theme_items enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.memories enable row level security;
alter table public.awards enable row level security;
alter table public.letters enable row level security;
alter table public.settings enable row level security;

-- Teachers: everyone can read, only admin can write
create policy "teachers_select_all" on public.teachers for select using (true);
create policy "teachers_admin_all" on public.teachers for all using (public.is_admin()) with check (public.is_admin());

-- Students: authenticated users can read own row or all via admin;
-- NOTE: for guest mode UI, prefer querying public.students_public view (no emails).
create policy "students_select_authenticated" on public.students for select using (auth.role() = 'authenticated');
create policy "students_update_self" on public.students for update
    using (auth_id = auth.uid() or public.is_admin())
    with check (
        (auth_id = auth.uid() and role = (select role from public.students where id = students.id))
        or public.is_admin()
    );
create policy "students_admin_insert" on public.students for insert with check (public.is_admin());
create policy "students_admin_delete" on public.students for delete using (public.is_admin());

-- Themes: public themes visible to everyone, private to authenticated members
create policy "themes_select" on public.themes for select
    using (visibility = 'public' or auth.role() = 'authenticated');
create policy "themes_admin_all" on public.themes for all using (public.is_admin()) with check (public.is_admin());

-- Posts: public posts visible to everyone, private to authenticated members
create policy "posts_select" on public.posts for select
    using (visibility = 'public' or auth.role() = 'authenticated');
create policy "posts_insert_member" on public.posts for insert
    with check (author_id = public.current_student_id() or public.is_admin());
create policy "posts_update_owner_or_admin" on public.posts for update
    using (author_id = public.current_student_id() or public.is_admin())
    with check (author_id = public.current_student_id() or public.is_admin());
create policy "posts_delete_owner_or_admin" on public.posts for delete
    using (author_id = public.current_student_id() or public.is_admin());

-- Theme items
create policy "theme_items_select" on public.theme_items for select using (
    exists (
        select 1 from public.themes t
        where t.id = theme_items.theme_id
          and (t.visibility = 'public' or auth.role() = 'authenticated')
    )
);
create policy "theme_items_insert_member" on public.theme_items for insert
    with check (auth.role() = 'authenticated');
create policy "theme_items_delete_admin" on public.theme_items for delete
    using (
        public.is_admin()
        or exists (
            select 1 from public.posts p
            where p.id = theme_items.post_id
              and p.author_id = public.current_student_id()
        )
    );

-- Comments: read on visible posts, write only authenticated members
create policy "comments_select" on public.comments for select using (
    exists (
        select 1 from public.posts p
        where p.id = comments.post_id
          and (p.visibility = 'public' or auth.role() = 'authenticated')
    )
);
create policy "comments_insert_member" on public.comments for insert
    with check (author_id = public.current_student_id());
create policy "comments_delete_owner_or_admin" on public.comments for delete
    using (author_id = public.current_student_id() or public.is_admin());

-- Likes
create policy "likes_select" on public.likes for select using (true);
create policy "likes_insert_member" on public.likes for insert
    with check (student_id = public.current_student_id());
create policy "likes_delete_owner" on public.likes for delete
    using (student_id = public.current_student_id() or public.is_admin());

-- Memories (Timeline) & Awards
create policy "memories_select_all" on public.memories for select using (true);
create policy "memories_admin_all" on public.memories for all using (public.is_admin()) with check (public.is_admin());

create policy "awards_select_all" on public.awards for select using (true);
create policy "awards_admin_all" on public.awards for all using (public.is_admin()) with check (public.is_admin());

-- Letters: direct table select only after open_at (members use letters_safe view to list locked titles)
create policy "letters_select_unlocked" on public.letters for select
    using (
        auth.role() = 'authenticated'
        and (
            public.is_admin()
            or (
                open_at <= now()
                and (
                    recipient_type = 'class'
                    or author_id = public.current_student_id()
                    or recipient_student_id = public.current_student_id()
                )
            )
        )
    );
create policy "letters_insert_member" on public.letters for insert
    with check (author_id = public.current_student_id());
create policy "letters_delete_admin" on public.letters for delete
    using (public.is_admin());

-- Settings: public read, admin write
create policy "settings_select_all" on public.settings for select using (true);
create policy "settings_admin_all" on public.settings for all using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.students_public, public.teachers, public.themes, public.posts, public.theme_items, public.comments, public.likes, public.memories, public.awards, public.settings to anon, authenticated;
grant select, insert, update, delete on public.teachers, public.students, public.themes, public.posts, public.theme_items, public.comments, public.likes, public.memories, public.awards, public.letters, public.settings to authenticated;
grant select on public.letters_safe to authenticated;

-- =========================================================
-- 4. STORAGE BUCKET ("media")
-- =========================================================

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy "media_public_read" on storage.objects for select
    using (bucket_id = 'media');

create policy "media_auth_upload" on storage.objects for insert
    with check (bucket_id = 'media' and auth.role() = 'authenticated');

create policy "media_owner_or_admin_delete" on storage.objects for delete
    using (bucket_id = 'media' and (owner = auth.uid() or public.is_admin()));
