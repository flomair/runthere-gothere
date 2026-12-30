import { authed } from '../../server/access.js';
import { json } from '../../server/http.js';
import { sendTest } from '../../server/push.js';

/** POST /api/push/test – send a test notification to all of your devices. */
export const POST = authed(async (_req, user) => json(await sendTest(user.uid)));
