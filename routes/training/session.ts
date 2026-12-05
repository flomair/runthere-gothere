import { authed } from '../../server/access.js';
import { HttpError, json, readJson } from '../../server/http.js';
import { repo } from '../../server/repo.js';
import { loadWeek } from '../../server/training.js';
import { type SessionOverride, addDays, buildSeason, isIsoDate, planWeek } from '../../shared/training.js';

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
}

/** PATCH – mark a session done or skipped, move it within its week, tick exercises, log weights. Returns the updated week. */
export const PATCH = authed(async (req, user) => {
  const b = await readJson<Body>(req);
  if (typeof b.id !== 'string' || !isIsoDate(b.id.slice(0, 10))) throw new HttpError(400, 'missing session id');
  const plan = await repo.getTrainingPlan(user.uid);
  if (!plan) throw new HttpError(404, 'no training plan');
  const weekOf = b.id.slice(0, 10);
  const season = buildSeason(plan);
  const idx = season.findIndex((s) => s.weekOf === weekOf);
  const planned = idx >= 0 ? planWeek(season[idx], idx).find((s) => s.id === b.id) : undefined;
  if (!planned) throw new HttpError(404, 'session not found');

  const prev = (await repo.listSessionOverrides(user.uid, weekOf, weekOf)).find((o) => o.id === planned.id);
  const o: SessionOverride = { ...(prev ?? { id: planned.id, weekOf }), updatedAt: new Date().toISOString() };

  if (b.status !== undefined) {
    if (b.status === null) delete o.status;
    else if (b.status === 'done' || b.status === 'skipped') o.status = b.status;
    else throw new HttpError(400, 'status must be done, skipped or null');
  }
  if (b.date !== undefined) {
    if (b.date === null || b.date === planned.date) delete o.date;
    else if (isIsoDate(b.date) && b.date >= weekOf && b.date <= addDays(weekOf, 6)) o.date = b.date;
    else throw new HttpError(400, 'a session can only move within its week');
  }
  const ids = new Set((planned.exercises ?? []).map((e) => e.id));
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

  await repo.putSessionOverride(user.uid, o);
  return json({ week: await loadWeek(user.uid, plan, weekOf) }, { headers: { 'Cache-Control': 'no-store' } });
});
