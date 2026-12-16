-- DRAFT - DO NOT APPLY
-- ===================================================================
-- Applied after 0071 and 0072. Spec: docs/backend/communities.md, "Admin communities".
-- ===================================================================
--
-- A Stoa admin (profiles.role = 'admin') can open a community without the
-- 100 followers, so the team can run its own community and try every
-- feature before any creator qualifies. An admin's community opens as a
-- founding community: every channel and tool is unlocked from day one and it
-- carries the Founding badge. Everyone else is unchanged.

create or replace function communities_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  r text;
begin
  new.created_at := now();
  new.member_count := 0;
  if auth.uid() is not null then
    if new.owner_id <> auth.uid() then
      raise exception 'communities: you can only open your own community';
    end if;
    select followers_count, role into n, r from profiles where id = new.owner_id;
    if r = 'admin' then
      new.founding := true;
    else
      if new.founding then
        raise exception 'communities: only Stoa marks a community as founding';
      end if;
      if coalesce(n, 0) < community_open_min_followers() then
        raise exception 'communities: you need % followers on Stoa to open a community', community_open_min_followers();
      end if;
    end if;
  end if;
  return new;
end;
$$;
