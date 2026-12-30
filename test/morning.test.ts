import { beforeEach, describe, expect, it, vi } from 'vitest';
import { berlinToday, morningMessage } from '../server/morning';
import { setPushSender } from '../server/push';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { buildSeason, mondayOf, planWeek } from '../shared/training';
import { bearer, fakeVerify, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const plan = { races: [{ name: 'Halbmarathon', date: '2027-04-04', distance: 'half' as const }], blackouts: [], startDate: '2026-11-30', startKm: 12, startLongKm: 8, createdAt: 'x', updatedAt: 'x' };
let store: ReturnType<typeof memoryRepo>;
let sent: Record<string, string>[];

beforeEach(async () => {
  process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
  process.env.ADMIN_EMAILS = 'me@example.com';
  process.env.CRON_SECRET = 'cron';
  store = memoryRepo();
  setRepo(store);
  sent = [];
  setPushSender(async (tokens, data) => (sent.push(data), tokens.map((token) => ({ token, ok: true }))));
  await store.putTrainingPlan('me', plan);
});

describe('morning notification', () => {
  it('uses the German calendar day', () => {
    expect(berlinToday(new Date('2027-01-05T23:30:00Z'))).toBe('2027-01-06');
    expect(berlinToday(new Date('2027-07-05T21:30:00Z'))).toBe('2027-07-05');
  });
  it('names the session in German and the dinner; a day without anything stays quiet', async () => {
    const season = buildSeason(plan);
    const i = season.findIndex((w) => w.weekOf === mondayOf('2027-01-05'));
    const run = planWeek(season[i], i).find((s) => s.kind === 'run')!;
    await store.putNutrition('me', 'meals', { id: 'm1', date: run.date, slot: 'dinner', recipeId: 'start-chili' });
    const m = await morningMessage('me', run.date, true);
    expect(m?.title).toMatch(/^Heute: .*lauf/i);
    expect(m?.title).not.toContain('{');
    expect(m?.body).toContain('Abendessen: Chili sin Carne');
    expect(m?.url).toBe('/#/today');
    expect(await morningMessage('nobody', run.date, true)).toBeNull();
  });
  it('goes only to people with notifications on who did not switch it off', async () => {
    const cron = await import('../routes/cron/morning');
    const go = () => cron.GET(req('/api/cron/morning', { headers: { authorization: 'Bearer cron' } }));
    expect((await cron.GET(req('/api/cron/morning'))).status).toBe(401);
    await store.putNutrition('me', 'meals', { id: 'm2', date: berlinToday(), slot: 'dinner', recipeId: 'start-chili' });
    await go();
    expect(sent).toHaveLength(0);
    await store.addPushToken('me', 'a'.repeat(40));
    await go();
    expect(sent).toHaveLength(1);
    const push = await import('../routes/push');
    expect((await push.PATCH(req('/api/push', { method: 'PATCH', headers: bearer('me', 'me@example.com'), json: { morning: false } }))).status).toBe(200);
    await go();
    expect(sent).toHaveLength(1);
  });
});
