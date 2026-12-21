-- DRAFT - DO NOT APPLY
-- ===================================================================
-- Applied after 0071, 0072 and 0073. Spec: docs/backend/communities.md,
-- "Boardrooms (migration 0074)".
-- ===================================================================
--
-- Communities become Boardrooms (decided by Bar, 2026-12-21). A Boardroom is
-- one scroll per creator, not a chat with channels:
--
-- - Posts. Only the creator posts. A post may carry a title, one attachment
--   (stance, ticker, chart, Stoa publication, poll) and may be members only.
-- - Replies. Members reply under a post. A reply to a members-only post is
--   members only too.
-- - Questions. Members ask the creator; others add "me too". The creator
--   answers with a post that names the question.
-- - Live nights. The creator opens a live night (earnings, CPI). Its chat is
--   the only open chat, and it closes when the creator ends it.
-- - Members only. One subscription to the creator unlocks the members-only
--   posts, their replies and members-only live nights. Nothing else to buy.
--
-- The channels, the unlock ladder and the open general chat are retired. The
-- tables stay (old messages keep kind 'chat'), but a client can no longer
-- write a chat message, and nothing is gated by member count any more.
-- Opening still needs 100 Stoa followers (0071, 0073).
--
-- Stances stay stored and never counted. Questions show how many people
-- asked the same thing; that counts people, not stances.

-- -------------------------------------------------------------------
-- Live nights
-- -------------------------------------------------------------------

create table if not exists community_lives (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities (id) on delete cascade,
  title text not null check (length(btrim(title)) between 2 and 120),
  members_only boolean not null default false,
  -- Optional: a live night announced ahead ("Coming up").
  scheduled_for timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint community_lives_order check (ended_at is null or (started_at is not null and ended_at >= started_at))
);

create index if not exists community_lives_community_idx on community_lives (community_id, created_at desc);
-- At most one open live night per Boardroom.
create unique index if not exists community_lives_one_open
  on community_lives (community_id) where started_at is not null and ended_at is null;

-- -------------------------------------------------------------------
-- Posts, replies and live messages: community_messages gains a kind
-- -------------------------------------------------------------------

alter table community_messages
  add column if not exists kind text not null default 'chat',
  add column if not exists title text,
  add column if not exists members_only boolean not null default false,
  add column if not exists parent_id uuid references community_messages (id) on delete cascade,
  add column if not exists live_id uuid references community_lives (id) on delete cascade,
  add column if not exists question_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'community_messages_kind_check') then
    alter table community_messages add constraint community_messages_kind_check
      check (kind in ('chat', 'post', 'reply', 'live'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'community_messages_title_check') then
    alter table community_messages add constraint community_messages_title_check
      check (title is null or (kind = 'post' and length(btrim(title)) between 2 and 140));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'community_messages_shape_check') then
    alter table community_messages add constraint community_messages_shape_check check (
      case kind
        when 'post' then parent_id is null and live_id is null
        when 'reply' then parent_id is not null and live_id is null and question_id is null
        when 'live' then live_id is not null and parent_id is null and question_id is null
        else parent_id is null and live_id is null and question_id is null
      end
    );
  end if;
end;
$$;

create index if not exists community_messages_posts_idx
  on community_messages (community_id, created_at desc) where kind = 'post';
create index if not exists community_messages_replies_idx
  on community_messages (parent_id, created_at) where kind = 'reply';
create index if not exists community_messages_live_idx
  on community_messages (live_id, created_at) where kind = 'live';

-- -------------------------------------------------------------------
-- Questions to the creator
-- -------------------------------------------------------------------

create table if not exists community_questions (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities (id) on delete cascade,
  author_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  body text not null check (length(btrim(body)) between 5 and 300),
  created_at timestamptz not null default now(),
  -- The creator's post that answers it.
  answered_post_id uuid references community_messages (id) on delete set null,
  -- Dismissed by the creator or a moderator.
  hidden_at timestamptz
);

create index if not exists community_questions_open_idx
  on community_questions (community_id, created_at desc) where answered_post_id is null and hidden_at is null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'community_messages_question_fk') then
    alter table community_messages add constraint community_messages_question_fk
      foreign key (question_id) references community_questions (id) on delete set null;
  end if;
end;
$$;

-- "Me too": one row per person per question.
create table if not exists community_question_votes (
  question_id uuid not null references community_questions (id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, user_id)
);

-- Likes on posts and replies. Quiet: a count, never a ranking of people.
create table if not exists community_likes (
  message_id uuid not null references community_messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- When a member last opened the Boardroom, for "3 new" on the Boardrooms page.
alter table community_members add column if not exists last_seen_at timestamptz;

-- -------------------------------------------------------------------
-- Who may read a members-only thing
-- -------------------------------------------------------------------

create or replace function community_can_see_members_only(p_community uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select community_is_staff(p_community) or community_is_subscriber(p_community);
$$;

-- -------------------------------------------------------------------
-- Posting rules, replacing 0071's community_messages_before_insert
-- -------------------------------------------------------------------

create or replace function community_messages_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ch community_channels%rowtype;
  me community_members%rowtype;
  parent community_messages%rowtype;
  lv community_lives%rowtype;
  q community_questions%rowtype;
begin
  -- Posts, replies and live messages need no channel: they go to the general one.
  if new.channel_id is null then
    select * into ch from community_channels
     where community_id = new.community_id and kind = 'general'
     order by created_at limit 1;
    if not found then
      raise exception 'community_messages: that Boardroom has no home channel';
    end if;
    new.channel_id := ch.id;
  else
    select * into ch from community_channels where id = new.channel_id;
    if not found or not ch.enabled then
      raise exception 'community_messages: that channel is closed';
    end if;
  end if;
  new.community_id := ch.community_id;
  new.created_at := now();
  new.edited_at := null;
  new.hidden_at := null;
  new.removed_at := null;
  new.moderated_by := null;

  -- Replies and live messages take members_only from what they belong to.
  if new.kind = 'reply' then
    select * into parent from community_messages where id = new.parent_id;
    if not found or parent.kind <> 'post' or parent.community_id <> new.community_id or parent.removed_at is not null then
      raise exception 'community_messages: you can only reply to a post in this Boardroom';
    end if;
    new.members_only := parent.members_only;
    new.title := null;
  elsif new.kind = 'live' then
    select * into lv from community_lives where id = new.live_id;
    if not found or lv.community_id <> new.community_id or lv.started_at is null or lv.ended_at is not null then
      raise exception 'community_messages: that live night is not on';
    end if;
    new.members_only := lv.members_only;
    new.title := null;
  end if;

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
    raise exception 'community_messages: join the Boardroom to take part';
  end if;
  if me.muted_until is not null and me.muted_until > now() then
    raise exception 'community_messages: you are muted until %', me.muted_until;
  end if;

  case new.kind
    when 'post' then
      if me.role <> 'owner' then
        raise exception 'community_messages: only the creator posts in a Boardroom';
      end if;
      if new.question_id is not null then
        select * into q from community_questions where id = new.question_id;
        if not found or q.community_id <> new.community_id then
          raise exception 'community_messages: that question is not from this Boardroom';
        end if;
      end if;
    when 'reply', 'live' then
      if new.members_only and not community_can_see_members_only(new.community_id) then
        raise exception 'community_messages: this is for members who subscribe';
      end if;
      if new.attachment = 'poll' then
        raise exception 'community_messages: only the creator adds a poll, on a post';
      end if;
    else
      raise exception 'community_messages: the open chat has closed; reply under a post instead';
  end case;
  return new;
end;
$$;

-- An answer marks its question answered.
create or replace function community_messages_after_answer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'post' and new.question_id is not null then
    update community_questions set answered_post_id = new.id
     where id = new.question_id and answered_post_id is null;
  end if;
  return null;
end;
$$;

drop trigger if exists community_messages_after_answer on community_messages;
create trigger community_messages_after_answer after insert on community_messages
  for each row execute function community_messages_after_answer();

-- Editing: the words and the title of one's own message, nothing else.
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
      new.held_at, new.held_reason, new.hidden_at, new.removed_at, new.moderated_by,
      new.kind, new.members_only, new.parent_id, new.live_id, new.question_id)
     is distinct from
     (old.id, old.channel_id, old.community_id, old.author_id, old.bot, old.reply_to, old.attachment, old.ticker,
      old.direction, old.chart_range, old.chart_level, old.publication_id, old.poll_id, old.created_at,
      old.held_at, old.held_reason, old.hidden_at, old.removed_at, old.moderated_by,
      old.kind, old.members_only, old.parent_id, old.live_id, old.question_id) then
    raise exception 'community_messages: only the words of a message can be edited';
  end if;
  if old.removed_at is not null then
    raise exception 'community_messages: a removed message cannot be edited';
  end if;
  new.edited_at := now();
  return new;
end;
$$;

-- Live nights: the owner runs them. Starting and ending use the server clock.
create or replace function community_lives_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and community_role(new.community_id) is distinct from 'owner' then
    raise exception 'community_lives: only the creator runs live nights';
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.ended_at := null;
    if new.started_at is not null then
      new.started_at := now();
    end if;
  else
    if new.community_id is distinct from old.community_id then
      raise exception 'community_lives: a live night cannot move';
    end if;
    if old.ended_at is not null then
      raise exception 'community_lives: that live night has ended';
    end if;
    if new.started_at is distinct from old.started_at then
      if old.started_at is not null then
        raise exception 'community_lives: that live night has already started';
      end if;
      new.started_at := now();
    end if;
    if new.ended_at is distinct from old.ended_at then
      if new.started_at is null then
        raise exception 'community_lives: start a live night before ending it';
      end if;
      new.ended_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists community_lives_guard on community_lives;
create trigger community_lives_guard before insert or update on community_lives
  for each row execute function community_lives_guard();

-- Questions: members ask, as themselves, unless muted.
create or replace function community_questions_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me community_members%rowtype;
begin
  new.created_at := now();
  new.answered_post_id := null;
  new.hidden_at := null;
  if auth.uid() is null then
    return new;
  end if;
  if new.author_id is distinct from auth.uid() then
    raise exception 'community_questions: you can only ask as yourself';
  end if;
  select * into me from community_members
   where community_id = new.community_id and user_id = auth.uid() and removed_at is null;
  if not found then
    raise exception 'community_questions: join the Boardroom to ask';
  end if;
  if me.muted_until is not null and me.muted_until > now() then
    raise exception 'community_questions: you are muted until %', me.muted_until;
  end if;
  if community_guard_reason(new.body, auth.uid()) is not null then
    raise exception 'community_questions: that question breaks the Boardroom rules';
  end if;
  return new;
end;
$$;

drop trigger if exists community_questions_before_insert on community_questions;
create trigger community_questions_before_insert before insert on community_questions
  for each row execute function community_questions_before_insert();

-- -------------------------------------------------------------------
-- Row level security
-- -------------------------------------------------------------------

alter table community_lives enable row level security;
alter table community_questions enable row level security;
alter table community_question_votes enable row level security;
alter table community_likes enable row level security;

-- Messages:
-- - a public post: anyone, so a Boardroom can be seen before joining;
-- - a members-only post: subscribers and staff (everyone else gets only its
--   title, through community_locked_posts below);
-- - replies and live messages: members, and members-only ones need a
--   subscription;
-- - old chat messages: members, as before;
-- - held messages: their author and staff; removed: staff only;
-- - pinned messages stay readable by anyone.
drop policy if exists community_messages_select on community_messages;
create policy community_messages_select on community_messages for select using (
  exists (select 1 from community_pins p where p.message_id = community_messages.id
           and community_messages.removed_at is null and community_messages.held_at is null
           and not community_messages.members_only)
  or community_is_staff(community_id)
  or (
    removed_at is null
    and (held_at is null or author_id = auth.uid())
    and (not members_only or community_is_subscriber(community_id))
    and (
      (kind = 'post')
      or (kind in ('reply', 'live') and community_is_member(community_id))
      or (
        kind = 'chat' and community_is_member(community_id)
        and (
          (select c.kind from community_channels c where c.id = channel_id) <> 'lounge'
          or community_is_subscriber(community_id)
        )
      )
    )
  )
);

drop policy if exists community_lives_select on community_lives;
create policy community_lives_select on community_lives for select using (true);
drop policy if exists community_lives_insert on community_lives;
create policy community_lives_insert on community_lives for insert with check (community_role(community_id) = 'owner');
drop policy if exists community_lives_update on community_lives;
create policy community_lives_update on community_lives for update
  using (community_role(community_id) = 'owner') with check (community_role(community_id) = 'owner');

-- Questions: members see the open ones; staff see all; the asker sees their own.
drop policy if exists community_questions_select on community_questions;
create policy community_questions_select on community_questions for select using (
  author_id = auth.uid()
  or community_is_staff(community_id)
  or (hidden_at is null and community_is_member(community_id))
);
drop policy if exists community_questions_insert on community_questions;
create policy community_questions_insert on community_questions for insert
  with check (author_id = auth.uid() and community_is_member(community_id));

drop policy if exists community_question_votes_select on community_question_votes;
create policy community_question_votes_select on community_question_votes for select using (
  exists (select 1 from community_questions q where q.id = question_id and community_is_member(q.community_id))
);
drop policy if exists community_question_votes_insert on community_question_votes;
create policy community_question_votes_insert on community_question_votes for insert with check (
  user_id = auth.uid()
  and exists (select 1 from community_questions q where q.id = question_id and q.hidden_at is null
               and q.answered_post_id is null and community_is_member(q.community_id))
);
drop policy if exists community_question_votes_delete on community_question_votes;
create policy community_question_votes_delete on community_question_votes for delete using (user_id = auth.uid());

-- Likes: anyone who can read the message can like it, once.
drop policy if exists community_likes_select on community_likes;
create policy community_likes_select on community_likes for select using (user_id = auth.uid());
drop policy if exists community_likes_insert on community_likes;
create policy community_likes_insert on community_likes for insert with check (
  user_id = auth.uid()
  and exists (select 1 from community_messages m where m.id = message_id and community_is_member(m.community_id))
);
drop policy if exists community_likes_delete on community_likes;
create policy community_likes_delete on community_likes for delete using (user_id = auth.uid());

revoke all on community_lives, community_questions, community_question_votes, community_likes from anon, authenticated;
grant select on community_lives to anon, authenticated;
grant insert (community_id, title, members_only, scheduled_for, started_at) on community_lives to authenticated;
grant update (title, members_only, scheduled_for, started_at, ended_at) on community_lives to authenticated;
grant select, insert (community_id, author_id, body) on community_questions to authenticated;
grant select, insert, delete on community_question_votes to authenticated;
grant select, insert, delete on community_likes to authenticated;
grant update (body, title) on community_messages to authenticated;

-- -------------------------------------------------------------------
-- Functions the pages need
-- -------------------------------------------------------------------

-- Members-only posts as a locked card: title and time only, never the words.
create or replace function community_locked_posts(p_community uuid, p_limit integer default 20)
returns table (id uuid, title text, created_at timestamptz, attachment text)
language sql stable security definer set search_path = public as $$
  select m.id, m.title, m.created_at, m.attachment
    from community_messages m
   where m.community_id = p_community and m.kind = 'post' and m.members_only
     and m.removed_at is null and m.held_at is null and m.hidden_at is null
   order by m.created_at desc
   limit least(greatest(p_limit, 1), 50);
$$;

-- Reply and like counts per message (people, not stances).
create or replace function community_message_counts(p_messages uuid[])
returns table (message_id uuid, replies integer, likes integer, liked boolean)
language sql stable security definer set search_path = public as $$
  select m.id,
         (select count(*)::integer from community_messages r
           where r.parent_id = m.id and r.kind = 'reply' and r.removed_at is null and r.held_at is null),
         (select count(*)::integer from community_likes l where l.message_id = m.id),
         exists (select 1 from community_likes l where l.message_id = m.id and l.user_id = auth.uid())
    from community_messages m
   where m.id = any (p_messages[1:200]);
$$;

-- "Me too" counts for questions the caller can see.
create or replace function community_question_counts(p_community uuid)
returns table (question_id uuid, asked integer, mine boolean)
language sql stable security definer set search_path = public as $$
  select q.id,
         1 + (select count(*)::integer from community_question_votes v where v.question_id = q.id and v.user_id <> q.author_id),
         q.author_id = auth.uid() or exists (select 1 from community_question_votes v where v.question_id = q.id and v.user_id = auth.uid())
    from community_questions q
   where q.community_id = p_community and q.hidden_at is null and q.answered_post_id is null
     and community_is_member(p_community);
$$;

-- New posts since the member last looked, for each Boardroom the caller sits in.
create or replace function community_new_counts()
returns table (community_id uuid, new_posts integer)
language sql stable security definer set search_path = public as $$
  select mb.community_id,
         (select count(*)::integer from community_messages m
           where m.community_id = mb.community_id and m.kind = 'post' and m.removed_at is null
             and m.held_at is null and m.created_at > coalesce(mb.last_seen_at, mb.joined_at))
    from community_members mb
   where mb.user_id = auth.uid() and mb.removed_at is null;
$$;

create or replace function community_mark_seen(p_community uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  prev text;
begin
  prev := current_setting('stoa.community_admin', true);
  perform set_config('stoa.community_admin', 'on', true);
  update community_members set last_seen_at = now()
   where community_id = p_community and user_id = auth.uid() and removed_at is null;
  perform set_config('stoa.community_admin', coalesce(prev, ''), true);
end;
$$;

-- Staff dismiss a question.
create or replace function community_hide_question(p_question uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  q community_questions%rowtype;
begin
  select * into q from community_questions where id = p_question;
  if not found or not community_is_staff(q.community_id) then
    raise exception 'community_hide_question: not allowed';
  end if;
  update community_questions set hidden_at = now() where id = p_question;
end;
$$;

revoke all on function community_locked_posts(uuid, integer), community_message_counts(uuid[]),
  community_question_counts(uuid), community_new_counts(), community_mark_seen(uuid),
  community_hide_question(uuid), community_can_see_members_only(uuid) from public;
grant execute on function community_locked_posts(uuid, integer), community_message_counts(uuid[])
  to anon, authenticated;
grant execute on function community_question_counts(uuid), community_new_counts(), community_mark_seen(uuid),
  community_hide_question(uuid), community_can_see_members_only(uuid) to authenticated;

-- Realtime: a live night starting or ending reaches open pages.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'community_lives') then
    alter publication supabase_realtime add table community_lives;
  end if;
end;
$$;
