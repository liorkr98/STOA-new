-- DRAFT - DO NOT APPLY
-- ===================================================================
-- Krisi applies this after 0071, after review. Spec:
-- docs/backend/communities.md, "The Guard bot".
-- ===================================================================
--
-- The Guard bot: on in every community, always. It reads each message a
-- member posts or edits and holds the ones that look like pumping, scams or
-- personal advice. A held message shows only to its author and to the
-- creator and moderators, who keep it (it joins the chat), hide it or remove
-- it from the review queue. The creator and moderators are never held.
--
-- It runs in the database, so a message sent straight to the API is checked
-- the same way as one sent from the app. It holds, it never deletes: a person
-- always makes the call.

-- Why a message would be held, or null. Order matters: the first match wins.
create or replace function community_guard_reason(p_body text, p_author uuid)
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  b text := lower(coalesce(p_body, ''));
  joined timestamptz;
  host text;
begin
  if btrim(b) = '' then
    return null;
  end if;

  -- Moving people off Stoa: invite links, "DM me", wallet addresses.
  if b ~ '(t\.me/|telegram\.(me|org)/|chat\.whatsapp\.com|wa\.me/|discord\.gg/|discord(app)?\.com/invite)'
     or b ~ '\m(dm|message|text|whatsapp|telegram|signal) me\M'
     or b ~ '\m0x[0-9a-f]{40}\M'
     or b ~ '\m(bc1|[13])[a-hj-np-z0-9]{25,59}\M' then
    return 'link';
  end if;

  -- Pumping: price promises and pressure to get in.
  if b ~ '\m(to the moon|moonshot|next \d+ ?x|\d+ ?x (by|this|next|in|from here)|guaranteed|can''?t lose|cannot lose|risk[- ]free|free money|easy money)\M'
     or b ~ '\m100 ?% (sure|gains?|returns?|profits?)\M'
     or b ~ '\mget in (now|before|early|while)\M'
     or b ~ '\mbefore it (moves|explodes|rips|takes off)\M' then
    return 'pump';
  end if;

  -- Personal advice: telling someone what to do with their money.
  if b ~ '\myou (should|must|need to|have to|gotta) (buy|sell|short|load up|get out|go long|go all in)\M'
     or b ~ '\m(buy|sell) (it |this |them )?(now|today|asap|immediately)\M'
     or b ~ '\m(put|move|throw) (all )?your (money|savings|retirement|pension)\M'
     or b ~ '\mgo all[- ]in\M' then
    return 'advice';
  end if;

  -- A link from an account younger than a week.
  host := substring(b from 'https?://([a-z0-9.-]+)');
  if host is not null and host !~ '(^|\.)(stoamarket\.ai)$' then
    select created_at into joined from profiles where id = p_author;
    if joined is not null and joined > now() - interval '7 days' then
      return 'new_account';
    end if;
  end if;

  return null;
end;
$$;

-- Runs after community_messages_before_insert (triggers fire in name order),
-- which has already checked membership and cleared any held_at a client sent.
create or replace function community_messages_guard_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  reason text;
begin
  if auth.uid() is null or new.author_id is null or community_is_staff(new.community_id) then
    return new;
  end if;
  reason := community_guard_reason(new.body, new.author_id);
  if reason is not null then
    new.held_at := now();
    new.held_reason := reason;
  end if;
  return new;
end;
$$;

drop trigger if exists community_messages_guard_insert on community_messages;
create trigger community_messages_guard_insert before insert on community_messages
  for each row execute function community_messages_guard_insert();

-- An edit is read again. Runs after community_messages_guard_update, which
-- has already made sure only the words changed.
create or replace function community_messages_guard_update_scan() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  reason text;
begin
  if current_setting('stoa.community_admin', true) = 'on' or auth.uid() is null
     or new.body is not distinct from old.body or new.author_id is null
     or community_is_staff(new.community_id) then
    return new;
  end if;
  reason := community_guard_reason(new.body, new.author_id);
  if reason is not null then
    new.held_at := now();
    new.held_reason := reason;
    delete from community_pins where message_id = new.id;
    delete from community_best_of where message_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists community_messages_guard_update_scan on community_messages;
create trigger community_messages_guard_update_scan before update on community_messages
  for each row execute function community_messages_guard_update_scan();

revoke all on function community_guard_reason(text, uuid) from public, anon, authenticated;
