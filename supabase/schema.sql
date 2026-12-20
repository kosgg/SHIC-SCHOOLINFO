-- Public articles and map contributions require a verified Google login to write.

create schema if not exists private;

-- Legacy allowlist data is retained for compatibility; active write policies
-- no longer consult this table.
create table if not exists private.writer_allowlist (
  email text primary key check (email = lower(email))
);

revoke all on schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

create or replace function public.is_google_authenticated_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as u
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
      and exists (
        select 1
        from auth.identities as i
        where i.user_id = u.id
          and i.provider = 'google'
      )
  );
$$;

revoke all on function public.is_google_authenticated_user() from public, anon, authenticated;
grant execute on function public.is_google_authenticated_user() to authenticated;

create table if not exists public.school_articles (
  id uuid primary key default gen_random_uuid(),
  node_id text not null,
  title text not null check (length(title) between 1 and 160),
  body text not null check (length(body) between 1 and 20000),
  source_url text,
  published boolean not null default true,
  author_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists school_articles_node_created_idx
  on public.school_articles (node_id, created_at desc);

create or replace function public.touch_school_article_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists school_articles_touch_updated_at on public.school_articles;
create trigger school_articles_touch_updated_at
  before update on public.school_articles
  for each row execute function public.touch_school_article_updated_at();

alter table public.school_articles enable row level security;
alter table public.school_articles force row level security;

revoke all on public.school_articles from public, anon, authenticated;
grant select on public.school_articles to anon, authenticated;
grant insert, update, delete on public.school_articles to authenticated;

drop policy if exists "Public can read published school articles" on public.school_articles;
create policy "Public can read published school articles"
  on public.school_articles for select to anon
  using (published);

drop policy if exists "Signed-in users can read published or authorized drafts" on public.school_articles;
drop policy if exists "Signed-in users can read published articles and own drafts" on public.school_articles;
create policy "Signed-in users can read published articles and own drafts"
  on public.school_articles for select to authenticated
  using (
    published
    or author_id = (select auth.uid())
  );

drop policy if exists "Authorized school writers can create articles" on public.school_articles;
drop policy if exists "Authorized writers can create articles" on public.school_articles;
drop policy if exists "Signed-in users can create articles during writing periods" on public.school_articles;
drop policy if exists "Google users can publish articles immediately" on public.school_articles;
create policy "Google users can publish articles immediately"
  on public.school_articles for insert to authenticated
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
    and published
  );

drop policy if exists "Authorized school writers can update articles" on public.school_articles;
drop policy if exists "Authorized writers can update articles" on public.school_articles;
drop policy if exists "Authors can update articles during writing periods" on public.school_articles;
drop policy if exists "Authors can update and publish their articles" on public.school_articles;
create policy "Authors can update and publish their articles"
  on public.school_articles for update to authenticated
  using (
    author_id = (select auth.uid())
    and (select public.is_google_authenticated_user())
  )
  with check (
    author_id = (select auth.uid())
    and (select public.is_google_authenticated_user())
    and published
  );

drop policy if exists "Authorized school writers can delete articles" on public.school_articles;
drop policy if exists "Authorized writers can delete articles" on public.school_articles;
drop policy if exists "Authors can delete articles during writing periods" on public.school_articles;
drop policy if exists "Authors can delete their articles" on public.school_articles;
create policy "Authors can delete their articles"
  on public.school_articles for delete to authenticated
  using (
    author_id = (select auth.uid())
    and (select public.is_google_authenticated_user())
  );

-- Existing private.writer_allowlist rows are retained but do not affect these policies.

-- User-created child nodes for the school information map.
create table if not exists public.school_map_nodes (
  id uuid primary key default gen_random_uuid(),
  parent_node_id text not null,
  title text not null check (length(btrim(title)) between 1 and 100),
  summary text not null check (length(btrim(summary)) between 1 and 180),
  guidance text not null default '' check (length(guidance) <= 10000),
  source_url text,
  author_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists school_map_nodes_parent_created_idx
  on public.school_map_nodes (parent_node_id, created_at);

create or replace function public.validate_school_map_node_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_node_id = any (array[
    'home', 'school', 'facilities', 'calendar', 'activities',
    'school-intro', 'school-symbols', 'curriculum', 'contact',
    'library', 'shared-spaces', 'student-support', 'school-map',
    'year-calendar', 'events', 'assessment', 'clubs',
    'student-council', 'join-activities',
    'student-reviews', 'student-reviews-browse',
    'club-humanities', 'club-sciences', 'club-arts-sports'
  ])
    or new.parent_node_id ~ '^club-(humanities-(0[1-7])|sciences-(0[1-9]|1[0-3])|arts-sports-(0[1-5]))$' then
    return new;
  end if;

  if exists (
    select 1
    from public.school_map_nodes as parent_node
    where parent_node.id::text = new.parent_node_id
  ) then
    return new;
  end if;

  raise exception 'Parent node does not exist' using errcode = '23503';
end;
$$;

revoke all on function public.validate_school_map_node_parent() from public, anon, authenticated;

drop trigger if exists school_map_nodes_validate_parent on public.school_map_nodes;
create trigger school_map_nodes_validate_parent
  before insert on public.school_map_nodes
  for each row execute function public.validate_school_map_node_parent();

alter table public.school_map_nodes enable row level security;
alter table public.school_map_nodes force row level security;

revoke all on public.school_map_nodes from public, anon, authenticated;
grant select on public.school_map_nodes to anon, authenticated;
grant insert (parent_node_id, title, summary, guidance, source_url)
  on public.school_map_nodes to authenticated;
grant delete on public.school_map_nodes to authenticated;

drop policy if exists "Anyone can read school map nodes" on public.school_map_nodes;
create policy "Anyone can read school map nodes"
  on public.school_map_nodes for select to anon, authenticated
  using (true);

drop policy if exists "Google users can add child nodes during writing periods" on public.school_map_nodes;
drop policy if exists "Google users can add child nodes immediately" on public.school_map_nodes;
create policy "Google users can add child nodes immediately"
  on public.school_map_nodes for insert to authenticated
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
  );

drop policy if exists "Google users can delete own child nodes" on public.school_map_nodes;
create policy "Google users can delete own child nodes"
  on public.school_map_nodes for delete to authenticated
  using (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
  );

create or replace function public.prevent_linked_school_map_node_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_related_reviews boolean := false;
begin
  if exists (
    select 1 from public.school_map_nodes
    where parent_node_id = old.id::text
  ) or exists (
    select 1 from public.school_articles
    where node_id = old.id::text
  ) then
    raise exception 'Node has linked child nodes or information posts' using errcode = '23503';
  end if;

  if to_regclass('public.student_reviews') is not null then
    execute 'select exists (select 1 from public.student_reviews where node_id = $1)'
      into has_related_reviews
      using old.id::text;
    if has_related_reviews then
      raise exception 'Node has linked student reviews' using errcode = '23503';
    end if;
  end if;

  return old;
end;
$$;

revoke all on function public.prevent_linked_school_map_node_delete() from public, anon, authenticated;

drop trigger if exists school_map_nodes_prevent_linked_delete on public.school_map_nodes;
create trigger school_map_nodes_prevent_linked_delete
  before delete on public.school_map_nodes
  for each row execute function public.prevent_linked_school_map_node_delete();

-- Student reviews are stored separately from official information articles.
create table if not exists public.student_reviews (
  id uuid primary key default gen_random_uuid(),
  node_id text not null,
  title text not null default '',
  body text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  author_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_reviews_title_length check (char_length(title) <= 40),
  constraint student_reviews_body_length check (char_length(body) <= 300),
  constraint student_reviews_submitted_content check (
    status = 'draft'
    or (
      char_length(btrim(title)) between 1 and 40
      and char_length(btrim(body)) between 1 and 300
    )
  )
);

create index if not exists student_reviews_public_created_idx
  on public.student_reviews (created_at desc)
  where status = 'published';
create index if not exists student_reviews_author_updated_idx
  on public.student_reviews (author_id, updated_at desc);
create index if not exists student_reviews_node_public_created_idx
  on public.student_reviews (node_id, created_at desc)
  where status = 'published';

create or replace function public.touch_student_review_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.touch_student_review_updated_at() from public, anon, authenticated;
drop trigger if exists student_reviews_touch_updated_at on public.student_reviews;
create trigger student_reviews_touch_updated_at
  before update on public.student_reviews
  for each row execute function public.touch_student_review_updated_at();

create or replace function public.get_my_student_reviews()
returns table (
  id uuid,
  node_id text,
  title text,
  body text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.node_id, r.title, r.body, r.status, r.created_at, r.updated_at
  from public.student_reviews as r
  where r.author_id = (select auth.uid())
    and public.is_google_authenticated_user()
  order by r.updated_at desc
  limit 20;
$$;

revoke all on function public.get_my_student_reviews() from public, anon, authenticated;
grant execute on function public.get_my_student_reviews() to authenticated;

alter table public.student_reviews enable row level security;
alter table public.student_reviews force row level security;

revoke all on public.student_reviews from public, anon, authenticated;
revoke select (author_id) on public.student_reviews from public, anon, authenticated;
grant select (id, node_id, title, body, status, created_at, updated_at)
  on public.student_reviews to anon, authenticated;
grant insert (node_id, title, body, status) on public.student_reviews to authenticated;
grant update (node_id, title, body, status) on public.student_reviews to authenticated;

drop policy if exists "Public can read published student reviews" on public.student_reviews;
create policy "Public can read published student reviews"
  on public.student_reviews for select to anon
  using (status = 'published');

drop policy if exists "Google users can read published own and moderation reviews" on public.student_reviews;
drop policy if exists "Google users can read published and own student reviews" on public.student_reviews;
create policy "Google users can read published and own student reviews"
  on public.student_reviews for select to authenticated
  using (
    status = 'published'
    or author_id = (select auth.uid())
  );

drop policy if exists "Google users can create own review drafts or publish immediately" on public.student_reviews;
drop policy if exists "Google users can create own review drafts or requests" on public.student_reviews;
create policy "Google users can create own review drafts or publish immediately"
  on public.student_reviews for insert to authenticated
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
    and status in ('draft', 'published')
  );

drop policy if exists "Authors can edit drafts and resubmit rejected reviews" on public.student_reviews;
drop policy if exists "Authors can edit own unpublished student reviews" on public.student_reviews;
create policy "Authors can edit own unpublished student reviews"
  on public.student_reviews for update to authenticated
  using (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
    and status = 'draft'
  )
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
    and status in ('draft', 'published')
  );

drop policy if exists "Review administrator can moderate pending reviews" on public.student_reviews;
drop policy if exists "Google users can create own review drafts or requests" on public.student_reviews;
drop function if exists public.is_student_review_admin();
