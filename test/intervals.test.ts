import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import type { TrainingSession } from '../shared/training';
import { bearer, fakeVerify, mockFetch, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const OWNER = bearer('owner', 'owner@example.com');

describe('Intervals.icu workouts', () => {
  it('turns a session into Intervals workout text with zones, repeats and paces', async () => {
    const { workoutText } = await import('../server/intervals');
    const s = {
      id: 'x',
      weekOf: '2027-01-11',
      date: '2027-01-12',
      kind: 'run',
      type: 'tempo',
      title: { en: 'Schwellenintervalle' },
      details: [{ en: '4 × 5 min an der Schwelle.' }],
      km: 7,
      blocks: [
        { kind: 'warmup', reps: 1, work: { intensity: 'easy', km: 2 } },
        { kind: 'main', reps: 4, work: { intensity: 'threshold', seconds: 300 }, rest: { intensity: 'jog', seconds: 90 } },
        { kind: 'cooldown', reps: 1, work: { intensity: 'easy', km: 1.5 } },
        { kind: 'strides', reps: 4, work: { intensity: 'stride', seconds: 20 }, rest: { intensity: 'walk', seconds: 60 } },
      ],
      status: 'planned',
      doneExercises: [],
      weights: {},
    } as TrainingSession;
    const text = workoutText(s, 3570);
    expect(text).toContain('4 × 5 min an der Schwelle.');
    expect(text).toMatch(/Schwelle: \d:\d\d–\d:\d\d \/km/);
    expect(text).toContain('Warmup\n- Einlaufen 2km Z2 HR');
    expect(text).toContain('Main Set\n\n4x\n- Schwelle 5m 6:05-5:55/km Pace\n- Traben 1m30s\n');
    expect(text).toContain('Cooldown\n- Auslaufen 1.5km Z2 HR');
    expect(text).toContain('4x\n- Steigerung 20s\n- Gehen 1m');
    // without a 10k time there is no pace to run by
    expect(workoutText(s)).toContain('- Schwelle 5m Z4 HR');
    // step names carry no digits, so Intervals cannot misread them as durations
    for (const line of text.split('\n').filter((l) => l.startsWith('- '))) expect(line.replace(/ [\dm.s]+(km|m|s)\b.*$/, '')).not.toMatch(/\d/);
  });
});

describe('Intervals.icu sync', () => {
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('connects, sends the next two weeks, updates changes and deletes what was removed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-07T08:00:00Z'));
    const posted: { external_id: string; start_date_local: string; description: string }[][] = [];
    const deleted: string[] = [];
    let remote: { id: number; external_id: string | null; start_date_local: string }[] = [
      { id: 1, external_id: 'rtgt-2026-12-07-x-gone', start_date_local: '2026-12-09T00:00:00' },
      { id: 2, external_id: null, start_date_local: '2026-12-09T00:00:00' },
    ];
    const fetchMock = mockFetch(async (url, init) => {
      expect((init?.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from('API_KEY:abcdefghij0123456789').toString('base64')}`);
      if (url.endsWith('/athlete/0')) return { id: 'i1', name: 'Florian' };
      if (url.includes('/events/bulk')) {
        const ev = JSON.parse(String(init?.body));
        posted.push(ev);
        remote = [...remote.filter((r) => !ev.some((e: { external_id: string }) => e.external_id === r.external_id)), ...ev.map((e: { external_id: string; start_date_local: string }, i: number) => ({ id: 100 + i, ...e }))];
        return ev;
      }
      if (init?.method === 'DELETE') {
        const id = Number(url.split('/').pop());
        deleted.push(String(id));
        remote = remote.filter((r) => r.id !== id);
        return new Response(null, { status: 200 });
      }
      if (url.includes('/events?')) return remote;
      throw new Error(`unexpected ${url}`);
    });
    const training = await import('../routes/training');
    const intervals = await import('../routes/intervals');
    const session = await import('../routes/training/session');
    await training.PUT(req('/api/training', { method: 'PUT', headers: OWNER, json: { races: [{ name: 'HM', date: '2027-04-04', distance: 'half' }], startKm: 12, startLongKm: 8, ref10kS: 3570, today: '2026-12-07' } }));
    expect(fetchMock).not.toHaveBeenCalled();

    expect((await intervals.PUT(req('/api/intervals', { method: 'PUT', headers: OWNER, json: { key: 'bad key!' } }))).status).toBe(400);
    const r = (await (await intervals.PUT(req('/api/intervals', { method: 'PUT', headers: OWNER, json: { key: 'abcdefghij0123456789', athleteId: '0' } }))).json()) as { name: string; sync: { sent: number; deleted: number } };
    expect(r.name).toBe('Florian');
    expect(r.sync.sent).toBe(8); // four runs in each of the next two weeks
    expect(r.sync.deleted).toBe(1); // only the stale event this app created
    expect(deleted).toEqual(['1']);
    expect(posted[0].every((e) => e.external_id.startsWith('rtgt-2026-12-'))).toBe(true);
    expect(posted[0][0].description).toContain('Z2 HR');
    // the key is stored encrypted, never in the user document
    expect(JSON.stringify(await store.getUser('owner'))).not.toContain('abcdefghij0123456789');
    expect(JSON.stringify(await store.getSecrets('owner'))).not.toContain('abcdefghij0123456789');

    // skipping a run removes it from Intervals; moving another updates its date
    await session.PATCH(req('/api/training/session', { method: 'PATCH', headers: OWNER, json: { id: '2026-12-07-wed-run', status: 'skipped' } }));
    expect(remote.some((e) => e.external_id === 'rtgt-2026-12-07-wed-run')).toBe(false);
    await session.PATCH(req('/api/training/session', { method: 'PATCH', headers: OWNER, json: { id: '2026-12-07-fri-run', date: '2026-12-12' } }));
    expect(remote.find((e) => e.external_id === 'rtgt-2026-12-07-fri-run')?.start_date_local).toBe('2026-12-12T00:00:00');
    // ticking exercises does not trigger a sync
    const calls = fetchMock.mock.calls.length;
    await session.PATCH(req('/api/training/session', { method: 'PATCH', headers: OWNER, json: { id: '2026-12-07-tue-strength', done: ['goblet-squat'] } }));
    expect(fetchMock.mock.calls.length).toBe(calls);

    const state = (await (await intervals.GET(req('/api/intervals', { headers: OWNER }))).json()) as { intervals: { lastCount: number; lastError: null } };
    expect(state.intervals.lastCount).toBe(7);
    expect(state.intervals.lastError).toBeNull();
  });
});
