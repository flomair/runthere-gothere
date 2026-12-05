import { authed } from '../../server/access.js';
import { json, readJson } from '../../server/http.js';
import { setWeekNote } from '../../server/training-actions.js';

/** PUT { weekOf, note } – the coach's note for a week (null or "" removes it). Returns the week. */
export const PUT = authed(async (req, user) => {
  const b = await readJson<{ weekOf?: unknown; note?: unknown }>(req);
  return json({ week: await setWeekNote(user.uid, b.weekOf, b.note) }, { headers: { 'Cache-Control': 'no-store' } });
}, { apiToken: true });
