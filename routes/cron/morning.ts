import { HttpError, handle, json } from '../../server/http.js';
import { sendMorning } from '../../server/morning.js';

/** GET /api/cron/morning – the daily notification with today's sessions and dinner (vercel.json "crons", CRON_SECRET). */
export const GET = handle(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) throw new HttpError(401, 'unauthorized');
  return json({ results: await sendMorning() });
});
