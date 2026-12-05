import { randomBytes } from 'node:crypto';
import { authed } from '../../server/access.js';
import { HttpError, json, readJson } from '../../server/http.js';
import { repo } from '../../server/repo.js';
import { getRoute } from '../../server/strava.js';
import { tokensFor } from '../../server/sync.js';
import { loadWeek } from '../../server/training.js';
import { type PlannedSession, type SessionOverride, addDays, buildSeason, isIsoDate, mondayOf, parseSessionContent, planWeek } from '../../shared/training.js';

interface Body {
  id?: unknown;
  /** 'done' | 'skipped', or null to go back to planned (runs then count as done again once Strava has them). */
  status?: unknown;
  /** Another day of the same week, or null for the planned day. */
  date?: unknown;
  /** Ticked exercise ids. */
  done?: unknown;
  /** kg per exercise id. */
  weights?: unknown;
  /** The coach's version of the session (see parseSessionContent), or null to go back to the generated one. */
  replace?: unknown;
  /** true hides the session, false shows it again. */
  removed?: unknown;
  /** The coach's feedback text, or null to remove it. */
  feedback?: unknown;
  /** { id } of a saved Strava route to run it on, or null to unlink. */
  route?: unknown;
}

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/**
 * PATCH – change one session: done/skipped, move within the week, tick exercises, log weights,
 * replace or remove it, write feedback. Returns the updated week.
 */
export const PATCH = authed(async (req, user) => {
  const b = await readJson<Body>(req);
  if (typeof b.id !== 'string' || !isIsoDate(b.id.slice(0, 10))) throw new HttpError(400, 'missing session id');
  const plan = await repo.getTrainingPlan(user.uid);
  if (!plan) throw new HttpError(404, 'no training plan');
  const weekOf = b.id.slice(0, 10);
  const existing = await repo.listSessionOverrides(user.uid, weekOf, weekOf);
  const prev = existing.find((o) => o.id === b.id);
  const season = buildSeason(plan);
  const idx = season.findIndex((s) => s.weekOf === weekOf);
  const generated = idx >= 0 ? planWeek(season[idx], idx).find((s) => s.id === b.id) : undefined;
  const addedBase: PlannedSession | undefined = prev?.added && prev.replace && prev.date ? { id: prev.id, weekOf, date: prev.date, ...prev.replace } : undefined;
  const base = generated ?? addedBase;
  if (!base) throw new HttpError(404, 'session not found');

  const o: SessionOverride = { ...(prev ?? { id: base.id, weekOf }), updatedAt: new Date().toISOString() };

  if (b.replace !== undefined) {
    if (b.replace === null) {
      if (o.added) throw new HttpError(400, 'an added session cannot be reset; remove it instead');
      delete o.replace;
    } else {
      const c = parseSessionContent(b.replace);
      if (typeof c === 'string') throw new HttpError(400, c);
      o.replace = c;
      // ticks belong to the old exercises
      o.done = (o.done ?? []).filter((id) => c.exercises?.some((e) => e.id === id));
    }
  }
  const current = o.replace ? { ...base, ...o.replace } : base;

  if (b.removed !== undefined) {
    if (typeof b.removed !== 'boolean') throw new HttpError(400, 'removed must be true or false');
    if (b.removed) o.removed = true;
    else delete o.removed;
  }
  if (b.status !== undefined) {
    if (b.status === null) delete o.status;
    else if (b.status === 'done' || b.status === 'skipped') o.status = b.status;
    else throw new HttpError(400, 'status must be done, skipped or null');
  }
  if (b.date !== undefined) {
    const planned = o.added ? undefined : base.date;
    if (b.date === null || b.date === planned) {
      if (!o.added) delete o.date;
    } else if (isIsoDate(b.date) && b.date >= weekOf && b.date <= addDays(weekOf, 6)) o.date = b.date;
    else throw new HttpError(400, 'a session can only move within its week');
  }
  const ids = new Set((current.exercises ?? []).map((e) => e.id));
  if (b.done !== undefined) {
    if (!Array.isArray(b.done) || !b.done.every((x) => typeof x === 'string' && ids.has(x))) throw new HttpError(400, 'unknown exercise');
    o.done = [...new Set(b.done as string[])];
  }
  if (b.weights !== undefined) {
    if (!b.weights || typeof b.weights !== 'object' || Array.isArray(b.weights)) throw new HttpError(400, 'weights must be an object');
    const w: Record<string, number> = {};
    for (const [k, v] of Object.entries(b.weights as Record<string, unknown>)) {
      if (!ids.has(k) || typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 200) throw new HttpError(400, 'weights are kg between 0 and 200');
      if (v > 0) w[k] = Math.round(v * 2) / 2;
    }
    o.weights = w;
  }
  if (b.feedback !== undefined) {
    if (b.feedback === null || b.feedback === '') {
      delete o.feedback;
      delete o.feedbackAt;
    } else if (typeof b.feedback === 'string' && b.feedback.length <= 4000) {
      o.feedback = b.feedback.trim();
      o.feedbackAt = o.updatedAt;
    } else throw new HttpError(400, 'feedback: text of at most 4000 characters');
  }

  if (b.route !== undefined) {
    if (b.route === null) delete o.route;
    else {
      const rid = b.route && typeof b.route === 'object' ? (b.route as { id?: unknown }).id : undefined;
      if ((typeof rid !== 'string' && typeof rid !== 'number') || !/^\d{1,25}$/.test(String(rid))) throw new HttpError(400, 'route: { id } of a Strava route');
      if (current.kind !== 'run' && current.kind !== 'race') throw new HttpError(400, 'routes are for runs');
      const tokens = await tokensFor(user.uid);
      if (!tokens) throw new HttpError(409, 'Connect Strava first');
      let r;
      try {
        r = await getRoute(tokens, String(rid));
      } catch {
        throw new HttpError(404, 'route not found on Strava (private routes need the read_all permission)');
      }
      o.route = { id: r.id, name: r.name.slice(0, 120), km: r.km, elevationM: r.elevationM, polyline: r.polyline.slice(0, 20_000) };
    }
  }

  await repo.putSessionOverride(user.uid, o);
  return json({ week: await loadWeek(user.uid, plan, weekOf) }, noStore);
}, { apiToken: true });

/** POST { date, kind, type, title, details, blocks | km, minutes, exercises } – add a session to a day. Returns its id and the week. */
export const POST = authed(async (req, user) => {
  const b = await readJson<Record<string, unknown>>(req);
  if (!isIsoDate(b.date)) throw new HttpError(400, 'date is required');
  const plan = await repo.getTrainingPlan(user.uid);
  if (!plan) throw new HttpError(404, 'no training plan');
  const c = parseSessionContent(b);
  if (typeof c === 'string') throw new HttpError(400, c);
  const weekOf = mondayOf(b.date);
  const existing = await repo.listSessionOverrides(user.uid, weekOf, weekOf);
  if (existing.filter((o) => o.added && !o.removed).length >= 14) throw new HttpError(400, 'at most 14 added sessions per week');
  const id = `${weekOf}-x-${randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  await repo.putSessionOverride(user.uid, { id, weekOf, date: b.date, added: true, replace: c, updatedAt: now });
  return json({ id, week: await loadWeek(user.uid, plan, weekOf) }, noStore);
}, { apiToken: true });
