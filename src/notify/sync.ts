// Talks to Supabase (anonymous sign-in, no accounts). Every call fails soft: the app works without it.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, VAPID_PUBLIC_KEY } from './config';
import type { CardInfo } from './cards';
import { effectiveQuiet, type NotifyPrefs } from './prefs';

let client: SupabaseClient | null = null;
const sb = () => (client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'stardust-quest-auth' } }));

async function userId(): Promise<string> {
  const { data } = await sb().auth.getSession();
  if (data.session) return data.session.user.id;
  const r = await sb().auth.signInAnonymously();
  if (r.error || !r.data.user) throw r.error ?? new Error('sign-in failed');
  return r.data.user.id;
}

export type Support = 'ok' | 'unsupported';
export const pushSupport = (): Support =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'ok' : 'unsupported';
export const permission = (): NotificationPermission | 'unsupported' => (pushSupport() === 'ok' ? Notification.permission : 'unsupported');

export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

const b64ToBytes = (b: string) => {
  const pad = '='.repeat((4 - (b.length % 4)) % 4);
  const raw = atob((b + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export async function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch {
    return null;
  }
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registerWorker();
  if (!reg) return null;
  await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/** Ask permission (must come from a tap) and subscribe this device. Returns the resulting permission. */
export async function enablePush(): Promise<NotificationPermission | 'unsupported'> {
  if (pushSupport() !== 'ok') return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm;
  const reg = await registerWorker();
  if (!reg) return 'unsupported';
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) }));
  void sub;
  return 'granted';
}

/** Push this device's settings and today's cards to Supabase. */
export async function syncAll(prefs: NotifyPrefs, cards: CardInfo[], date: string): Promise<boolean> {
  try {
    const uid = await userId();
    const sub = permission() === 'granted' ? await currentSubscription() : null;
    if (sub) {
      const j = sub.toJSON();
      const { error } = await sb().from('push_subscriptions').upsert(
        { user_id: uid, endpoint: sub.endpoint, p256dh: j.keys?.p256dh ?? '', auth: j.keys?.auth ?? '', tz: deviceTz(), quiet_start: effectiveQuiet(prefs).start, quiet_end: effectiveQuiet(prefs).end, day_start: prefs.dayStart, day_end: prefs.dayEnd, enabled: prefs.enabled, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,endpoint' },
      );
      if (error) throw error;
    }
    const rows = cards.map((c) => ({ user_id: uid, card_id: c.id, title: c.title, bell_on: !prefs.bellsOff.includes(c.id), done: c.done, position: c.position, for_date: date, completed_at: c.done && c.completedAt ? c.completedAt : null, updated_at: new Date().toISOString() }));
    const { error } = await sb().from('reminders').upsert(rows, { onConflict: 'user_id,card_id' });
    if (error) throw error;
    // drop today's extras that are no longer in the list
    const keep = cards.map((c) => c.id);
    await sb().from('reminders').delete().eq('user_id', uid).like('card_id', 'tool:%').not('card_id', 'in', `(${keep.map((k) => `"${k}"`).join(',') || '""'})`);
    return true;
  } catch {
    return false;
  }
}
