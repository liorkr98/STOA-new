# Communities: backend spec

Written 2026-12-15 with the first Communities build (branch `feat/communities-db`).
Reviewed against live STOA after PR 150 merged. Assumptions held:
`profiles.followers_count`, `subscriptions.analyst_id` / `subscriber_id` /
`status`, `reports.id`, `polls.id`. Migrations 0071 and 0072 are applied.

## What Communities is

Communities replaces Explore. A creator opens one community: a chat with channels, in the
spirit of Discord. Members talk with the creator and each other. Messages can carry one
attachment from the Attach sheet: a stance, a ticker, a chart, a Stoa post or a poll.

Product rules the backend must keep (decided by Bar, December 2026):

- **Opening** needs **100 Stoa followers** (`profiles.followers_count`). One community per creator.
- **After that every unlock counts the community's own members**, not followers:

  | Members | Unlocks |
  |---|---|
  | 0 | general chat, Guard bot (always on) |
  | 250 | announcements, subscriber lounge, helper bots |
  | 500 | ticker rooms, Best of, insights, polls (polls are an attachment, not a channel) |
  | 1,000 | live events, custom channels |

- **Founding communities** are picked by Stoa. `founding = true` unlocks everything and shows a
  badge. Only the service role can set it.
- Joining means accepting Stoa's four rules (in the app, `src/lib/communities/rules.ts`) and the
  creator's own rules (`community_rules`). The join row records `rules_accepted_at`.
- A non-member sees the community, its rules, its channel list and pinned messages, never the chat.
- **No aggregate stance anywhere.** Stances are stored, as future index data, but nothing returns
  a count, split, share or consensus. Do not add one.
- Creators tag their own community (up to 5 tags). Stoa never assigns a sector.

The two numbers live in two places, kept in step by hand: `community_unlock_at()` in the
migration and `src/lib/communities/unlocks.ts` in the app (with a test, `npm run test:communities`).

## Tables

| Table | What it holds |
|---|---|
| `communities` | One row per community: owner, slug, name, about, tags, founding, join policy, `member_count` (kept by trigger), archived. |
| `community_rules` | The creator's own rules, in order (up to 20). |
| `community_members` | Membership: role `owner` / `mod` / `member`, `rules_accepted_at`, `muted_until`, `removed_at`. A removed row stays, so a removed person cannot rejoin. |
| `community_channels` | Channels by kind. One of each built-in kind; ticker rooms one per ticker. `general` is made with the community and cannot be switched off. |
| `community_messages` | Chat messages, one optional attachment, Guard bot holds (`held_at`, `held_reason`), moderator hide/remove. A bot message has `bot` set and no author. |
| `community_pins` | Pinned messages (the preview a non-member sees). |
| `community_best_of` | The Best of archive: messages saved by the creator or a mod, with an optional topic. |
| `community_reports` | Member reports, to the community's staff or escalated to Stoa. |

## What the triggers enforce

- Opening: refused under 100 followers unless founding; a client cannot set `founding`.
  After insert the owner becomes a member with role `owner`, and the general channel is made.
- A client cannot change `owner_id`, `founding` or `member_count`. `member_count` is recounted
  on every join, leave and removal.
- A channel kind cannot be added or switched on before the community has unlocked it.
- Posting: members only; muted members cannot post; announcements, insights and live events are
  the creator's only; Best of is not postable (it is filled by saving); the lounge needs an
  active subscription to the creator (staff are exempt); a poll attachment needs staff and the 500 unlock.
- Editing: only the body can change (column grant), and `edited_at` is set. The attachment and
  its stance stay as posted.

Internal updates that the triggers themselves make set the transaction-local setting
`stoa.community_admin`, saving and restoring the previous value so nested triggers work.

## Row level security

- `communities`, `community_rules`, `community_channels`, `community_pins`: readable by anyone.
  Archived communities are hidden from everyone but their owner.
- `community_members`: members see each other; anyone sees their own row.
- `community_messages`: members read the chat. Staff see everything, including held and removed
  messages. A held message shows only to its author and staff. The lounge needs a subscription.
  A pinned, live message is readable by anyone (the preview).
- `community_best_of`: members only. `community_reports`: the reporter and staff.

## RPCs (all `security definer`, all check the caller's role)

| Function | Who | Does |
|---|---|---|
| `community_moderate_message(p_message, p_action)` | owner, mod | `keep` (release a hold), `hide`, `unhide`, `remove`; resolves open reports |
| `community_mute(p_community, p_user, p_hours)` | owner, mod | 0 to 720 hours; 0 lifts it; only the owner mutes a mod; nobody mutes the owner |
| `community_remove_member(p_community, p_user)` | owner, mod | removes; only the owner removes a mod; nobody removes the owner |
| `community_set_role(p_community, p_user, p_role)` | owner | `mod` or `member` |
| `community_pin(p_message, p_on)` | owner, mod | pin or unpin |
| `community_save_best_of(p_message, p_topic, p_on)` | owner, mod | needs the 500 unlock |

`community_messages` is added to the `supabase_realtime` publication (if it exists) for the live chat.

## The app side

- `src/lib/db/communities.ts` is the only file that talks to these tables.
- `src/lib/flags/communities.ts` reads `FEATURE_COMMUNITIES` (`off` / `allowlist:emails` / `on`).
  Production starts on an allowlist so only the team sees Communities. Everyone else still
  sees Explore. Switch the flag to `on` when you want it public.

## Not in this migration (later steps)

- The Guard bot: migration 0072, below.
- Live events, helper bots and the market bot: later.
- Anything that counts stances.

## Applied

1. Stub assumptions checked on live STOA: `profiles.followers_count`, the shape of
   `subscriptions` (creator, subscriber, active status) used by `community_is_subscriber`,
   `reports.id`, `polls.id`.
2. 0071 applied, then 0072 (the Guard bot).
3. `FEATURE_COMMUNITIES=allowlist:<team emails>` on Vercel. Switch to `on` when ready
   for everyone.

## The Guard bot (migration 0072)

`supabase/migrations/0072_community_guard.sql`. Applied after 0071.

The Guard bot is on in every community, always. It runs in the database, so a message sent
straight to the API is checked the same way as one sent from the app. It only **holds**, it never
deletes: a held message shows only to its author and to the creator and moderators, who keep,
hide or remove it from the review queue (`/communities/[slug]/moderation`). The creator and
moderators are never held. An edit is read again, and an edited message that is now held loses
its pin and its Best of place.

`community_guard_reason(body, author)` returns the first reason that matches, or null:

| Reason | What it looks for |
|---|---|
| `link` | Invite links (Telegram, WhatsApp, Discord), "DM me" and the like, crypto wallet addresses |
| `pump` | Price promises and pressure: "to the moon", "10x by Friday", "guaranteed", "risk-free", "get in now", "before it moves" |
| `advice` | Telling someone what to do with their money: "you should buy", "sell it now", "put your savings", "go all in" |
| `new_account` | Any outside link (not stoamarket.ai) from an account younger than 7 days |

It is deliberately conservative: talking about a stock, a position or a filing is never held.
Tested on local Postgres: 12 cases, 8 held for the right reason (one of them an edit) and 4 not held (one of them the creator's).
Two triggers, named so they fire after 0071's (Postgres runs same-event triggers in name order):
`community_messages_guard_insert` and `community_messages_guard_update_scan`.

When it is applied, `held_reason` values match the check on `community_messages.held_reason`.

## Admin communities (migration 0073)

`supabase/migrations/0073_community_admin_open.sql`. Draft, applied after 0071 and 0072.

A Stoa admin (`profiles.role = 'admin'`) can open a community without the 100 followers, so the
team can run its own community and try every feature before any creator qualifies. The
migration replaces `communities_before_insert`: for an admin it skips the follower check and
sets `founding`, so every channel and tool is unlocked from day one and the community shows the
Founding badge. Everyone else is unchanged. The app shows admins the open form straight away
(`canOpenCommunity(followers, isAdmin)`); until 0073 is applied the database still refuses them.
