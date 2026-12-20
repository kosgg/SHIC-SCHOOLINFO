-- Allow Google users to delete their own custom nodes.
-- Keep child nodes, information posts, and reviews from becoming orphaned.

begin;

grant delete on public.school_map_nodes to authenticated;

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

commit;
