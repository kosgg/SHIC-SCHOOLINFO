-- Separate student reviews from official school information articles.
-- Public visitors can read published reviews; verified Google users can save
-- drafts or publish reviews immediately. Reviews remain separate from articles.

begin;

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

-- Return only the caller's own submissions without exposing author_id through
-- the public REST table endpoint.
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

commit;
