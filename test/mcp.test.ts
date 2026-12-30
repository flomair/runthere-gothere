import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { bearer, fakeVerify, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const OWNER = bearer('owner', 'owner@example.com');
const ORIGIN = 'https://app.example';
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';

describe('MCP connector with OAuth', () => {
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });

  it('runs discovery, registration, consent, token exchange and tool calls', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
    try {
      const wk = await import('../routes/well-known');
      const register = await import('../routes/oauth/register');
      const authorize = await import('../routes/oauth/authorize');
      const approve = await import('../routes/oauth/approve');
      const token = await import('../routes/oauth/token');
      const mcp = await import('../routes/mcp');

      // unauthenticated MCP call points to the metadata
      const anon = await mcp.POST(req(`/api/mcp`, { method: 'POST', json: { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} } }));
      expect(anon.status).toBe(401);
      expect(anon.headers.get('www-authenticate')).toContain('/.well-known/oauth-protected-resource');

      const prm = (await (await wk.GET(req(`/api/well-known/oauth-protected-resource`))).json()) as { authorization_servers: string[]; resource: string };
      expect(prm.resource).toBe(`${ORIGIN}/api/mcp`);
      const asm = (await (await wk.GET(req(`/api/well-known/oauth-authorization-server`))).json()) as { token_endpoint: string; code_challenge_methods_supported: string[] };
      expect(asm.token_endpoint).toBe(`${ORIGIN}/api/oauth/token`);
      expect(asm.code_challenge_methods_supported).toEqual(['S256']);

      // only Claude redirects
      expect((await register.POST(req(`/api/oauth/register`, { method: 'POST', json: { redirect_uris: ['https://evil.example/cb'] } }))).status).toBe(400);
      const client = (await (await register.POST(req(`/api/oauth/register`, { method: 'POST', json: { redirect_uris: [REDIRECT], client_name: 'Claude' } }))).json()) as { client_id: string };

      const verifier = randomBytes(32).toString('base64url');
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', state: 'xyz' });
      expect((await authorize.GET(req(`/api/oauth/authorize?${q.toString().replace(REDIRECT.replace(/\//g, '%2F').replace(':', '%3A'), 'https%3A%2F%2Fevil.example%2Fcb')}`))).status).toBe(400);
      const auth = await authorize.GET(req(`/api/oauth/authorize?${q}`));
      expect(auth.status).toBe(302);
      const consent = new URL(auth.headers.get('location')!.replace('#/connect', 'connect'));
      const sealedReq = consent.searchParams.get('req')!;

      const info = (await (await approve.GET(req(`/api/oauth/approve?req=${encodeURIComponent(sealedReq)}`, { headers: OWNER }))).json()) as { client: string; redirectHost: string };
      expect(info).toEqual({ client: 'Claude', redirectHost: 'claude.ai' });
      const ok = (await (await approve.POST(req(`/api/oauth/approve`, { method: 'POST', headers: OWNER, json: { req: sealedReq, allow: true } }))).json()) as { redirect: string };
      const back = new URL(ok.redirect);
      expect(back.origin + back.pathname).toBe(REDIRECT);
      expect(back.searchParams.get('state')).toBe('xyz');
      const code = back.searchParams.get('code')!;

      const form = (extra: Record<string, string>) => req(`/api/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: client.client_id, ...extra }).toString() });
      expect((await token.POST(form({ code_verifier: 'wrong-verifier-wrong-verifier-wrong-verifier' }))).status).toBe(400);
      const tok = (await (await token.POST(form({ code_verifier: verifier }))).json()) as { access_token: string; token_type: string };
      expect(tok.token_type).toBe('Bearer');
      expect(tok.access_token).toMatch(/^rtgt_/);
      expect((await store.listApiTokens('owner'))[0].label).toBe('Claude connector');

      const H = { authorization: `Bearer ${tok.access_token}` };
      const rpc = async (body: unknown) => mcp.POST(req(`/api/mcp`, { method: 'POST', headers: H, json: body }));
      const init = (await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })).json()) as { result: { protocolVersion: string; capabilities: { tools: object } } };
      expect(init.result.protocolVersion).toBe('2025-06-18');
      expect((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
      const list = (await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json()) as { result: { tools: { name: string }[] } };
      expect(list.result.tools.map((x) => x.name)).toEqual(['get_training', 'get_weeks', 'save_plan', 'update_session', 'add_session', 'set_week_note', 'sync_intervals', 'list_strava_routes', 'send_test_notification', 'get_nutrition', 'save_nutrition_settings', 'save_food', 'lookup_barcode', 'save_recipe', 'plan_meals', 'delete_nutrition_item', 'get_goals', 'save_goals', 'log_weight']);

      const call = async (name: string, args: unknown) => (await (await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name, arguments: args } })).json()) as { result: { content: { text: string }[]; isError?: boolean } };
      const saved = await call('save_plan', { races: [{ name: 'Berliner Halbmarathon', date: '2027-04-04', distance: 'half' }], startKm: 12, startLongKm: 8, ref10kS: 3570, today: '2026-12-05' });
      expect(saved.result.isError).toBeUndefined();
      const got = JSON.parse((await call('get_training', { today: '2026-12-05' })).result.content[0].text) as { plan: { ref10kS: number }; season: { phase: string }[]; upcoming: { id: string }[] };
      expect(got.plan.ref10kS).toBe(3570);
      expect(got.season[0].phase).toBe('return');
      const fb = JSON.parse((await call('update_session', { id: '2026-12-07-wed-run', feedback: 'Gut so.' })).result.content[0].text) as { week: { sessions: { id: string; feedback?: string }[] } };
      expect(fb.week.sessions.find((s) => s.id === '2026-12-07-wed-run')?.feedback).toBe('Gut so.');
      const added = JSON.parse((await call('add_session', { date: '2026-12-12', session: { kind: 'mobility', type: 'mobility', title: 'Yoga', minutes: 20 } })).result.content[0].text) as { id: string };
      expect(added.id).toMatch(/^2026-12-07-x-/);
      const bad = await call('update_session', { id: '2026-12-07-wed-run', status: 'maybe' });
      expect(bad.result.isError).toBe(true);
      const unknown = (await (await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'delete_everything', arguments: {} } })).json()) as { error: { code: number } };
      expect(unknown.error.code).toBe(-32602);

      // the connector key does not open other routes
      const journeys = await import('../routes/journeys');
      expect((await journeys.GET(req(`/api/journeys`, { headers: H }))).status).toBe(403);
    } finally {
      vi.useRealTimers();
    }
  });
});
