import { authed } from '../../server/access.js';
import { aiKeyFor } from '../../server/aikey.js';
import { HttpError, json } from '../../server/http.js';
import { explainError } from '../../server/narrate.js';
import { readLabel } from '../../server/nutrition.js';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** POST (body: photo of a nutrition label) → { food } to check and save. The photo is not stored. */
export const POST = authed(async (req, user) => {
  const type = (req.headers.get('content-type') ?? '').split(';')[0].trim();
  const mediaType = TYPES.find((x) => x === type);
  if (!mediaType) throw new HttpError(415, 'Only JPEG, PNG or WebP photos are supported.');
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length || bytes.length > 3 * 1024 * 1024) throw new HttpError(413, 'Photo too large (max 3 MB).');
  const key = await aiKeyFor(user.uid);
  if (!key) throw new HttpError(400, 'Reading photos needs your own Anthropic API key (narrator settings). You can also send the photo to Claude in the chat, or type the values in.');
  try {
    return json({ food: await readLabel(key, { data: bytes.toString('base64'), mediaType }) });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, explainError(e, key));
  }
});
