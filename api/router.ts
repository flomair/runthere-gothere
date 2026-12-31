import { json } from '../server/http.js';
/**
 * The single Vercel Function behind every /api/* URL (Vercel's Hobby plan allows at most 12
 * functions per deployment). vercel.json rewrites /api/<path> → /api/router?__path=<path>;
 * handlers live in /routes and keep their original URLs.
 */
type Handler = (req: Request) => Promise<Response>;
type RouteModule = Partial<Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', Handler>>;

/** Handlers are imported on first use, so a failing dependency breaks one route, not all. */
export const ROUTES: Record<string, () => Promise<RouteModule>> = {
  activities: () => import('../routes/activities.js'),
  'admin/allowlist': () => import('../routes/admin/allowlist.js'),
  'admin/strava-webhook': () => import('../routes/admin/strava-webhook.js'),
  'admin/users': () => import('../routes/admin/users.js'),
  'ai-key': () => import('../routes/ai-key.js'),
  bookmarks: () => import('../routes/bookmarks.js'),
  coach: () => import('../routes/coach.js'),
  'cron/morning': () => import('../routes/cron/morning.js'),
  'cron/sync': () => import('../routes/cron/sync.js'),
  elevation: () => import('../routes/elevation.js'),
  geocode: () => import('../routes/geocode.js'),
  groups: () => import('../routes/groups.js'),
  'groups/comment': () => import('../routes/groups/comment.js'),
  'groups/feed': () => import('../routes/groups/feed.js'),
  'groups/invite': () => import('../routes/groups/invite.js'),
  'groups/join': () => import('../routes/groups/join.js'),
  'groups/kudos': () => import('../routes/groups/kudos.js'),
  'groups/leave': () => import('../routes/groups/leave.js'),
  'groups/standings': () => import('../routes/groups/standings.js'),
  health: () => import('../routes/health.js'),
  journeys: () => import('../routes/journeys.js'),
  me: () => import('../routes/me.js'),
  milestones: () => import('../routes/milestones.js'),
  'milestones/check': () => import('../routes/milestones/check.js'),
  'milestones/postcard': () => import('../routes/milestones/postcard.js'),
  'milestones/seen': () => import('../routes/milestones/seen.js'),
  narrate: () => import('../routes/narrate.js'),
  narrations: () => import('../routes/narrations.js'),
  photos: () => import('../routes/photos.js'),
  'photos/along': () => import('../routes/photos/along.js'),
  push: () => import('../routes/push.js'),
  tts: () => import('../routes/tts.js'),
  uploads: () => import('../routes/uploads.js'),
  rewards: () => import('../routes/rewards.js'),
  'milestones/unlocks': () => import('../routes/milestones/unlocks.js'),
  quests: () => import('../routes/quests.js'),
  play: () => import('../routes/play.js'),
  'groups/stages': () => import('../routes/groups/stages.js'),
  'groups/bonus': () => import('../routes/groups/bonus.js'),
  'groups/bucket': () => import('../routes/groups/bucket.js'),
  'groups/draw': () => import('../routes/groups/draw.js'),
  'quests/friends': () => import('../routes/quests/friends.js'),
  'push/test': () => import('../routes/push/test.js'),
  public: () => import('../routes/public.js'),
  route: () => import('../routes/route.js'),
  shares: () => import('../routes/shares.js'),
  'strava/callback': () => import('../routes/strava/callback.js'),
  'strava/connect': () => import('../routes/strava/connect.js'),
  'strava/disconnect': () => import('../routes/strava/disconnect.js'),
  'strava/sync': () => import('../routes/strava/sync.js'),
  'strava/webhook': () => import('../routes/strava/webhook.js'),
  surroundings: () => import('../routes/surroundings.js'),
  training: () => import('../routes/training.js'),
  'training/session': () => import('../routes/training/session.js'),
  'training/weeks': () => import('../routes/training/weeks.js'),
  'training/note': () => import('../routes/training/note.js'),
  goals: () => import('../routes/goals.js'),
  scale: () => import('../routes/scale.js'),
  nutrition: () => import('../routes/nutrition.js'),
  'nutrition/item': () => import('../routes/nutrition/item.js'),
  'nutrition/shopping': () => import('../routes/nutrition/shopping.js'),
  'nutrition/lookup': () => import('../routes/nutrition/lookup.js'),
  'nutrition/label': () => import('../routes/nutrition/label.js'),
  'strava/routes': () => import('../routes/strava/routes.js'),
  tokens: () => import('../routes/tokens.js'),
  mcp: () => import('../routes/mcp.js'),
  intervals: () => import('../routes/intervals.js'),
  'intervals/sync': () => import('../routes/intervals/sync.js'),
  'oauth/register': () => import('../routes/oauth/register.js'),
  'oauth/authorize': () => import('../routes/oauth/authorize.js'),
  'oauth/approve': () => import('../routes/oauth/approve.js'),
  'oauth/token': () => import('../routes/oauth/token.js'),
  'well-known/oauth-protected-resource': () => import('../routes/well-known.js'),
  'well-known/oauth-protected-resource/api/mcp': () => import('../routes/well-known.js'),
  'well-known/oauth-authorization-server': () => import('../routes/well-known.js'),
  'well-known/oauth-authorization-server/api/mcp': () => import('../routes/well-known.js'),
  'well-known/openid-configuration': () => import('../routes/well-known.js'),
  'trails/route': () => import('../routes/trails/route.js'),
  'trails/search': () => import('../routes/trails/search.js'),
};

/** "/api/strava/sync" or "?__path=strava/sync" → "strava/sync" */
export function routePath(url: URL): string {
  const fromRewrite = url.searchParams.get('__path');
  const raw = fromRewrite ?? url.pathname.replace(/^\/api\//, '');
  return raw.replace(/^\/+|\/+$/g, '');
}

async function dispatch(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = routePath(url);
  const load = ROUTES[path];
  if (!load) return json({ error: 'Not found' }, { status: 404 });
  let mod: RouteModule;
  try {
    mod = await load();
  } catch (e) {
    console.error(`loading route ${path} failed`, e);
    return json({ error: `Server error while loading /api/${path}: ${e instanceof Error ? e.message : e}` }, { status: 500 });
  }
  const handler = mod[req.method as keyof RouteModule];
  if (!handler) return json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: Object.keys(mod).join(', ') } });
  // hide the internal routing parameter from the handlers
  if (url.searchParams.has('__path')) {
    url.searchParams.delete('__path');
    url.pathname = `/api/${routePath(new URL(req.url))}`;
    req = new Request(url, req);
  }
  try {
    return await handler(req);
  } catch (e) {
    console.error(`route ${path} crashed`, e);
    return json({ error: `Server error in /api/${path}: ${e instanceof Error ? e.message : e}` }, { status: 500 });
  }
}

export const GET = dispatch;
export const POST = dispatch;
export const PUT = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
