import { describe, expect, it, vi } from 'vitest';
import { hashToken } from '../server/access';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { nextMilestone, parseGoals, parseWeight, weeklyMeans, weightHint } from '../shared/goals';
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
    await store.putApiToken({ hash: hashToken('rtgt_old'), uid: 'owner', email: 'owner@example.com', label: 'x', prefix: 'rtgt_', scope: 'training nutrition', createdAt: 'now' });
    expect((await g.GET(req('/api/goals', { headers: { authorization: 'Bearer rtgt_old' } }))).status).toBe(403);
  });
});
