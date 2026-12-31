import { requireUser } from '../server/access.js';
import { logScaleWeight } from '../server/goals.js';
import { handle, json, readJson } from '../server/http.js';

/**
 * POST { key, kg, date? } – the latest weight from Apple Health, sent by a Shortcut on the iPhone.
 * The key is part of the body because that is one field less to set up on a phone. It must be a
 * weight key, which opens nothing else in the app.
 */
export const POST = handle(async (req) => {
  const b = await readJson<{ key?: unknown; kg?: unknown; date?: unknown } | null>(req);
  const key = typeof b?.key === 'string' ? b.key.trim() : '';
  const user = await requireUser(new Request(req.url, { headers: { authorization: `Bearer ${key}` } }), 'weight');
  return json(await logScaleWeight(user.uid, b?.kg, b?.date), { headers: { 'Cache-Control': 'no-store' } });
});
