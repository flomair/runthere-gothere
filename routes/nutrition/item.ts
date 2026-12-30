import { authed } from '../../server/access.js';
import { HttpError, json, readJson } from '../../server/http.js';
import { deleteItem, saveFood, saveMeals, saveRecipe } from '../../server/nutrition.js';

/** POST { food } | { recipe } | { meals: [] } – create, or replace the one with the same id. */
export const POST = authed(async (req, user) => {
  const b = await readJson<{ food?: unknown; recipe?: unknown; meals?: unknown }>(req);
  if (b?.food) return json({ food: await saveFood(user.uid, b.food) });
  if (b?.recipe) return json({ recipe: await saveRecipe(user.uid, b.recipe) });
  if (Array.isArray(b?.meals)) return json({ meals: await saveMeals(user.uid, b.meals) });
  throw new HttpError(400, 'send food, recipe or meals');
}, { apiToken: 'nutrition' });

/** DELETE ?kind=food|recipe|meal&id=… */
export const DELETE = authed(async (req, user) => {
  const q = new URL(req.url).searchParams;
  await deleteItem(user.uid, q.get('kind'), q.get('id'));
  return json({ ok: true });
}, { apiToken: 'nutrition' });
