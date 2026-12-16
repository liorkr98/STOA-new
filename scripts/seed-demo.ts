import "./load-env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_EMAIL_DOMAIN, DEMO_PASSWORD, listDemoUsers } from "./demo-data";
import {
  ANALYSTS,
  CLIPS,
  FOLLOWS,
  PEER_FOLLOWS,
  PIECES,
  READERS,
  ROOMS,
  SUBSCRIPTIONS,
  THREADS,
  assertCatalogue,
  catalogueCounts,
  type Piece,
} from "./catalogue";

/**
 * The demo catalogue: named analysts, their videos, briefs and theses, reader
 * follows, and the community rooms. Nothing is graded.
 *
 * Every account is @stoa.demo, which is what `npm run demo:teardown` keys off.
 * Existing demo publications are archived, not deleted: a locked report cannot
 * be removed until that guard changes. Archived rows are hidden from readers.
 * Communities owned by demo accounts are removed and rewritten. Accounts that
 * are not @stoa.demo, including the founder, are not touched.
 *
 * The eight local clips are attached only where the publication's ticker and
 * direction match the label burned into the picture.
 *
 * Run: npm run demo:seed
 */

function iso(daysFromNow: number) {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString();
}

function avatarUrl(seed: string) {
  return `https://api.dicebear.com/7.x/notionists/png?seed=${encodeURIComponent(seed)}&size=256&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
}
function coverUrl(seed: string) {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/1200/400`;
}

function dbType(kind: Piece["kind"]): "video" | "short_post" | "research" {
  if (kind === "video") return "video";
  if (kind === "brief") return "short_post";
  return "research";
}

async function ensureUser(
  db: SupabaseClient,
  email: string,
  meta: Record<string, string>,
  known: Map<string, string>,
) {
  const existing = known.get(email);
  if (existing) return existing;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: meta,
  });
  if (error) {
    if (error.message.toLowerCase().includes("already")) {
      const found = (await listDemoUsers(db)).find((u) => u.email === email);
      if (found) {
        known.set(email, found.id);
        return found.id;
      }
    }
    throw error;
  }
  known.set(email, data.user!.id);
  return data.user!.id;
}

function cardsFor(reportId: string, piece: Piece) {
  const cards: { report_id: string; position: number; kind: string; locked: boolean; payload: Record<string, unknown> }[] = [
    {
      report_id: reportId,
      position: 0,
      kind: "thesis",
      locked: false,
      payload: { title: piece.title, body: piece.summary },
    },
  ];
  const extra = piece.cards;
  if (!extra) return cards;
  cards.push({
    report_id: reportId,
    position: 1,
    kind: "edge",
    locked: piece.access !== "free",
    payload: {
      street: extra.street.map((text) => ({ text, ink: "plain" })),
      mine: extra.mine.map((text) => ({ text, ink: "creator_est" })),
    },
  });
  cards.push({
    report_id: reportId,
    position: 2,
    kind: "kill_switch",
    locked: piece.access !== "free",
    payload: { conditions: extra.kill.map((text) => ({ text, ink: "plain" })) },
  });
  cards.push({
    report_id: reportId,
    position: 3,
    kind: "steelman",
    locked: false,
    payload: { objection: extra.objection, answer: extra.answer },
  });
  return cards;
}

async function main() {
  assertCatalogue();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || url.includes("your-project-ref") || key.startsWith("your-")) {
    throw new Error(
      "Supabase credentials are not set. Put a real NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.",
    );
  }
  const host = new URL(url).host;
  const allowProd = process.argv.includes("--allow-prod");
  const looksDev = /localhost|127\.0\.0\.1|dev|staging|preview/i.test(url);
  console.log(`Target: ${host}${looksDev ? " (looks like a dev target)" : ""}`);
  if (!looksDev && !allowProd) {
    throw new Error(
      `${host} does not look like a development project. Re-run with --allow-prod if this is deliberate.`,
    );
  }

  const db = createClient(url, key, { auth: { persistSession: false } });
  const rosterEmails = new Set([
    ...READERS.map((r) => r.email),
    ...ANALYSTS.map((a) => `${a.handle}${DEMO_EMAIL_DOMAIN}`),
  ]);
  const existingDemo = await listDemoUsers(db);
  const knownIds = new Map(existingDemo.map((u) => [u.email, u.id]));

  if (existingDemo.length > 0) {
    console.log(`Found ${existingDemo.length} existing @stoa.demo accounts. Archiving their publications first.`);
    const ids = existingDemo.map((u) => u.id);
    let archived = 0;
    for (const u of existingDemo) {
      const { data, error } = await db
        .from("reports")
        .update({ status: "archived" })
        .eq("author_id", u.id)
        .in("status", ["published", "draft"])
        .select("id");
      if (error) {
        console.error(`  could not archive ${u.email}: ${error.message}`);
        continue;
      }
      archived += data?.length ?? 0;
    }
    console.log(`  archived ${archived} existing demo publications.`);
    const { error: roomErr, count } = await db.from("communities").delete({ count: "exact" }).in("owner_id", ids);
    if (roomErr) {
      console.log(`  communities were not cleared (${roomErr.message}). Rooms will be skipped if the table is missing.`);
    } else {
      console.log(`  removed ${count ?? 0} demo communities.`);
    }
    const strays = existingDemo.filter((u) => !rosterEmails.has(u.email));
    if (strays.length > 0) {
      console.log(`${strays.length} demo account(s) are not part of this roster. Their publications were archived. The logins were left in place:`);
      for (const u of strays) console.log(`  ${u.email}`);
    }
  }

  const readerIds = new Map<string, string>();
  for (const r of READERS) {
    const id = await ensureUser(db, r.email, { display_name: r.name, handle: r.handle }, knownIds);
    readerIds.set(r.handle, id);
    await db.from("profiles").update({ handle: r.handle, display_name: r.name, avatar_url: avatarUrl(r.handle) }).eq("id", id);
    await db.from("wallets").update({ balance: 500 }).eq("owner_id", id);
  }
  console.log(`Readers: ${readerIds.size}`);

  const analystIds = new Map<string, string>();
  for (const a of ANALYSTS) {
    const id = await ensureUser(db, `${a.handle}${DEMO_EMAIL_DOMAIN}`, { display_name: a.name, handle: a.handle }, knownIds);
    analystIds.set(a.handle, id);
    const { error } = await db
      .from("profiles")
      .update({
        role: "analyst",
        display_name: a.name,
        headline: a.headline,
        bio: a.bio,
        verified: a.verified ?? false,
        sub_price: a.sub > 0 ? a.sub : null,
        report_price: a.report > 0 ? a.report : null,
        avatar_url: avatarUrl(a.handle),
        cover_url: coverUrl(`${a.handle}-cover`),
        followers_count: a.followers,
        created_at: iso(-a.joinedDaysAgo),
        profile_config: { specialty: a.specialty, layout: "classic" },
      })
      .eq("id", id);
    if (error) throw new Error(`profile ${a.handle}: ${error.message}`);
  }

  const pieceIds = new Map<string, string>();
  let stanceColumn = true;
  let stances = 0;
  const byKind = { video: 0, brief: 0, thesis: 0 };

  for (const piece of PIECES) {
    const authorId = analystIds.get(piece.handle);
    if (!authorId) throw new Error(`missing author ${piece.handle}`);
    const when = iso(-piece.daysAgo);
    const price = piece.access === "paid" ? ANALYSTS.find((a) => a.handle === piece.handle)!.report || 8 : null;
    const { data: reportRow, error: reportErr } = await db
      .from("reports")
      .insert({
        author_id: authorId,
        type: dbType(piece.kind),
        title: piece.title,
        summary: piece.summary,
        status: "published",
        access: piece.access,
        price,
        ticker: piece.ticker,
        primary_tag: piece.tag,
        theme_tag: piece.theme ?? piece.tag,
        secondary_tags: piece.secondary,
        published_at: when,
        locked_at: when,
        created_at: when,
        likes: piece.likes,
        views: piece.views,
      })
      .select("id")
      .single();
    if (reportErr || !reportRow) throw new Error(`publication ${piece.id}: ${reportErr?.message}`);
    const reportId = (reportRow as { id: string }).id;
    pieceIds.set(piece.id, reportId);
    byKind[piece.kind] += 1;

    const { error: bodyErr } = await db.from("report_bodies").insert({ report_id: reportId, body: piece.body });
    if (bodyErr) throw new Error(`body ${piece.id}: ${bodyErr.message}`);

    if (piece.stance && stanceColumn) {
      const { error: stanceErr } = await db.from("reports").update({ stance: piece.stance }).eq("id", reportId);
      if (stanceErr && /stance/.test(stanceErr.message)) {
        stanceColumn = false;
        console.log("  reports.stance is missing. Publications keep the ticker only.");
      } else if (stanceErr) {
        throw new Error(`stance ${piece.id}: ${stanceErr.message}`);
      } else {
        stances += 1;
      }
    }

    if (piece.kind === "thesis") {
      const { error: cardErr } = await db.from("publication_cards").insert(cardsFor(reportId, piece));
      if (cardErr) console.error(`  cards skipped for ${piece.id}: ${cardErr.message}`);
    }

    if (piece.clip) {
      const clip = CLIPS[piece.clip];
      const { error: clipErr } = await db.from("video_clips").insert({
        report_id: reportId,
        creator_id: authorId,
        bunny_video_guid: `demo-local-${clip.file}-${piece.id}`,
        playback_url: `/demo/clips/${clip.file}.mp4`,
        thumbnail_url: `/demo/clips/${clip.file}.jpg`,
        duration_seconds: clip.seconds,
        status: "ready",
        published_at: when,
        created_at: when,
      });
      if (clipErr) console.error(`  clip skipped for ${piece.id}: ${clipErr.message}`);
    }
  }

  for (const thread of THREADS) {
    const reportId = pieceIds.get(thread.pieceId);
    const readerId = readerIds.get(thread.reader);
    const piece = PIECES.find((item) => item.id === thread.pieceId);
    if (!reportId || !readerId || !piece) continue;
    const authorId = analystIds.get(piece.handle)!;
    const when = iso(-Math.max(piece.daysAgo - 0.2, 0.05));
    const { data: parent, error } = await db
      .from("comments")
      .insert({ report_id: reportId, author_id: readerId, body: thread.body, likes: 4, created_at: when })
      .select("id")
      .single();
    if (error || !parent) {
      console.error(`  comment skipped on ${thread.pieceId}: ${error?.message}`);
      continue;
    }
    if (thread.authorReply) {
      await db.from("comments").insert({
        report_id: reportId,
        author_id: authorId,
        parent_id: (parent as { id: string }).id,
        body: thread.authorReply,
        likes: 6,
        created_at: iso(-Math.max(piece.daysAgo - 0.4, 0.02)),
      });
    }
    const { count } = await db.from("comments").select("id", { count: "exact", head: true }).eq("report_id", reportId);
    await db.from("reports").update({ comment_count: count ?? 0 }).eq("id", reportId);
  }

  const idOf = (handle: string) => analystIds.get(handle) ?? readerIds.get(handle);
  for (const row of [...FOLLOWS, ...PEER_FOLLOWS]) {
    const follower = idOf(row.reader);
    if (!follower) continue;
    for (const handle of row.analysts) {
      const analyst = analystIds.get(handle);
      if (!analyst || analyst === follower) continue;
      await db.from("follows").upsert({ follower_id: follower, analyst_id: analyst }, { onConflict: "follower_id,analyst_id" });
    }
  }
  for (const sub of SUBSCRIPTIONS) {
    const subscriber = readerIds.get(sub.reader);
    const analyst = analystIds.get(sub.analyst);
    const price = ANALYSTS.find((a) => a.handle === sub.analyst)?.sub ?? 0;
    if (!subscriber || !analyst || price <= 0) continue;
    await db.from("subscriptions").upsert(
      {
        subscriber_id: subscriber,
        analyst_id: analyst,
        status: "active",
        price,
        started_at: iso(-40),
        renews_at: iso(18),
      },
      { onConflict: "subscriber_id,analyst_id" },
    );
  }

  let rooms = 0;
  let posts = 0;
  const { error: probe } = await db.from("communities").select("id").limit(1);
  if (probe) {
    console.log(`Communities skipped: ${probe.message}`);
  } else {
    for (const room of ROOMS) {
      const ownerId = analystIds.get(room.owner);
      if (!ownerId) continue;
      const { data: created, error: roomErr } = await db
        .from("communities")
        .insert({
          owner_id: ownerId,
          slug: room.slug,
          name: room.name,
          about: room.about,
          tags: room.tags,
          founding: room.founding,
          join_policy: room.join,
        })
        .select("id")
        .single();
      if (roomErr || !created) throw new Error(`community ${room.slug}: ${roomErr?.message}`);
      const communityId = (created as { id: string }).id;
      rooms += 1;
      const opened = iso(-(ANALYSTS.find((a) => a.handle === room.owner)!.joinedDaysAgo - 30));
      await db.from("communities").update({ created_at: opened }).eq("id", communityId);

      for (const [index, rule] of room.rules.entries()) {
        await db.from("community_rules").insert({
          community_id: communityId,
          position: index,
          title: rule.title,
          body: rule.body,
        });
      }

      let position = 1;
      for (const channel of room.channels) {
        const { error: chErr } = await db.from("community_channels").insert({
          community_id: communityId,
          kind: channel.kind,
          name: channel.name,
          ticker: channel.ticker ?? null,
          enabled: true,
          position,
        });
        if (chErr) throw new Error(`channel ${room.slug}/${channel.name}: ${chErr.message}`);
        position += 1;
      }

      for (const handle of room.members) {
        const userId = idOf(handle);
        if (!userId) continue;
        const { error: memErr } = await db.from("community_members").insert({
          community_id: communityId,
          user_id: userId,
          role: "member",
          rules_accepted_at: opened,
        });
        if (memErr) throw new Error(`member ${handle} in ${room.slug}: ${memErr.message}`);
      }
      const modId = idOf(room.mod);
      if (modId) {
        await db.from("community_members").update({ role: "mod" }).eq("community_id", communityId).eq("user_id", modId);
      }

      const { data: channelRows } = await db
        .from("community_channels")
        .select("id, kind, ticker")
        .eq("community_id", communityId);
      const channelId = (kind: string, ticker?: string) => {
        const rows = (channelRows ?? []) as { id: string; kind: string; ticker: string | null }[];
        if (kind === "ticker") return rows.find((row) => row.kind === "ticker" && row.ticker === ticker)?.id;
        return rows.find((row) => row.kind === kind)?.id;
      };

      for (const post of room.posts) {
        const authorId = idOf(post.author);
        const channel = channelId(post.channel, post.ticker);
        if (!authorId || !channel) {
          console.error(`  skipped a post in ${room.slug}: missing ${post.channel} ${post.ticker ?? ""}`);
          continue;
        }
        const row: Record<string, unknown> = {
          channel_id: channel,
          author_id: authorId,
          body: post.body,
        };
        if (post.attachment === "stance") {
          row.attachment = "stance";
          row.ticker = post.ticker;
          row.direction = post.direction;
        } else if (post.attachment === "ticker") {
          row.attachment = "ticker";
          row.ticker = post.ticker;
        } else if (post.attachment === "chart") {
          row.attachment = "chart";
          row.ticker = post.ticker;
          row.chart_range = post.chartRange ?? "1M";
        } else if (post.attachment === "post" && post.pieceId) {
          row.attachment = "post";
          row.publication_id = pieceIds.get(post.pieceId) ?? null;
        }
        if (post.held) {
          row.held_at = iso(-post.hoursAgo / 24);
          row.held_reason = post.held;
        }
        const { data: message, error: msgErr } = await db.from("community_messages").insert(row).select("id").single();
        if (msgErr || !message) {
          console.error(`  message skipped in ${room.slug}: ${msgErr?.message}`);
          continue;
        }
        posts += 1;
        const messageId = (message as { id: string }).id;
        await db.from("community_messages").update({ created_at: iso(-post.hoursAgo / 24) }).eq("id", messageId);
        if (post.pin) {
          await db.from("community_pins").insert({
            message_id: messageId,
            community_id: communityId,
            channel_id: channel,
            pinned_by: ownerId,
          });
        }
      }
      console.log(`  room ${room.slug}`);
    }
  }

  const expected = catalogueCounts();
  console.log(
    `\nSeeded ${ANALYSTS.length} analysts, ${READERS.length} readers, ${PIECES.length} publications ` +
      `(${byKind.video} videos, ${byKind.brief} briefs, ${byKind.thesis} theses, ${stances} with a stance).`,
  );
  console.log(`${rooms} communities, ${posts} posts, ${THREADS.length} comment threads.`);
  console.log(`Catalogue expects ${expected.pieces} publications and ${expected.rooms} rooms.`);
  console.log(`Sign in as any handle@stoa.demo with password ${DEMO_PASSWORD}`);
  console.log("Investor: investor@stoa.demo");
  console.log("Remove everything with: npm run demo:teardown");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
