import { type Block, type Intensity, type Segment, type TrainingSession, addDays, paceRange } from '../shared/training.js';
import { seal, unseal } from './crypto.js';
import { HttpError } from './http.js';
import { repo } from './repo.js';
import { loadWeeks } from './training.js';

/**
 * Sends the planned runs of the next two weeks to Intervals.icu as structured workouts (fast parts
 * with a pace window, easy parts with the heart-rate zones from the runner's Intervals settings), so apps like Watchletic put them on the watch.
 * Events are matched by external_id `rtgt-<session id>`: changes update them, removed or skipped
 * sessions are deleted there. Only events this app created are touched.
 */

const API = 'https://intervals.icu/api/v1';
export const DAYS_AHEAD = 14;
const PREFIX = 'rtgt-';

const auth = (key: string) => `Basic ${Buffer.from(`API_KEY:${key}`).toString('base64')}`;

async function call<T>(key: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${path}`, { ...init, headers: { Authorization: auth(key), 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) } });
  if (r.status === 401 || r.status === 403) throw new HttpError(400, 'Intervals.icu did not accept the API key');
  if (!r.ok) throw new HttpError(502, `Intervals.icu answered ${r.status}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : null) as T;
}

// ---- connection ----

export async function saveIntervals(uid: string, rawKey: string, rawAthlete?: string) {
  const key = rawKey.trim();
  const athleteId = (rawAthlete ?? '').trim() || '0';
  if (!/^[A-Za-z0-9]{10,64}$/.test(key)) throw new HttpError(400, 'Enter the API key from Intervals.icu (Settings → Developer Settings).');
  if (!/^(0|i?\d{1,12})$/.test(athleteId)) throw new HttpError(400, 'Athlete id: 0 or your id like i123456');
  const me = await call<{ id?: string; name?: string }>(key, `/athlete/${athleteId}`);
  await repo.updateSecrets(uid, { intervals: seal('intervals-key', { key }) });
  await repo.updateUser(uid, { intervals: { athleteId, name: me?.name ?? '', connectedAt: new Date().toISOString() } });
  return { name: me?.name ?? '' };
}

export async function deleteIntervals(uid: string) {
  await repo.updateSecrets(uid, { intervals: null });
  await repo.updateUser(uid, { intervals: null });
}

async function intervalsFor(uid: string): Promise<{ key: string; athleteId: string } | null> {
  const [secrets, user] = await Promise.all([repo.getSecrets(uid), repo.getUser(uid)]);
  if (!secrets.intervals || !user?.intervals) return null;
  const v = unseal<{ key: string }>('intervals-key', secrets.intervals);
  return v ? { key: v.key, athleteId: user.intervals.athleteId } : null;
}

// ---- workout text (Intervals.icu workout format) ----

/**
 * Heart-rate zone per effort (Intervals' 7 zones, the runner's own boundaries). Recoveries have no
 * target: heart rate falls too slowly to follow one.
 */
const ZONE: Record<Intensity, string | null> = {
  walk: null,
  jog: null,
  easy: 'Z2 HR',
  long: 'Z2 HR',
  steady: 'Z3 HR',
  mp: 'Z3 HR',
  hmp: 'Z4 HR',
  threshold: 'Z4 HR',
  '10k': 'Z4 HR',
  '5k': 'Z5 HR',
  stride: null,
};
/** Fast parts go by pace: heart rate lags 1–2 minutes behind, longer than a short rep. */
const PACED: Intensity[] = ['mp', 'hmp', 'threshold', '10k', '5k'];
/** Step names without digits, so Intervals does not read them as a duration. */
const NAME: Record<Intensity, string> = {
  walk: 'Gehen',
  jog: 'Traben',
  easy: 'Locker',
  long: 'Locker',
  steady: 'Zuegig ruhig',
  mp: 'Marathontempo',
  hmp: 'HM-Tempo',
  threshold: 'Schwelle',
  '10k': 'Tempo',
  '5k': 'Zuegig',
  stride: 'Steigerung',
};
const LABEL: Partial<Record<Intensity, string>> = { easy: 'Locker', long: 'Langer Lauf', steady: 'Zügig-ruhig', mp: 'Marathontempo', hmp: 'Halbmarathontempo', threshold: 'Schwelle', '10k': '10-km-Tempo', '5k': 'Zügig' };

const dur = (km?: number, seconds?: number) => {
  if (km !== undefined) return `${Math.round(km * 100) / 100}km`;
  const s = Math.round(seconds ?? 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m && r ? `${m}m${r}s` : m ? `${m}m` : `${r}s`;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function target(i: Intensity, ref10kS?: number): string | null {
  const r = PACED.includes(i) ? paceRange(i, ref10kS) : null;
  return r ? `${fmt(r[0])}-${fmt(r[1])}/km Pace` : ZONE[i];
}
const step = (name: string, { intensity, km, seconds }: Segment, ref10kS?: number) => [`- ${name}`, dur(km, seconds), target(intensity, ref10kS)].filter(Boolean).join(' ');

function blockText(b: Block, ref10kS?: number): string {
  const name = b.kind === 'warmup' ? 'Einlaufen' : b.kind === 'cooldown' ? 'Auslaufen' : NAME[b.work.intensity];
  const header = b.kind === 'warmup' ? 'Warmup' : b.kind === 'cooldown' ? 'Cooldown' : b.kind === 'strides' ? 'Steigerungen' : 'Main Set';
  const work = step(name, b.work, ref10kS);
  if (b.reps <= 1) return `${header}\n${work}`;
  const rest = b.rest ? `\n${step(NAME[b.rest.intensity], b.rest, ref10kS)}` : '';
  return `${header}\n\n${b.reps}x\n${work}${rest}`;
}

/** Description with the coach's notes, the pace windows and the structured steps. */
export function workoutText(s: TrainingSession, ref10kS?: number): string {
  const notes = s.details.map((d) => (d.vars ? Object.entries(d.vars).reduce((t, [k, v]) => t.replace(`{${k}}`, String(v)), d.en) : d.en));
  const used = [...new Set((s.blocks ?? []).flatMap((b) => [b.work.intensity, ...(b.rest ? [b.rest.intensity] : [])]))];
  const paces = used
    .map((i) => {
      const r = paceRange(i, ref10kS);
      return r && LABEL[i] ? `${LABEL[i]}: ${fmt(r[1])}–${fmt(r[0])} /km` : null;
    })
    .filter(Boolean);
  const steps = (s.blocks ?? [{ kind: 'main', reps: 1, work: { intensity: 'easy', km: s.km ?? 5 } } as Block]).map((b) => blockText(b, ref10kS));
  return [...notes, ...(paces.length ? ['', `Pace: ${paces.join(' · ')}`] : []), '', steps.join('\n\n')].join('\n').trim();
}

// ---- sync ----

interface IntervalsEvent {
  id: number;
  external_id?: string | null;
  start_date_local: string;
}

export interface SyncResult {
  sent: number;
  deleted: number;
  from: string;
  to: string;
}

/** Bring Intervals.icu in line with the plan for the next two weeks. Returns null when not connected. */
export async function syncIntervals(uid: string, today = new Date().toISOString().slice(0, 10)): Promise<SyncResult | null> {
  const conn = await intervalsFor(uid);
  const plan = await repo.getTrainingPlan(uid);
  if (!conn || !plan) return null;
  const to = addDays(today, DAYS_AHEAD - 1);
  try {
    const weeks = await loadWeeks(uid, plan, today, to);
    const runs = weeks
      .flatMap((w) => w.sessions)
      .filter((s) => (s.kind === 'run' || s.kind === 'race') && s.date >= today && s.date <= to && s.status !== 'skipped');
    const events = runs.map((s) => ({
      category: 'WORKOUT',
      type: 'Run',
      start_date_local: `${s.date}T00:00:00`,
      name: s.title.vars ? Object.entries(s.title.vars).reduce((t, [k, v]) => t.replace(`{${k}}`, String(v)), s.title.en) : s.title.en,
      external_id: `${PREFIX}${s.id}`,
      description: workoutText(s, plan.ref10kS),
    }));
    if (events.length) await call(conn.key, `/athlete/${conn.athleteId}/events/bulk?upsert=true`, { method: 'POST', body: JSON.stringify(events) });
    const wanted = new Set(events.map((e) => e.external_id));
    const existing = await call<IntervalsEvent[]>(conn.key, `/athlete/${conn.athleteId}/events?oldest=${today}&newest=${to}`);
    const stale = (existing ?? []).filter((e) => e.external_id?.startsWith(PREFIX) && !wanted.has(e.external_id));
    for (const e of stale) await call(conn.key, `/athlete/${conn.athleteId}/events/${e.id}`, { method: 'DELETE' });
    await repo.updateUser(uid, { intervals: { ...(await repo.getUser(uid))!.intervals!, lastSyncAt: new Date().toISOString(), lastCount: events.length, lastError: null } });
    return { sent: events.length, deleted: stale.length, from: today, to };
  } catch (e) {
    const user = await repo.getUser(uid);
    if (user?.intervals) await repo.updateUser(uid, { intervals: { ...user.intervals, lastError: e instanceof Error ? e.message : String(e), lastErrorAt: new Date().toISOString() } });
    throw e;
  }
}

/** After a change: sync quietly; a failure is recorded on the connection, not thrown. */
export async function syncIntervalsQuietly(uid: string): Promise<void> {
  try {
    await syncIntervals(uid);
  } catch (e) {
    console.warn('intervals sync failed', uid, e instanceof Error ? e.message : e);
  }
}
