import { describe, expect, it, vi } from 'vitest';
import { hashToken } from '../server/access';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { nextMilestone, parseGoals, parseScale, parseWeight, weeklyMeans, weightHint } from '../shared/goals';
import { bearer, fakeVerify, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const week = (days: string[], kg: number) => days.map((id) => ({ id, kg }));
const W1 = ['2027-01-04', '2027-01-05', '2027-01-06'];
const W2 = ['2027-01-11', '2027-01-12', '2027-01-13'];
const W3 = ['2027-01-18', '2027-01-19', '2027-01-20'];

describe('goals', () => {
  it('uses weekly means and warns about fast loss or the lower limit', () => {
    expect(weeklyMeans([{ id: '2027-01-04', kg: 80 }, { id: '2027-01-10', kg: 81 }, { id: '2027-01-11', kg: 79 }])).toEqual([{ weekOf: '2027-01-04', kg: 80.5, n: 2 }, { weekOf: '2027-01-11', kg: 79, n: 1 }]);
    // the first week's drop is mostly water
    expect(weightHint(weeklyMeans([...week(W1, 80), ...week(W2, 78.5)]))).toBeNull();
    expect(weightHint(weeklyMeans([...week(W1, 80), ...week(W2, 79.5), ...week(W3, 78.5)]))).toBe('too-fast');
    expect(weightHint(weeklyMeans([...week(W1, 80), ...week(W2, 79.5), ...week(W3, 79)]))).toBeNull();
    expect(weightHint(weeklyMeans(week(W1, 70)), 71)).toBe('below-floor');
  });
  it('picks the next milestone and validates input', () => {
    const list = [{ by: '2027-03-01', kg: 78 }, { by: '2027-05-01', kg: 76 }];
    expect(nextMilestone(list, '2027-03-02')?.kg).toBe(76);
    expect(nextMilestone(list, '2027-06-01')?.kg).toBe(76);
    expect(parseGoals({ races: [{ date: '2027-04-04', targetS: 7200, dreamS: 7300 }], weight: [] }, 'now')).toContain('dreamS');
    expect(parseGoals({ races: [], weight: list, floorKg: 77 }, 'now')).toContain('lower limit');
    expect(parseWeight({ date: '2027-02-01', kg: 80 }, '2027-01-01')).toContain('date');
  });
  it('reads weight and date the way an iPhone writes them', () => {
    const p = (kg: unknown, date?: unknown) => parseScale(kg, date, '2027-01-02');
    expect(p(88.4)).toEqual({ kg: 88.4, date: '2027-01-02' });
    for (const d of ['2026-12-31T07:12:00+01:00', '31.12.2026, 07:12', '31.12.26, 07:12', '31. Dez. 2026 um 07:12', '31. Dezember 2026', '31 Dec 2026 at 07:12']) expect(p('88,4 kg', d)).toEqual({ kg: 88.4, date: '2026-12-31' });
    expect(p('5. März', '5. März 2027')).toBe('kg must be a number');
    expect(p('88', '5. März 2027')).toEqual({ kg: 88, date: '2027-03-05' });
    expect(p('88', 'gestern')).toBe('date is not readable');
    expect(p('')).toBe('kg must be a number');
  });
  it('saves goals and one weight per day; older keys stay out', async () => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    const store = memoryRepo();
    setRepo(store);
    const H = bearer('owner', 'owner@example.com');
    const g = await import('../routes/goals');
    const call = (method: 'PUT' | 'POST', json: unknown) => g[method](req('/api/goals', { method, headers: H, json }));
    expect((await call('PUT', { races: [{ date: '2027-04-04', targetS: 7199 }], weight: [{ by: '2027-05-01', kg: 76 }], floorKg: 75 })).status).toBe(200);
    await call('POST', { date: '2026-01-05', kg: 80 });
    await call('POST', { date: '2026-01-05', kg: 79.56 });
    expect(await (await g.GET(req('/api/goals', { headers: H }))).json()).toMatchObject({ goals: { races: [{ targetS: 7199 }], floorKg: 75 }, weights: [{ id: '2026-01-05', kg: 79.6 }] });
    await g.DELETE(req('/api/goals?date=2026-01-05', { method: 'DELETE', headers: H }));
    expect(((await (await g.GET(req('/api/goals', { headers: H }))).json()) as { weights: unknown[] }).weights).toEqual([]);
    // the scale key: sends weight, opens nothing else, and a new one replaces it
    const tk = await import('../routes/tokens');
    const { POST: scale } = await import('../routes/scale');
    const newKey = async () => ((await (await tk.POST(req('/api/tokens', { method: 'POST', headers: H, json: { label: 'Waage', scope: 'weight' } }))).json()) as { token: string }).token;
    const send = (json: unknown) => scale(req('/api/scale', { method: 'POST', json }));
    const old = await newKey();
    const key = await newKey();
    expect((await send({ key: old, kg: 88 })).status).toBe(401);
    expect((await send({ kg: 88 })).status).toBe(401);
    expect(await (await send({ key, kg: '88,44 kg', date: '2026-01-06T07:10:00+01:00' })).json()).toEqual({ saved: true, date: '2026-01-06', kg: 88.4 });
    expect(await (await send({ key, kg: '89.9', date: '06.01.2026, 21:00' })).json()).toEqual({ saved: false, date: '2026-01-06', kg: 88.4 });
    const K = { authorization: `Bearer ${key}` };
    expect((await g.GET(req('/api/goals', { headers: K }))).status).toBe(403);
    expect((await (await import('../routes/training')).GET(req('/api/training', { headers: K }))).status).toBe(403);
    expect((await (await import('../routes/mcp')).POST(req('/api/mcp', { method: 'POST', headers: K, json: { jsonrpc: '2.0', id: 1, method: 'tools/list' } }))).status).toBeGreaterThanOrEqual(400);
    await store.putApiToken({ hash: hashToken('rtgt_coach'), uid: 'owner', email: 'owner@example.com', label: 'x', prefix: 'rtgt_', scope: 'training nutrition goals', createdAt: 'now' });
    expect((await send({ key: 'rtgt_coach', kg: 88 })).status).toBe(403);
    await store.putApiToken({ hash: hashToken('rtgt_old'), uid: 'owner', email: 'owner@example.com', label: 'x', prefix: 'rtgt_', scope: 'training nutrition', createdAt: 'now' });
    expect((await g.GET(req('/api/goals', { headers: { authorization: 'Bearer rtgt_old' } }))).status).toBe(403);
  });
});
