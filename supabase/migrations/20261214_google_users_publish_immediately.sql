-- Require a verified Google login for contributions, with no administrator
-- approval queue or writing-time window. New and edited articles publish at once.
-- Existing article rows and private settings/allowlist data are retained.

begin;

revoke all on function public.is_google_authenticated_user() from public, anon, authenticated;
grant execute on function public.is_google_authenticated_user() to authenticated;

drop policy if exists "Signed-in users can read published articles and own drafts" on public.school_articles;
drop policy if exists "Signed-in users can read published or authorized drafts" on public.school_articles;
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

drop policy if exists "Google users can add child nodes during writing periods" on public.school_map_nodes;
drop policy if exists "Google users can add child nodes immediately" on public.school_map_nodes;
create policy "Google users can add child nodes immediately"
  on public.school_map_nodes for insert to authenticated
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
  );

-- Retain legacy settings and rows, but disable the obsolete scheduling RPCs.
do $$
begin
  if to_regprocedure('public.is_article_admin()') is not null then
    execute 'revoke all on function public.is_article_admin() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.is_article_writing_open()') is not null then
    execute 'revoke all on function public.is_article_writing_open() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.get_article_writing_settings()') is not null then
    execute 'revoke all on function public.get_article_writing_settings() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.set_article_writing_settings(timestamptz,timestamptz,boolean)') is not null then
    execute 'revoke all on function public.set_article_writing_settings(timestamptz,timestamptz,boolean) from public, anon, authenticated';
  end if;
end;
$$;

commit;
