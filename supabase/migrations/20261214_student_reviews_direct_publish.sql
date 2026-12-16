-- Remove review moderation and allow authenticated Google users to publish
-- their own reviews immediately. Existing unpublished rows remain intact and
-- can only be made public by their owner or through the normal app flow.

begin;

-- Keep older submissions private, but move them into the editable draft state.
update public.student_reviews
set status = 'draft'
where status in ('pending', 'rejected');

alter table public.student_reviews
  drop constraint if exists student_reviews_status_check;
alter table public.student_reviews
  add constraint student_reviews_status_check check (status in ('draft', 'published'));

drop policy if exists "Google users can read published own and moderation reviews"
  on public.student_reviews;
drop policy if exists "Google users can read published and own student reviews"
  on public.student_reviews;
create policy "Google users can read published and own student reviews"
  on public.student_reviews for select to authenticated
  using (
    status = 'published'
    or author_id = (select auth.uid())
  );

drop policy if exists "Google users can create own review drafts or requests"
  on public.student_reviews;
drop policy if exists "Google users can create own review drafts or publish immediately"
  on public.student_reviews;
create policy "Google users can create own review drafts or publish immediately"
  on public.student_reviews for insert to authenticated
  with check (
    (select public.is_google_authenticated_user())
    and author_id = (select auth.uid())
    and status in ('draft', 'published')
  );

drop policy if exists "Authors can edit drafts and resubmit rejected reviews"
  on public.student_reviews;
drop policy if exists "Authors can edit own unpublished student reviews"
  on public.student_reviews;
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

drop policy if exists "Review administrator can moderate pending reviews"
  on public.student_reviews;
drop function if exists public.is_student_review_admin();

commit;
