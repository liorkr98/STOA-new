-- ===================================================================
-- Applied to hosted STOA after review of the stub assumptions
-- (profiles.followers_count, subscriptions.analyst_id / subscriber_id /
-- status, reports.id, polls.id). Spec: docs/backend/communities.md.
-- ===================================================================
--
-- Communities: a creator's chat space, made of channels. A creator opens one
-- once 100 people follow them on Stoa. After that, every unlock counts the
-- community's own members, not followers:
--
--     0     general chat (and the Guard bot, which is always on)
--   250     announcements, the subscribers lounge, the helper bots
--   500     ticker rooms, best of, insights, polls (an attachment, not a channel)
--  1000     live events, custom channels
--
-- A founding community (chosen by Stoa) has every unlock from day one.
--
-- Product rules the schema keeps:
-- - Non-members see the community, its channel list, its rules and its
--   pinned messages. Never the chat.
-- - A message may carry one attachment: a stance, a ticker, a chart, a Stoa
--   publication or a poll. A stance is a ticker and a direction. Stances are
--   stored (they are future crowd data) but nothing here returns a count,
--   share or split of them: no long/short split is ever shown (decided
--   2026-12-15, and AGENTS.md bans any aggregate stance).
-- - No score, rank or karma for members.

-- -------------------------------------------------------------------
-- Unlocks
-- -------------------------------------------------------------------

-- The member count a feature needs. One place, so the app and the database
-- agree. Kept in step with src/lib/communities/unlocks.ts.
create or replace function community_unlock_at(p_feature text)
returns integer
language sql immutable as $$
  select case p_feature
    when 'general' then 0
    when 'guard_bot' then 0
    when 'announcements' then 250
    when 'lounge' then 250
    when 'helper_bots' then 250
    when 'ticker' then 500
    when 'best_of' then 500
    when 'insights' then 500
    when 'polls' then 500
    when 'live_events' then 1000
    when 'custom' then 1000
    else null
  end;
$$;

-- The minimum Stoa followers to open a community.
create or replace function community_open_min_followers()
returns integer
language sql immutable as $$ select 100 $$;

-- -------------------------------------------------------------------
-- Tables
-- -------------------------------------------------------------------

create table if not exists communities (
  id uuid primary key default gen_random_uuid(),
  -- One community per creator.
  owner_id uuid not null unique references profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  name text not null check (length(btrim(name)) between 2 and 60),
  about text not null default '' check (length(about) <= 500),
  -- The creator's own words for being found. Never a sector set by Stoa.
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  -- Set by Stoa (service role) only: every unlock from day one, and a badge.
  founding boolean not null default false,
  -- 'anyone': any signed-in person who accepts the rules.
  -- 'subscribers': only the creator's active subscribers.
  join_policy text not null default 'anyone' check (join_policy in ('anyone', 'subscribers')),
  -- Kept by triggers on community_members. Never written by a client.
  member_count integer not null default 0 check (member_count >= 0),
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists communities_member_count_idx on communities (member_count desc) where archived_at is null;
create index if not exists communities_created_idx on communities (created_at desc) where archived_at is null;
create index if not exists communities_tags_idx on communities using gin (tags);

-- The creator's own rules, shown under Stoa's four before anyone joins.
-- Stoa's four live in the app (src/lib/communities/rules.ts), not here.
create table if not exists community_rules (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities (id) on delete cascade,
  position smallint not null check (position between 0 and 19),
  title text not null check (length(btrim(title)) between 2 and 120),
  body text not null default '' check (length(body) <= 400),
  unique (community_id, position)
);

create table if not exists community_members (
  community_id uuid not null references communities (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'mod', 'member')),
  joined_at timestamptz not null default now(),
  -- A member joins only by accepting the rules.
  rules_accepted_at timestamptz not null,
  muted_until timestamptz,
  -- Removed by the creator or a moderator. The row stays so a removed
  -- person cannot simply join again.
  removed_at timestamptz,
  removed_by uuid references profiles (id) on delete set null,
  primary key (community_id, user_id)
);

create index if not exists community_members_user_idx on community_members (user_id) where removed_at is null;

create table if not exists community_channels (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities (id) on delete cascade,
  kind text not null check (kind in ('general', 'announcements', 'lounge', 'insights', 'ticker', 'best_of', 'live_events', 'custom')),
  name text not null check (length(btrim(name)) between 2 and 40),
  -- Ticker rooms only.
  ticker text check (ticker is null or ticker ~ '^[A-Z0-9.=^-]{1,12}$'),
  enabled boolean not null default true,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint community_channels_ticker_only_for_rooms check ((kind = 'ticker') = (ticker is not null))
);

-- One of each built-in kind per community; ticker rooms one per ticker.
create unique index if not exists community_channels_one_per_kind
  on community_channels (community_id, kind) where kind not in ('ticker', 'custom');
create unique index if not exists community_channels_one_per_ticker
  on community_channels (community_id, ticker) where kind = 'ticker';

create table if not exists community_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references community_channels (id) on delete cascade,
  -- Copied from the channel by a trigger, for RLS and indexes.
  community_id uuid not null references communities (id) on delete cascade,
  -- Null only for a bot message, which only the service role writes.
  author_id uuid references profiles (id) on delete set null,
  bot text check (bot is null or bot in ('guard', 'welcome', 'faq', 'catchup', 'scout', 'night', 'market')),
  body text not null default '' check (length(body) <= 4000),
  reply_to uuid references community_messages (id) on delete set null,
  -- One optional attachment.
  attachment text check (attachment is null or attachment in ('stance', 'ticker', 'chart', 'post', 'poll')),
  ticker text check (ticker is null or ticker ~ '^[A-Z0-9.=^-]{1,12}$'),
  direction text check (direction is null or direction in ('long', 'short', 'hold')),
  chart_range text check (chart_range is null or chart_range in ('1D', '1W', '1M', '1Y')),
  chart_level numeric(14, 4),
  publication_id uuid references reports (id) on delete set null,
  poll_id uuid references polls (id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  -- Held by the Guard bot until a moderator keeps or removes it. A held
  -- message is visible to its author and to moderators only.
  held_at timestamptz,
  held_reason text check (held_reason is null or held_reason in ('pump', 'link', 'advice', 'impersonation', 'new_account')),
  -- Hidden by a moderator: the chat shows "hidden" in its place.
  hidden_at timestamptz,
  removed_at timestamptz,
  moderated_by uuid references profiles (id) on delete set null,
  constraint community_messages_author_or_bot check ((author_id is null) <> (bot is null)),
  constraint community_messages_has_content check (length(btrim(body)) > 0 or attachment is not null),
  constraint community_messages_attachment_fields check (
    case attachment
      when 'stance' then ticker is not null and direction is not null
      when 'ticker' then ticker is not null and direction is null
      when 'chart' then ticker is not null and chart_range is not null and direction is null
      when 'post' then publication_id is not null
      when 'poll' then poll_id is not null
      else ticker is null and direction is null and chart_range is null and chart_level is null and publication_id is null and poll_id is null
    end
  )
);

create index if not exists community_messages_channel_time_idx on community_messages (channel_id, created_at desc);
create index if not exists community_messages_held_idx on community_messages (community_id, held_at) where held_at is not null and removed_at is null;

create table if not exists community_pins (
  message_id uuid primary key references community_messages (id) on delete cascade,
  community_id uuid not null references communities (id) on delete cascade,
  channel_id uuid not null references community_channels (id) on delete cascade,
  pinned_by uuid references profiles (id) on delete set null,
  pinned_at timestamptz not null default now()
);

create index if not exists community_pins_community_idx on community_pins (community_id, pinned_at desc);

-- The Best of archive: messages the creator or a moderator saved.
create table if not exists community_best_of (
  message_id uuid primary key references community_messages (id) on delete cascade,
  community_id uuid not null references communities (id) on delete cascade,
  topic text check (topic is null or length(btrim(topic)) between 2 and 30),
  saved_by uuid references profiles (id) on delete set null,
  saved_at timestamptz not null default now()
);

create index if not exists community_best_of_community_idx on community_best_of (community_id, saved_at desc);

-- Member reports. The Guard bot's holds live on the message itself.
create table if not exists community_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references community_messages (id) on delete cascade,
  community_id uuid not null references communities (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  -- 'community': for the creator and mods. 'stoa': escalated to Stoa staff.
  sent_to text not null default 'community' check (sent_to in ('community', 'stoa')),
  reason text check (reason is null or length(reason) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution is null or resolution in ('kept', 'hidden', 'removed')),
  unique (message_id, reporter_id)
);

create index if not exists community_reports_open_idx on community_reports (community_id, created_at) where resolved_at is null;

-- -------------------------------------------------------------------
-- Who is who. Security definer so policies can ask without recursing
-- into community_members' own policies.
-- -------------------------------------------------------------------

create or replace function community_role(p_community uuid)
returns text
language sql stable security definer set search_path = public as $$
  select m.role from community_members m
   where m.community_id = p_community and m.user_id = auth.uid() and m.removed_at is null;
$$;

create or replace function community_is_member(p_community uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select community_role(p_community) is not null;
$$;

create or replace function community_is_staff(p_community uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(community_role(p_community) in ('owner', 'mod'), false);
$$;

-- Does the signed-in person hold an active subscription to this community's creator?
create or replace function community_is_subscriber(p_community uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from communities c
      join subscriptions s on s.analyst_id = c.owner_id
     where c.id = p_community and s.subscriber_id = auth.uid() and s.status = 'active'
  );
$$;

-- Is a feature open for this community right now?
create or replace function community_has_unlocked(p_community uuid, p_feature text)
returns boolean
language sql stable security definer set search_path = public as $$
  select c.founding or c.member_count >= community_unlock_at(p_feature)
    from communities c where c.id = p_community;
$$;

-- -------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------

-- Opening: the creator needs 100 Stoa followers (Stoa staff and founding
-- communities, made with the service role, skip this). The creator becomes
-- the owner and the general channel opens.
create or replace function communities_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  new.created_at := now();
  new.member_count := 0;
  if auth.uid() is not null then
    if new.owner_id <> auth.uid() then
      raise exception 'communities: you can only open your own community';
    end if;
    if new.founding then
      raise exception 'communities: only Stoa marks a community as founding';
    end if;
    select followers_count into n from profiles where id = new.owner_id;
    if coalesce(n, 0) < community_open_min_followers() then
      raise exception 'communities: you need % followers on Stoa to open a community', community_open_min_followers();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists communities_before_insert on communities;
create trigger communities_before_insert before insert on communities
  for each row execute function communities_before_insert();

create or replace function communities_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  prev text;
begin
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  insert into community_members (community_id, user_id, role, rules_accepted_at)
  values (new.id, new.owner_id, 'owner', now());
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
  insert into community_channels (community_id, kind, name, position)
  values (new.id, 'general', 'general', 0);
  return new;
end;
$$;

drop trigger if exists communities_after_insert on communities;
create trigger communities_after_insert after insert on communities
  for each row execute function communities_after_insert();

-- A client may change only the creator's own settings, never the owner,
-- the founding flag or the member count.
create or replace function communities_guard_update() returns trigger
language plpgsql as $$
begin
  if current_setting('stoa.community_admin', true) is distinct from 'on' and auth.uid() is not null and (
     new.id is distinct from old.id or new.owner_id is distinct from old.owner_id
     or new.founding is distinct from old.founding or new.member_count is distinct from old.member_count
     or new.created_at is distinct from old.created_at) then
    raise exception 'communities: that field cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists communities_guard_update on communities;
create trigger communities_guard_update before update on communities
  for each row execute function communities_guard_update();

-- Joining: rules accepted, not removed before, subscribers-only respected.
-- Only the owner row (made by the trigger above) is born with a role above member.
create or replace function community_members_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  policy text;
begin
  new.joined_at := now();
  if auth.uid() is not null and current_setting('stoa.community_admin', true) is distinct from 'on' then
    if new.user_id <> auth.uid() then
      raise exception 'community_members: you can only join yourself';
    end if;
    if new.role <> 'member' then
      raise exception 'community_members: new members join as members';
    end if;
    new.rules_accepted_at := now();
    select join_policy into policy from communities where id = new.community_id and archived_at is null;
    if policy is null then
      raise exception 'community_members: no such community';
    end if;
    if policy = 'subscribers' and not community_is_subscriber(new.community_id) then
      raise exception 'community_members: this community is for subscribers only';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists community_members_before_insert on community_members;
create trigger community_members_before_insert before insert on community_members
  for each row execute function community_members_before_insert();

-- Membership changes go through the functions below, which run as definer.
-- A client's own direct update is refused outright.
create or replace function community_members_guard_update() returns trigger
language plpgsql as $$
begin
  if current_setting('stoa.community_admin', true) is distinct from 'on' and auth.uid() is not null then
    raise exception 'community_members: use the community functions to change a membership';
  end if;
  return new;
end;
$$;

drop trigger if exists community_members_guard_update on community_members;
create trigger community_members_guard_update before update on community_members
  for each row execute function community_members_guard_update();

create or replace function community_members_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cid uuid := coalesce(new.community_id, old.community_id);
  prev text := current_setting('stoa.community_admin', true);
begin
  perform set_config('stoa.community_admin', 'on', true);
  update communities c
     set member_count = (select count(*) from community_members m where m.community_id = cid and m.removed_at is null)
   where c.id = cid;
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
  return null;
end;
$$;

drop trigger if exists community_members_count on community_members;
create trigger community_members_count after insert or update of removed_at or delete on community_members
  for each row execute function community_members_count();

-- Channels open only once unlocked. The general channel cannot be switched off.
create or replace function community_channels_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  feature text := new.kind;
begin
  if new.kind = 'general' and not new.enabled then
    raise exception 'community_channels: the general channel is always on';
  end if;
  if new.enabled and not community_has_unlocked(new.community_id, feature) then
    raise exception 'community_channels: % unlocks at % members', new.kind, community_unlock_at(feature);
  end if;
  if tg_op = 'UPDATE' and (new.community_id is distinct from old.community_id or new.kind is distinct from old.kind) then
    raise exception 'community_channels: a channel cannot move or change kind';
  end if;
  return new;
end;
$$;

drop trigger if exists community_channels_guard on community_channels;
create trigger community_channels_guard before insert or update on community_channels
  for each row execute function community_channels_guard();

-- Posting: the server's clock, the channel's community, and who may post where.
create or replace function community_messages_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ch community_channels%rowtype;
  me community_members%rowtype;
begin
  select * into ch from community_channels where id = new.channel_id;
  if not found or not ch.enabled then
    raise exception 'community_messages: that channel is closed';
  end if;
  new.community_id := ch.community_id;
  new.created_at := now();
  new.edited_at := null;
  new.hidden_at := null;
  new.removed_at := null;
  new.moderated_by := null;

  -- The service role (bots, the Guard bot's holds) skips the member checks.
  if auth.uid() is null then
    return new;
  end if;

  new.held_at := null;
  new.held_reason := null;
  new.bot := null;
  if new.author_id is distinct from auth.uid() then
    raise exception 'community_messages: you can only post as yourself';
  end if;
  select * into me from community_members
   where community_id = ch.community_id and user_id = auth.uid() and removed_at is null;
  if not found then
    raise exception 'community_messages: join the community to post';
  end if;
  if me.muted_until is not null and me.muted_until > now() then
    raise exception 'community_messages: you are muted until %', me.muted_until;
  end if;
  if ch.kind in ('announcements', 'insights', 'live_events') and me.role <> 'owner' then
    raise exception 'community_messages: only the creator posts in this channel';
  end if;
  if ch.kind = 'best_of' then
    raise exception 'community_messages: best of is filled by saving messages, not by posting';
  end if;
  if ch.kind = 'lounge' and me.role = 'member' and not community_is_subscriber(ch.community_id) then
    raise exception 'community_messages: the lounge is for subscribers';
  end if;
  if new.attachment = 'poll' and (me.role = 'member' or not community_has_unlocked(ch.community_id, 'polls')) then
    raise exception 'community_messages: polls are for the creator and moderators, from % members', community_unlock_at('polls');
  end if;
  return new;
end;
$$;

drop trigger if exists community_messages_before_insert on community_messages;
create trigger community_messages_before_insert before insert on community_messages
  for each row execute function community_messages_before_insert();

-- An author may edit the words of their own message, nothing else. Moderation
-- columns change only through the functions below.
create or replace function community_messages_guard_update() returns trigger
language plpgsql as $$
begin
  if current_setting('stoa.community_admin', true) = 'on' or auth.uid() is null then
    return new;
  end if;
  if old.author_id is distinct from auth.uid() then
    raise exception 'community_messages: you can only edit your own messages';
  end if;
  if (new.id, new.channel_id, new.community_id, new.author_id, new.bot, new.reply_to, new.attachment, new.ticker,
      new.direction, new.chart_range, new.chart_level, new.publication_id, new.poll_id, new.created_at,
      new.held_at, new.held_reason, new.hidden_at, new.removed_at, new.moderated_by)
     is distinct from
     (old.id, old.channel_id, old.community_id, old.author_id, old.bot, old.reply_to, old.attachment, old.ticker,
      old.direction, old.chart_range, old.chart_level, old.publication_id, old.poll_id, old.created_at,
      old.held_at, old.held_reason, old.hidden_at, old.removed_at, old.moderated_by) then
    raise exception 'community_messages: only the words of a message can be edited';
  end if;
  if old.removed_at is not null then
    raise exception 'community_messages: a removed message cannot be edited';
  end if;
  new.edited_at := now();
  return new;
end;
$$;

drop trigger if exists community_messages_guard_update on community_messages;
create trigger community_messages_guard_update before update on community_messages
  for each row execute function community_messages_guard_update();

-- -------------------------------------------------------------------
-- Row level security
-- -------------------------------------------------------------------

alter table communities enable row level security;
alter table community_rules enable row level security;
alter table community_members enable row level security;
alter table community_channels enable row level security;
alter table community_messages enable row level security;
alter table community_pins enable row level security;
alter table community_best_of enable row level security;
alter table community_reports enable row level security;

-- Communities, their rules and channel lists are public, so anyone can find
-- one and see what it is before joining.
drop policy if exists communities_select on communities;
create policy communities_select on communities for select using (archived_at is null or owner_id = auth.uid());
drop policy if exists communities_insert on communities;
create policy communities_insert on communities for insert with check (owner_id = auth.uid());
drop policy if exists communities_update on communities;
create policy communities_update on communities for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists community_rules_select on community_rules;
create policy community_rules_select on community_rules for select using (true);
drop policy if exists community_rules_write on community_rules;
create policy community_rules_write on community_rules for all
  using (community_role(community_id) = 'owner') with check (community_role(community_id) = 'owner');

drop policy if exists community_channels_select on community_channels;
create policy community_channels_select on community_channels for select using (true);
drop policy if exists community_channels_write on community_channels;
create policy community_channels_write on community_channels for all
  using (community_role(community_id) = 'owner') with check (community_role(community_id) = 'owner');

-- Members see who else is in. Anyone sees their own row (so a removed
-- person learns they were removed).
drop policy if exists community_members_select on community_members;
create policy community_members_select on community_members for select
  using (user_id = auth.uid() or (removed_at is null and community_is_member(community_id)));
drop policy if exists community_members_insert on community_members;
create policy community_members_insert on community_members for insert with check (user_id = auth.uid());
-- Leaving: a member deletes their own row. The owner cannot leave.
drop policy if exists community_members_delete on community_members;
create policy community_members_delete on community_members for delete
  using (user_id = auth.uid() and role <> 'owner' and removed_at is null);

-- Messages: members read the chat. A pinned message is readable by anyone
-- (the preview before joining). The lounge needs a subscription. Held
-- messages show only to their author and the staff. Removed messages show to
-- nobody but the staff.
drop policy if exists community_messages_select on community_messages;
create policy community_messages_select on community_messages for select using (
  exists (select 1 from community_pins p where p.message_id = community_messages.id and community_messages.removed_at is null and community_messages.held_at is null)
  or (
    community_is_member(community_id)
    and (
      community_is_staff(community_id)
      or (
        removed_at is null
        and (held_at is null or author_id = auth.uid())
        and (
          (select kind from community_channels c where c.id = channel_id) <> 'lounge'
          or community_is_subscriber(community_id)
        )
      )
    )
  )
);
drop policy if exists community_messages_insert on community_messages;
create policy community_messages_insert on community_messages for insert with check (author_id = auth.uid());
drop policy if exists community_messages_update on community_messages;
create policy community_messages_update on community_messages for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists community_pins_select on community_pins;
create policy community_pins_select on community_pins for select using (true);

drop policy if exists community_best_of_select on community_best_of;
create policy community_best_of_select on community_best_of for select using (community_is_member(community_id));

drop policy if exists community_reports_select on community_reports;
create policy community_reports_select on community_reports for select
  using (reporter_id = auth.uid() or community_is_staff(community_id));
drop policy if exists community_reports_insert on community_reports;
create policy community_reports_insert on community_reports for insert
  with check (reporter_id = auth.uid() and community_is_member(community_id));

revoke all on communities, community_rules, community_members, community_channels, community_messages,
  community_pins, community_best_of, community_reports from anon, authenticated;
grant select on communities, community_rules, community_channels, community_pins to anon, authenticated;
grant insert on communities to authenticated;
grant update (slug, name, about, tags, join_policy, archived_at) on communities to authenticated;
grant insert, update, delete on community_rules to authenticated;
grant insert, update (name, enabled, position) on community_channels to authenticated;
grant select, insert, delete on community_members to authenticated;
grant select, insert on community_messages to authenticated;
grant select on community_messages to anon;
grant update (body) on community_messages to authenticated;
grant select on community_best_of to authenticated;
grant select, insert on community_reports to authenticated;

-- -------------------------------------------------------------------
-- Moderation. Security definer, each checks the caller's role itself.
-- -------------------------------------------------------------------

create or replace function community_moderate_message(p_message uuid, p_action text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  prev text;
  m community_messages%rowtype;
begin
  select * into m from community_messages where id = p_message;
  if not found or not community_is_staff(m.community_id) then
    raise exception 'community_moderate_message: not allowed';
  end if;
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  case p_action
    when 'keep' then
      update community_messages set held_at = null, held_reason = null, moderated_by = auth.uid() where id = p_message;
    when 'hide' then
      update community_messages set hidden_at = now(), held_at = null, moderated_by = auth.uid() where id = p_message;
    when 'unhide' then
      update community_messages set hidden_at = null, moderated_by = auth.uid() where id = p_message;
    when 'remove' then
      update community_messages set removed_at = now(), held_at = null, moderated_by = auth.uid() where id = p_message;
      delete from community_pins where message_id = p_message;
      delete from community_best_of where message_id = p_message;
    else
      raise exception 'community_moderate_message: unknown action %', p_action;
  end case;
  update community_reports
     set resolved_at = now(),
         resolution = case p_action when 'keep' then 'kept' when 'unhide' then 'kept' when 'hide' then 'hidden' else 'removed' end
   where message_id = p_message and resolved_at is null and sent_to = 'community';
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
end;
$$;

-- Mute for a number of hours (0 lifts a mute). Staff can mute members;
-- only the owner can mute a moderator; nobody mutes the owner.
create or replace function community_mute(p_community uuid, p_user uuid, p_hours integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  prev text;
  target text;
begin
  select role into target from community_members where community_id = p_community and user_id = p_user and removed_at is null;
  if target is null or not community_is_staff(p_community) or target = 'owner'
     or (target = 'mod' and community_role(p_community) <> 'owner') or p_hours < 0 or p_hours > 24 * 30 then
    raise exception 'community_mute: not allowed';
  end if;
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  update community_members
     set muted_until = case when p_hours = 0 then null else now() + make_interval(hours => p_hours) end
   where community_id = p_community and user_id = p_user;
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
end;
$$;

create or replace function community_remove_member(p_community uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  prev text;
  target text;
begin
  select role into target from community_members where community_id = p_community and user_id = p_user and removed_at is null;
  if target is null or not community_is_staff(p_community) or target = 'owner'
     or (target = 'mod' and community_role(p_community) <> 'owner') then
    raise exception 'community_remove_member: not allowed';
  end if;
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  update community_members set removed_at = now(), removed_by = auth.uid(), role = 'member'
   where community_id = p_community and user_id = p_user;
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
end;
$$;

-- Owner only: make a member a moderator, or a moderator a member again.
create or replace function community_set_role(p_community uuid, p_user uuid, p_role text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  prev text;
begin
  if community_role(p_community) <> 'owner' or p_role not in ('mod', 'member') or p_user = auth.uid() then
    raise exception 'community_set_role: not allowed';
  end if;
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  update community_members set role = p_role
   where community_id = p_community and user_id = p_user and removed_at is null and role <> 'owner';
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
end;
$$;

create or replace function community_pin(p_message uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  m community_messages%rowtype;
begin
  select * into m from community_messages where id = p_message;
  if not found or not community_is_staff(m.community_id) or m.removed_at is not null or m.held_at is not null then
    raise exception 'community_pin: not allowed';
  end if;
  if p_on then
    insert into community_pins (message_id, community_id, channel_id, pinned_by)
    values (p_message, m.community_id, m.channel_id, auth.uid())
    on conflict (message_id) do nothing;
  else
    delete from community_pins where message_id = p_message;
  end if;
end;
$$;

create or replace function community_save_best_of(p_message uuid, p_topic text, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  m community_messages%rowtype;
begin
  select * into m from community_messages where id = p_message;
  if not found or not community_is_staff(m.community_id) or m.removed_at is not null or m.held_at is not null
     or not community_has_unlocked(m.community_id, 'best_of') then
    raise exception 'community_save_best_of: not allowed';
  end if;
  if p_on then
    insert into community_best_of (message_id, community_id, topic, saved_by)
    values (p_message, m.community_id, nullif(btrim(p_topic), ''), auth.uid())
    on conflict (message_id) do update set topic = excluded.topic;
  else
    delete from community_best_of where message_id = p_message;
  end if;
end;
$$;

revoke all on function community_moderate_message(uuid, text), community_mute(uuid, uuid, integer),
  community_remove_member(uuid, uuid), community_set_role(uuid, uuid, text), community_pin(uuid, boolean),
  community_save_best_of(uuid, text, boolean) from public, anon;
grant execute on function community_moderate_message(uuid, text), community_mute(uuid, uuid, integer),
  community_remove_member(uuid, uuid), community_set_role(uuid, uuid, text), community_pin(uuid, boolean),
  community_save_best_of(uuid, text, boolean) to authenticated;

-- -------------------------------------------------------------------
-- Live chat: Supabase Realtime sends new and changed messages to the
-- browsers that may read them (RLS applies to Realtime too).
-- -------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'community_messages') then
    alter publication supabase_realtime add table community_messages;
  end if;
end;
$$;
