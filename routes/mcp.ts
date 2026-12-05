import { type User, requireUser } from '../server/access.js';
import { HttpError, json, originOf } from '../server/http.js';
import { repo } from '../server/repo.js';
import { syncIntervals } from '../server/intervals.js';
import { listRoutes } from '../server/strava.js';
import { tokensFor } from '../server/sync.js';
import { addSession, patchSession, savePlan, setWeekNote } from '../server/training-actions.js';
import { loadWeeks, localToday, trainingResponse } from '../server/training.js';
import { daysBetween, isIsoDate } from '../shared/training.js';

/**
 * MCP server (Streamable HTTP, JSON responses) so Claude can read and change the training plan as a
 * connector. Auth: OAuth access token (a training-only API key) or a personal key, never other routes.
 */

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const SESSION_FORMAT = `Session format (for replace / add_session): { kind: run|race|strength|mobility, type: easy|long|tempo|intervals|recovery|race|strength|mobility, title: string, details: string[], blocks: [{ kind: warmup|main|cooldown|strides, reps?: 1-50, work: { intensity, km | seconds }, rest?: { intensity, km | seconds } }], km? (runs without blocks), minutes?, exercises?: [{ id, name, sets, reps: string, cue, weighted?, steps?: string[], mistakes?: string[], video?: https-url }] }. intensity: easy|long|jog|walk|steady|mp|hmp|threshold|10k|5k|stride (paces come from the plan's 10k time). Write texts in German.`;

const TOOLS = [
  {
    name: 'get_training',
    description: 'The training plan: races, holidays, starting point, 10k time, the whole season (phase, planned km and long run per week), one week in detail (sessions with structure, status, Strava runs, feedback, notes) and the next open sessions.',
    inputSchema: { type: 'object', properties: { today: { type: 'string', description: "Runner's local date YYYY-MM-DD (Europe/Berlin)" }, week: { type: 'string', description: 'Any day of the week to show in detail, default this week' } } },
  },
  {
    name: 'get_weeks',
    description: 'Up to 16 weeks in detail: sessions (id, date, kind, type, title, km, blocks, exercises, status, actual Strava run, feedback, route), extra runs, planned and run km, week note.',
    inputSchema: { type: 'object', properties: { from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD, at most 16 weeks after from' } }, required: ['from', 'to'] },
  },
  {
    name: 'save_plan',
    description: 'Create or replace the plan. Keeps the original start week. Distances: 5k|10k|half|marathon. ref10kS = current 10k time in seconds (paces are derived from it).',
    inputSchema: {
      type: 'object',
      properties: {
        races: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, date: { type: 'string' }, distance: { type: 'string', enum: ['5k', '10k', 'half', 'marathon'] } }, required: ['name', 'date', 'distance'] } },
        blackouts: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' } }, required: ['from', 'to'] } },
        startKm: { type: 'number' },
        startLongKm: { type: 'number' },
        ref10kS: { type: 'number' },
        today: { type: 'string' },
      },
      required: ['races', 'startKm', 'startLongKm'],
    },
  },
  {
    name: 'update_session',
    description: `Change one session by id (ids start with the week's Monday, e.g. 2026-12-07-tue-run, 2026-12-07-tue-strength, -wed-run, -thu-mobility, -fri-run, -fri-strength, -sun-run). Fields are optional and combinable: replace (own version of the session, null = back to the generated one), removed, feedback (text, null deletes), status (done|skipped|null), date (same week), route ({ id } of a saved Strava route, null unlinks), done (exercise ids), weights (kg per exercise id). ${SESSION_FORMAT}`,
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        replace: { type: ['object', 'null'] },
        removed: { type: 'boolean' },
        feedback: { type: ['string', 'null'] },
        status: { type: ['string', 'null'], enum: ['done', 'skipped', null] },
        date: { type: ['string', 'null'] },
        route: { type: ['object', 'null'], properties: { id: { type: 'string' } } },
        done: { type: 'array', items: { type: 'string' } },
        weights: { type: 'object' },
      },
      required: ['id'],
    },
  },
  {
    name: 'add_session',
    description: `Add a session on a date. ${SESSION_FORMAT}`,
    inputSchema: { type: 'object', properties: { date: { type: 'string' }, session: { type: 'object', description: 'The session (format above)' } }, required: ['date', 'session'] },
  },
  {
    name: 'set_week_note',
    description: "The coach's note for a week, shown above the week in the app. Empty text removes it.",
    inputSchema: { type: 'object', properties: { weekOf: { type: 'string', description: 'Any day of the week' }, note: { type: 'string' } }, required: ['weekOf', 'note'] },
  },
  {
    name: 'sync_intervals',
    description: 'Send the planned runs of the next 14 days to Intervals.icu (structured, with heart-rate zones), from where Watchletic puts them on the watch. Happens automatically after changes and daily; use this to force it or to check the result.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_strava_routes',
    description: "The runner's saved Strava routes (id, name, km, elevation, type 2 = run) to link to runs with update_session.route.",
    inputSchema: { type: 'object', properties: {} },
  },
] as const;

type Args = Record<string, unknown>;

async function callTool(user: User, name: string, a: Args): Promise<unknown> {
  switch (name) {
    case 'get_training': {
      const today = localToday(typeof a.today === 'string' ? a.today : null);
      const r = await trainingResponse(user.uid, today, typeof a.week === 'string' ? a.week : null);
      return { ...r, season: r.season.map((w) => ({ weekOf: w.weekOf, phase: w.phase, km: w.km, longKm: w.longKm, deload: w.deload, race: w.race?.name, weeksToRace: w.weeksToRace })) };
    }
    case 'get_weeks': {
      if (!isIsoDate(a.from) || !isIsoDate(a.to) || a.to < a.from || daysBetween(a.from, a.to) > 16 * 7) throw new HttpError(400, 'from/to: dates, at most 16 weeks apart');
      const plan = await repo.getTrainingPlan(user.uid);
      if (!plan) throw new HttpError(404, 'no training plan');
      return { weeks: await loadWeeks(user.uid, plan, a.from, a.to) };
    }
    case 'save_plan': {
      const r = await savePlan(user.uid, a);
      return { plan: r.plan, weeks: r.season.length, upcoming: r.upcoming };
    }
    case 'update_session':
      return { week: await patchSession(user.uid, a) };
    case 'add_session': {
      const s = a.session && typeof a.session === 'object' ? (a.session as Args) : {};
      return addSession(user.uid, { ...s, date: a.date });
    }
    case 'set_week_note':
      return { week: await setWeekNote(user.uid, a.weekOf, a.note) };
    case 'sync_intervals': {
      const r = await syncIntervals(user.uid);
      if (!r) throw new HttpError(409, 'Intervals.icu is not connected in the app (Training → settings), or there is no plan');
      return r;
    }
    case 'list_strava_routes': {
      const [tokens, doc] = await Promise.all([tokensFor(user.uid), repo.getUser(user.uid)]);
      if (!tokens || !doc?.strava?.athleteId) throw new HttpError(409, 'Strava is not connected');
      const routes = await listRoutes(tokens, doc.strava.athleteId);
      return { routes: routes.map(({ polyline: _p, ...r }) => r) };
    }
    default:
      throw new RpcError(-32602, `unknown tool ${name}`);
  }
}

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

interface RpcMessage {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Args;
}

async function handleMessage(user: User, m: RpcMessage): Promise<object | null> {
  const isRequest = m.id !== undefined && m.id !== null;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result });
  try {
    if (!m.method) throw new RpcError(-32600, 'invalid request');
    if (!isRequest) return null; // notifications (e.g. notifications/initialized) need no answer
    switch (m.method) {
      case 'initialize': {
        const asked = typeof m.params?.protocolVersion === 'string' ? m.params.protocolVersion : '';
        return ok({
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'run-there-go-there-training', title: 'Run There · Go There – Training', version: '1.0.0' },
          instructions:
            "Florian's training plan in his app. Read with get_training / get_weeks, change with update_session, add_session, set_week_note, save_plan. Runs carry a structure (blocks) with paces from the plan's 10k time. Write texts in German. Don't touch sessions he already completed or ticked. Run details (heart rate, splits) come from the Strava connector, not from here.",
        });
      }
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS });
      case 'tools/call': {
        const name = String(m.params?.name ?? '');
        if (!TOOLS.some((t) => t.name === name)) throw new RpcError(-32602, `unknown tool ${name}`);
        try {
          const out = await callTool(user, name, (m.params?.arguments as Args) ?? {});
          return ok({ content: [{ type: 'text', text: JSON.stringify(out) }] });
        } catch (e) {
          if (e instanceof RpcError) throw e;
          const msg = e instanceof HttpError ? e.message : e instanceof Error ? `server error: ${e.message}` : 'server error';
          if (!(e instanceof HttpError)) console.error('mcp tool failed', name, e);
          return ok({ content: [{ type: 'text', text: msg }], isError: true });
        }
      }
      default:
        throw new RpcError(-32601, `method not found: ${m.method}`);
    }
  } catch (e) {
    if (!isRequest) return null;
    const code = e instanceof RpcError ? e.code : -32603;
    return { jsonrpc: '2.0', id: m.id, error: { code, message: e instanceof Error ? e.message : 'error' } };
  }
}

const unauthorized = (req: Request, message: string) =>
  json({ error: message }, { status: 401, headers: { 'WWW-Authenticate': `Bearer resource_metadata="${originOf(req)}/.well-known/oauth-protected-resource", scope="training"` } });

/** POST – one JSON-RPC message or a batch. */
export async function POST(req: Request): Promise<Response> {
  let user: User;
  try {
    user = await requireUser(req, true);
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) return unauthorized(req, e.message);
    if (e instanceof HttpError) return json({ error: e.message }, { status: e.status });
    throw e;
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }, { status: 400 });
  }
  const batch = Array.isArray(body);
  const msgs = (batch ? (body as unknown[]) : [body]) as (RpcMessage | null)[];
  const answers = (await Promise.all(msgs.map((m) => handleMessage(user, m ?? {})))).filter((x): x is object => x !== null);
  if (!answers.length) return new Response(null, { status: 202 });
  return json(batch ? answers : answers[0], { headers: { 'Cache-Control': 'no-store' } });
}

/** No server-initiated stream. */
export async function GET(): Promise<Response> {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
