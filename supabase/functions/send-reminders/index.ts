// Every cron tick: sends at most one web-push per device (morning, Star Jar evening, follow-up or hourly). Called by pg_cron through pg_net with a shared secret.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { planPush, type Plan, type ReminderRow } from '../_shared/select.ts';

// Which once-only column each kind of message claims, and how it is tagged on the phone.
const CLAIM_COL: Record<Plan['kind'], string> = { morning: 'last_morning', starjar: 'last_starjar', followup: 'follow_up_sent', hourly: 'last_hourly' };
const TAG: Record<Plan['kind'], string> = { morning: 'stardust-morning', starjar: 'stardust-starjar', followup: 'stardust-followup', hourly: 'stardust-hourly' };
const claimValue = (p: Plan): string | boolean =>
  p.kind === 'morning' ? p.claim.last_morning : p.kind === 'starjar' ? p.claim.last_starjar : p.kind === 'followup' ? true : p.claim.last_hourly;

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? '';
  const got = req.headers.get('x-cron-secret') ?? '';
  if (!secret || !safeEqual(secret, got)) return json({ error: 'forbidden' }, 403);

  let body: { dry_run?: boolean; now?: string; only_user_id?: string } = {};
  try {
    body = await req.json();
  } catch { /* empty body is fine */ }
  const at = body.now ? new Date(body.now) : new Date();

  webpush.setVapidDetails('mailto:noreply@example.com', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  let q = db.from('push_subscriptions').select('*').eq('enabled', true);
  if (body.only_user_id) q = q.eq('user_id', body.only_user_id); // test helper: limit a manual run to one user
  const { data: subs, error } = await q.order('updated_at', { ascending: false });
  if (error) return json({ error: error.message }, 500);

  // One push per physical device even if it has several stored sign-ins: newest row wins.
  const seen = new Set<string>();
  const unique = (subs ?? []).filter((s) => (seen.has(s.endpoint) ? false : (seen.add(s.endpoint), true)));

  const out = { subscriptions: unique.length, sent: 0, morning: 0, starjar: 0, followup: 0, hourly: 0, skipped: 0, removed: 0, failed: 0, dry_run: !!body.dry_run, plans: [] as { kind: string; title: string; body: string }[] };
  const rowsCache = new Map<string, ReminderRow[]>();
  for (const s of unique) {
    if (!rowsCache.has(s.user_id)) {
      const { data } = await db.from('reminders').select('card_id,title,bell_on,done,position,for_date').eq('user_id', s.user_id);
      rowsCache.set(s.user_id, (data ?? []) as ReminderRow[]);
    }
    const plan = planPush(rowsCache.get(s.user_id)!, at, {
      tz: s.tz,
      quietStart: s.quiet_start,
      quietEnd: s.quiet_end,
      enabled: s.enabled,
      dayStart: s.day_start,
      dayEnd: s.day_end,
      lastMorning: s.last_morning,
      lastHourly: s.last_hourly,
      lastStarJar: s.last_starjar,
      lastCompletedAt: s.last_completed_at,
      followUpSent: s.follow_up_sent !== false,
    });
    if (!plan) {
      out.skipped++;
      continue;
    }
    // Claim this slot first (compare-and-set), so overlapping runs can never send the same message twice.
    const col = CLAIM_COL[plan.kind];
    const claimed = claimValue(plan);
    const prev = s[col] ?? (plan.kind === 'followup' ? false : null);
    let upd = db.from('push_subscriptions').update({ [col]: claimed }).eq('user_id', s.user_id).eq('endpoint', s.endpoint);
    upd = prev === null ? upd.is(col, null) : upd.eq(col, prev);
    const { data: won, error: claimErr } = await upd.select('endpoint');
    if (claimErr || !won || won.length === 0) {
      out.skipped++;
      continue;
    }
    const undoClaim = () => db.from('push_subscriptions').update({ [col]: prev }).eq('user_id', s.user_id).eq('endpoint', s.endpoint);
    if (body.dry_run) {
      out.sent++;
      out[plan.kind]++;
      out.plans.push({ kind: plan.kind, title: plan.notice.title, body: plan.notice.body });
      continue;
    }
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: plan.notice.title, body: plan.notice.body, tag: TAG[plan.kind] }),
        { TTL: plan.kind === 'morning' || plan.kind === 'starjar' ? 3600 : 3000, urgency: 'normal' },
      );
      out.sent++;
      out[plan.kind]++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        out.removed++;
      } else {
        await undoClaim(); // not delivered: let the next tick try again
        out.failed++;
      }
    }
  }
  return json(out);
});
