import { authed } from '../../server/access.js';
import { json } from '../../server/http.js';
import { lookupBarcode } from '../../server/nutrition.js';

/** GET ?code=… – a product by barcode (own foods, then Open Food Facts). Nothing is saved. */
export const GET = authed(async (req, user) => json(await lookupBarcode(user.uid, new URL(req.url).searchParams.get('code') ?? '')), { apiToken: 'nutrition' });
