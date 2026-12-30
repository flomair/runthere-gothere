import { authed } from '../../server/access.js';
import { json, readJson } from '../../server/http.js';
import { setBought } from '../../server/nutrition.js';

/** PUT { weekOf, bought: foodId[] } – ticks on the shopping list. */
export const PUT = authed(async (req, user) => {
  const b = await readJson<{ weekOf?: unknown; bought?: unknown }>(req);
  return json({ bought: await setBought(user.uid, b.weekOf, b.bought) });
}, { apiToken: 'nutrition' });
