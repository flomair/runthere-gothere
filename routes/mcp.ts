import { type User, hasArea, requireUser } from '../server/access.js';
import { HttpError, json, originOf } from '../server/http.js';
import { goalsResponse, logWeight, saveGoals } from '../server/goals.js';
import { repo } from '../server/repo.js';
import { sendTest } from '../server/push.js';
import { weeklyMeans } from '../shared/goals.js';
import { syncIntervals } from '../server/intervals.js';
import { deleteItem, lookupBarcode, nutritionResponse, saveFood, saveMeals, saveRecipe, saveSettings } from '../server/nutrition.js';
import { listRoutes } from '../server/strava.js';
import { mealMacros, foodMap, roundMacros, shoppingList } from '../shared/nutrition.js';
import { tokensFor } from '../server/sync.js';
import { addSession, patchSession, savePlan, setWeekNote } from '../server/training-actions.js';
import { loadWeeks, localToday, trainingResponse } from '../server/training.js';
import { daysBetween, isIsoDate } from '../shared/training.js';

/**
 * MCP server (Streamable HTTP, JSON responses) so Claude can read and change the training plan as a
 * connector. Auth: OAuth access token (a training and nutrition API key) or a personal key, never other routes.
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
    description: 'Create or replace the plan. Keeps the original start week. Distances: 5k|10k|half|marathon. ref10kS = current 10k time in seconds (paces are derived from it). checkpoint: from that Monday the season is rebuilt from what the runner can really do (km and longest run just before it); mondayStart = runs Mon/Wed quality/Fri/Sun, shortReps = short fast reps every other Friday; left out it stays, null removes it. A blackout with running: true keeps three runs a week with a long one.',
    inputSchema: {
      type: 'object',
      properties: {
        races: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, date: { type: 'string' }, distance: { type: 'string', enum: ['5k', '10k', 'half', 'marathon'] } }, required: ['name', 'date', 'distance'] } },
        blackouts: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' }, running: { type: 'boolean' } }, required: ['from', 'to'] } },
        checkpoint: { type: ['object', 'null'], properties: { from: { type: 'string' }, km: { type: 'number' }, longKm: { type: 'number' }, mondayStart: { type: 'boolean' }, shortReps: { type: 'boolean' } } },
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
  {
    name: 'send_test_notification',
    description: "Send the app's fixed test notification to the account owner's own devices. Returns how many devices are signed up, how many were reached and why others were not. Only when he asks for it.",
    inputSchema: { type: 'object', properties: {} },
  },
] as const;

/** Only for keys that include the nutrition area. */
const NUTRITION_TOOLS = [
  {
    name: 'get_nutrition',
    description: 'One week of nutrition: people with portion sizes (the first is the account owner), daily targets (they follow the training plan), planned meals, what the owner gets per day, recipes, foods (per 100 g/ml) and the shopping list.',
    inputSchema: { type: 'object', properties: { week: { type: 'string', description: 'Any day of the week, YYYY-MM-DD, default this week' } } },
  },
  {
    name: 'save_nutrition_settings',
    description: "The household and the owner's daily targets. Replaces the settings. people: [{ id, name, factor }] (factor 1 = standard adult portion, the owner first; keep existing ids). kcal per kind of day, protein and fat in g; carbs fill the rest. No targets for the other people.",
    inputSchema: {
      type: 'object',
      properties: {
        people: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, factor: { type: 'number' } }, required: ['id', 'name', 'factor'] } },
        kcal: { type: 'object', properties: { rest: { type: 'number' }, run: { type: 'number' }, long: { type: 'number' } }, required: ['rest', 'run', 'long'] },
        protein: { type: 'number' },
        fat: { type: 'number' },
      },
      required: ['people', 'kcal', 'protein', 'fat'],
    },
  },
  {
    name: 'save_food',
    description: 'Create or change a food, e.g. from a photo of a nutrition label in the chat. Copy the printed values per 100 g or ml, do not estimate. vegetarian: true, false, or null if the label does not tell (gelatine, rennet). With an existing id it replaces that food.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string', description: 'German' },
        brand: { type: 'string' },
        barcode: { type: 'string' },
        unit: { type: 'string', enum: ['g', 'ml'] },
        per100: { type: 'object', properties: { kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' } }, required: ['kcal', 'protein', 'carbs', 'fat'] },
        pieceG: { type: 'number', description: 'Weight of one piece or slice' },
        category: { type: 'string', enum: ['produce', 'dairy', 'chilled', 'bread', 'dry', 'canned', 'frozen', 'other'] },
        vegetarian: { type: ['boolean', 'null'] },
      },
      required: ['name', 'per100'],
    },
  },
  {
    name: 'lookup_barcode',
    description: 'Look up a product by barcode (own foods, then Open Food Facts). Saves nothing; check the values, then use save_food.',
    inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
  },
  {
    name: 'save_recipe',
    description: 'Create or change a recipe (vegetarian). Amounts are raw weights in g/ml for the whole recipe; portions = standard adult portions. Use food ids from get_nutrition; create missing foods first with save_food. With an existing id it replaces that recipe. Texts in German.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        portions: { type: 'number' },
        minutes: { type: 'number' },
        ingredients: { type: 'array', items: { type: 'object', properties: { foodId: { type: 'string' }, amount: { type: 'number' } }, required: ['foodId', 'amount'] } },
        steps: { type: 'array', items: { type: 'string' } },
        note: { type: 'string', description: 'E.g. how to adapt it for children' },
      },
      required: ['name', 'portions', 'ingredients'],
    },
  },
  {
    name: 'plan_meals',
    description: 'Create or replace meals (all or none are saved). A meal has recipeId, or items [{ foodId, amount }] eaten by the owner alone. portions: portion size per person id for this meal, 0 = not eating along, left out = usual size. extra: more standard portions to cook for later. leftover: true for food cooked earlier (not on the shopping list). Leave meals marked eaten alone.',
    inputSchema: {
      type: 'object',
      properties: {
        meals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              date: { type: 'string' },
              slot: { type: 'string', enum: ['breakfast', 'lunch', 'snack', 'dinner'] },
              recipeId: { type: 'string' },
              items: { type: 'array', items: { type: 'object', properties: { foodId: { type: 'string' }, amount: { type: 'number' } }, required: ['foodId', 'amount'] } },
              portions: { type: 'object' },
              extra: { type: 'number' },
              leftover: { type: 'boolean' },
              eaten: { type: 'boolean' },
            },
            required: ['date', 'slot'],
          },
        },
      },
      required: ['meals'],
    },
  },
  {
    name: 'delete_nutrition_item',
    description: 'Delete a meal, recipe or food by id. Foods that a recipe uses stay.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['meal', 'recipe', 'food'] }, id: { type: 'string' } }, required: ['kind', 'id'] },
  },
] as const;

/** Only for keys that include goals and weight. */
const GOAL_TOOLS = [
  {
    name: 'get_goals',
    description: 'Goals across areas: target times for the races of the training plan, weight goals, and weight readings with weekly means. Judge weight by weekly means only.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'save_goals',
    description: 'Replace the goals. races: target time (targetS, seconds) and optional dream time (dreamS) per race date of the plan, with a short German note. weight: milestones { by, kg }; floorKg: do not go below. Plan at most about 0.5–0.7 kg per week.',
    inputSchema: {
      type: 'object',
      properties: {
        races: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, targetS: { type: 'number' }, dreamS: { type: 'number' }, note: { type: 'string' } }, required: ['date', 'targetS'] } },
        weight: { type: 'array', items: { type: 'object', properties: { by: { type: 'string', description: 'YYYY-MM-DD' }, kg: { type: 'number' } }, required: ['by', 'kg'] } },
        floorKg: { type: 'number' },
      },
      required: ['races', 'weight'],
    },
  },
  {
    name: 'log_weight',
    description: 'Save a weight reading for a day (morning, before breakfast). One per day; a second one replaces it.',
    inputSchema: { type: 'object', properties: { date: { type: 'string' }, kg: { type: 'number' } }, required: ['date', 'kg'] },
  },
] as const;

/** Older keys keep what they were approved for. */
const toolsFor = (user: User) => [...TOOLS, ...(hasArea(user.scope, 'nutrition') ? NUTRITION_TOOLS : []), ...(hasArea(user.scope, 'goals') ? GOAL_TOOLS : [])];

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
      // clients that still know the older form of this tool send the object as text
      if (typeof a.checkpoint === 'string') {
        try {
          a = { ...a, checkpoint: JSON.parse(a.checkpoint) as unknown };
        } catch {
          throw new HttpError(400, 'checkpoint must be an object');
        }
      }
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
    case 'send_test_notification':
      return sendTest(user.uid);
    case 'get_nutrition': {
      const r = await nutritionResponse(user.uid, isIsoDate(a.week) ? a.week : localToday(null));
      const people = r.settings?.people ?? [];
      const foods = foodMap(r.foods);
      const recipes = new Map(r.recipes.map((x) => [x.id, x]));
      const days = r.targets.map((x) => {
        const planned = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
        for (const m of r.meals.filter((y) => y.date === x.date)) {
          const v = mealMacros(m, people[0], people, recipes, foods);
          for (const k of ['kcal', 'protein', 'carbs', 'fat'] as const) planned[k] += v[k];
        }
        return { ...x, planned: roundMacros(planned) };
      });
      return { weekOf: r.weekOf, settings: r.settings, days, meals: r.meals, recipes: r.recipes, foods: r.foods.map(({ updatedAt: _u, source: _s, ...f }) => f), shopping: shoppingList(r.meals, people, recipes, foods) };
    }
    case 'save_nutrition_settings':
      return { settings: await saveSettings(user.uid, a) };
    case 'save_food':
      return { food: await saveFood(user.uid, { ...a, source: 'coach' }) };
    case 'lookup_barcode':
      return lookupBarcode(user.uid, String(a.code ?? ''));
    case 'save_recipe':
      return { recipe: await saveRecipe(user.uid, a) };
    case 'plan_meals':
      return { meals: await saveMeals(user.uid, Array.isArray(a.meals) ? a.meals : []) };
    case 'delete_nutrition_item':
      await deleteItem(user.uid, a.kind, a.id);
      return { ok: true };
    case 'get_goals': {
      const r = await goalsResponse(user.uid);
      return { ...r, weeklyMeans: weeklyMeans(r.weights) };
    }
    case 'save_goals':
      return { goals: await saveGoals(user.uid, a) };
    case 'log_weight':
      return { weight: await logWeight(user.uid, a) };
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
            "Florian's training plan in his app. Read with get_training / get_weeks, change with update_session, add_session, set_week_note, save_plan. Runs carry a structure (blocks) with paces from the plan's 10k time. Write texts in German. Don't touch sessions he already completed or ticked. Run details (heart rate, splits) come from the Strava connector, not from here." +
            (hasArea(user.scope, 'nutrition') ? ' Nutrition: get_nutrition first, then save_food, save_recipe, plan_meals. The household is vegetarian. Plan with the family portions; targets are only for the account owner, never for other people or children.' : ''),
        });
      }
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: toolsFor(user) });
      case 'tools/call': {
        const name = String(m.params?.name ?? '');
        if (!toolsFor(user).some((t) => t.name === name)) throw new RpcError(-32602, `unknown tool ${name}`);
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
  json({ error: message }, { status: 401, headers: { 'WWW-Authenticate': `Bearer resource_metadata="${originOf(req)}/.well-known/oauth-protected-resource", scope="training nutrition goals"` } });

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
