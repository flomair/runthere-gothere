import { authed } from '../../server/access.js';
import { HttpError, json, readJson } from '../../server/http.js';
import { repo } from '../../server/repo.js';
import { loadWeek } from '../../server/training.js';
import { isIsoDate, mondayOf } from '../../shared/training.js';

/** PUT { weekOf, note } – the coach's note for a week (null or "" removes it). Returns the week. */
export const PUT = authed(async (req, user) => {
  const b = await readJson<{ weekOf?: unknown; note?: unknown }>(req);
  if (!isIsoDate(b.weekOf)) throw new HttpError(400, 'weekOf must be a date');
  if (b.note !== null && b.note !== undefined && (typeof b.note !== 'string' || b.note.length > 4000)) throw new HttpError(400, 'note: text of at most 4000 characters');
  const plan = await repo.getTrainingPlan(user.uid);
  if (!plan) throw new HttpError(404, 'no training plan');
  const weekOf = mondayOf(b.weekOf);
  const note = typeof b.note === 'string' ? b.note.trim() : '';
  await repo.putSessionOverride(user.uid, { id: `${weekOf}-note`, weekOf, ...(note ? { note } : {}), updatedAt: new Date().toISOString() });
  return json({ week: await loadWeek(user.uid, plan, weekOf) }, { headers: { 'Cache-Control': 'no-store' } });
}, { apiToken: true });
