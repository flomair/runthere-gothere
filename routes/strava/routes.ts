import { authed } from '../../server/access.js';
import { HttpError, json } from '../../server/http.js';
import { repo } from '../../server/repo.js';
import { listRoutes } from '../../server/strava.js';
import { tokensFor } from '../../server/sync.js';

/**
 * GET – the user's saved Strava routes (runs first), to link them to training sessions.
 * privateAccess: whether the connection may read private routes (null = unknown, connected before scopes were stored).
 */
export const GET = authed(async (_req, user) => {
  const [tokens, doc] = await Promise.all([tokensFor(user.uid), repo.getUser(user.uid)]);
  const athleteId = doc?.strava?.athleteId;
  if (!tokens || !athleteId) throw new HttpError(409, 'Connect Strava first');
  const routes = await listRoutes(tokens, athleteId);
  const scope = doc?.strava?.scope;
  return json(
    { routes: routes.sort((a, b) => Number(b.type === 2) - Number(a.type === 2) || Number(b.starred) - Number(a.starred) || a.name.localeCompare(b.name)), privateAccess: scope === undefined ? null : scope.includes('read_all') },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}, { apiToken: true });
