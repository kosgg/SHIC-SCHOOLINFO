-- Allow user-created children under all static nodes currently rendered by content.js.
-- Existing custom-node parents continue to be validated against school_map_nodes.

begin;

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

commit;
