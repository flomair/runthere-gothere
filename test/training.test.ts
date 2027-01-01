import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { type TrainingPlan, addDays, blocksKm, blocksMinutes, buildSeason, buildWeek, mondayOf, paceRange, planWeek, validatePlan } from '../shared/training';
import { bearer, fakeVerify, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const OWNER = bearer('owner', 'owner@example.com');

const berlin: TrainingPlan = {
  races: [
    { name: 'Berliner Halbmarathon', date: '2027-04-04', distance: 'half' },
    { name: 'Berlin-Marathon', date: '2027-09-26', distance: 'marathon' },
  ],
  blackouts: [{ from: '2027-07-26', to: '2027-08-15', label: 'Sommerurlaub' }],
  startDate: '2026-12-07',
  startKm: 15,
  startLongKm: 8,
  createdAt: '2026-12-05T00:00:00Z',
  updatedAt: '2026-12-05T00:00:00Z',
};

describe('dates', () => {
  it('finds the Monday of any day', () => {
    expect(mondayOf('2026-12-05')).toBe('2026-11-30');
    expect(mondayOf('2026-12-07')).toBe('2026-12-07');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(addDays('2027-03-28', 7)).toBe('2027-04-04');
  });
});

describe('season skeleton', () => {
  const season = buildSeason(berlin);
  const at = (d: string) => season.find((w) => w.weekOf === mondayOf(d))!;

  it('runs from the start through recovery after the last race', () => {
    expect(season[0].weekOf).toBe('2026-12-07');
    expect(season.at(-1)!.phase).toBe('recovery');
    expect(at('2027-04-04').phase).toBe('race');
    expect(at('2027-09-26').phase).toBe('race');
  });

  it('starts gently and never grows a build week by much more than 10 % or 2 km', () => {
    expect(season.slice(0, 4).every((w) => w.phase === 'return')).toBe(true);
    expect(season[0].km).toBeLessThanOrEqual(20);
    for (let i = 1; i < season.length; i++) {
      const [a, b] = [season[i - 1], season[i]];
      if (b.phase === 'return' || b.phase === 'base' || b.phase === 'specific') {
        if (a.phase === b.phase && !a.deload && !b.deload) expect(b.km).toBeLessThanOrEqual(Math.max(a.km * 1.12, a.km + 2.5));
      }
    }
  });

  it('peaks below the distance limits and tapers into each race', () => {
    const beforeHalf = season.filter((w) => w.weekOf < '2027-03-22');
    expect(Math.max(...beforeHalf.map((w) => w.km))).toBe(44);
    expect(Math.max(...beforeHalf.map((w) => w.longKm))).toBeLessThanOrEqual(21);
    expect(at('2027-03-28').phase).toBe('taper');
    expect(Math.max(...season.map((w) => w.longKm).filter((k) => k < 40))).toBeLessThanOrEqual(34);
    expect(at('2027-09-12').phase).toBe('taper');
    expect(at('2027-09-19').phase).toBe('taper');
    expect(at('2027-09-12').km).toBeGreaterThan(at('2027-09-19').km);
  });

  it('turns holiday weeks into short maintenance and restarts the build below the old level', () => {
    const before = at('2027-07-19');
    const holidays = season.filter((w) => w.phase === 'holiday');
    expect(holidays.map((w) => w.weekOf)).toEqual(['2027-07-26', '2027-08-02', '2027-08-09']);
    expect(holidays.every((w) => w.km <= 20 && w.longKm === 0)).toBe(true);
    const after = at('2027-08-16');
    expect(after.longKm).toBeLessThan(before.longKm);
    expect(after.km).toBeLessThan(before.km);
  });

  it('recovers after the half marathon before building again', () => {
    expect(at('2027-04-05').phase).toBe('recovery');
    expect(at('2027-04-12').phase).toBe('recovery');
    expect(at('2027-04-19').phase).toBe('base');
    expect(at('2027-04-05').km).toBeLessThan(20);
  });
});

describe('checkpoint, long-run rule and running holidays', () => {
  const flo: TrainingPlan = {
    ...berlin,
    startDate: '2026-11-30',
    startKm: 12,
    blackouts: [{ from: '2027-07-26', to: '2027-08-15', running: true }],
    checkpoint: { from: '2027-02-01', km: 28, longKm: 9.9, mondayStart: true, shortReps: true },
  };
  const season = buildSeason(flo);
  const from = season.findIndex((w) => w.weekOf === '2027-02-01');

  it('continues from what the runner can do, long runs grow by 10 %, or by 1.5 km between 10 and 16 km', () => {
    let recent = [9.9];
    for (const w of season.slice(from)) {
      if (w.phase !== 'race' && w.phase !== 'recovery') expect(w.longKm, w.weekOf).toBeLessThanOrEqual(Math.max(Math.max(...recent) * 1.1, Math.max(...recent) >= 10 ? Math.min(Math.max(...recent) + 1.5, 16) : 0) + 0.26);
      recent = [...recent, w.longKm].slice(-3);
    }
    expect(Math.max(...season.filter((w) => w.phase !== 'race').map((w) => w.longKm))).toBeLessThanOrEqual(32);
  });

  it('runs on Mon, Wed, Fri and Sun with the hard session and legs on Wednesday', () => {
    const s = planWeek(season[from], from);
    expect(s.filter((x) => x.kind === 'run').map((x) => x.date)).toEqual(['2027-02-01', '2027-02-03', '2027-02-05', '2027-02-07']);
    expect(s.find((x) => x.type === 'tempo')).toMatchObject({ date: '2027-02-03', id: '2027-02-01-tue-run' });
    expect(s.filter((x) => x.kind === 'strength').map((x) => [x.date, x.title.en])).toEqual([['2027-02-02', 'Strength B: upper body & core'], ['2027-02-03', 'Strength A: legs'], ['2027-02-04', 'Strength C: arms, back & shoulders']]);
    expect(s.find((x) => x.kind === 'mobility')?.date).toBe('2027-02-06');
    // earlier weeks keep their days
    expect(planWeek(season[from - 1], from - 1).find((x) => x.id.endsWith('tue-run'))?.date).toBe('2027-01-26');
  });

  it('practises marathon pace from 16 weeks out and keeps three leg sets until the taper', () => {
    const weeks = season.map((w, i) => ({ w, x: planWeek(w, i) }));
    const mp = weeks.filter(({ x }) => x.some((r) => r.type === 'long' && r.blocks?.some((b) => b.work.intensity === 'mp'))).map(({ w }) => w.weeksToRace);
    expect(mp.slice(0, 2)).toEqual([16, 13]);
    for (const { w, x } of weeks.filter(({ w }) => w.phase === 'specific' && !w.deload)) expect(x.find((r) => r.title.en === 'Strength A: legs')?.exercises?.[0].sets, w.weekOf).toBe(3);
  });

  it('has no leg strength in the first week after a race', () => {
    for (const d of ['2027-04-05', '2027-09-27']) {
      const i = season.findIndex((w) => w.weekOf === d);
      expect(planWeek(season[i], i).some((x) => x.title.en === 'Strength A: legs'), d).toBe(false);
    }
  });

  it('keeps long runs in a running holiday', () => {
    const h = season.filter((w) => w.phase === 'holiday');
    expect(h).toHaveLength(3);
    for (const w of h) {
      expect(w.longKm).toBeGreaterThan(15);
      expect(planWeek(w, 0).filter((x) => x.kind === 'run')).toHaveLength(3);
    }
  });

  it('is kept when a form saves the plan without it, and checked', () => {
    const base = { races: flo.races, startKm: 12, startLongKm: 8 };
    const kept = validatePlan({ ...base, blackouts: [{ from: '2027-07-26', to: '2027-08-15' }] }, '2026-12-30', flo);
    expect(kept).toMatchObject({ checkpoint: flo.checkpoint, blackouts: [{ running: true }] });
    expect(validatePlan({ ...base, checkpoint: null }, '2026-12-30', flo)).not.toHaveProperty('checkpoint');
    expect(validatePlan({ ...base, checkpoint: { from: '2027-02-02', km: 28, longKm: 10 } }, '2026-12-30', flo)).toMatch(/Monday/);
  });
});

describe('week sessions', () => {
  const season = buildSeason(berlin);
  const idx = (d: string) => season.findIndex((w) => w.weekOf === mondayOf(d));

  it('plans four runs, two strength sessions and mobility in a normal week', () => {
    const i = idx('2027-01-18');
    const s = planWeek(season[i], i);
    expect(s.filter((x) => x.kind === 'run')).toHaveLength(4);
    expect(s.filter((x) => x.kind === 'strength').map((x) => x.date)).toEqual(['2027-01-19', '2027-01-22']);
    expect(s.find((x) => x.kind === 'mobility')?.date).toBe('2027-01-21');
    expect(s.find((x) => x.type === 'long')?.date).toBe('2027-01-24');
    // the runs add up to the week's target (rounding to half km)
    expect(Math.abs(s.reduce((n, x) => n + (x.km ?? 0), 0) - season[i].km)).toBeLessThanOrEqual(1.5);
  });

  it('has no quality run in the first weeks and no leg strength in race week', () => {
    const first = planWeek(season[0], 0);
    expect(first.filter((x) => x.kind === 'run').every((x) => x.type === 'easy' || x.type === 'long')).toBe(true);
    const i = idx('2027-04-04');
    const race = planWeek(season[i], i);
    expect(race.find((x) => x.kind === 'race')?.date).toBe('2027-04-04');
    expect(race.some((x) => x.kind === 'strength' && x.title.en.includes('legs'))).toBe(false);
  });

  it('keeps holiday weeks to three short runs and upper-body strength', () => {
    const i = idx('2027-08-02');
    const s = planWeek(season[i], i);
    expect(s.filter((x) => x.kind === 'run')).toHaveLength(3);
    expect(s.filter((x) => x.kind === 'strength').every((x) => x.title.en.includes('upper'))).toBe(true);
  });

  it('matches Strava runs, applies moves and ticks, and lists extra runs', () => {
    const w = '2027-01-18';
    const acts = [
      { id: 1, name: 'Morning Run', sportType: 'Run', distanceM: 4600, movingTimeS: 1750, startDateLocal: '2027-01-20T07:30:00Z' },
      { id: 2, name: 'Bike', sportType: 'Ride', distanceM: 20000, movingTimeS: 3600, startDateLocal: '2027-01-21T07:30:00Z' },
      { id: 3, name: 'Saturday jog', sportType: 'Run', distanceM: 5000, movingTimeS: 1900, startDateLocal: '2027-01-23T09:00:00Z' },
    ];
    const week = buildWeek(berlin, w, [
      { id: `${w}-tue-run`, weekOf: w, status: 'skipped', updatedAt: '' },
      { id: `${w}-fri-run`, weekOf: w, date: '2027-01-23', updatedAt: '' },
      { id: `${w}-tue-strength`, weekOf: w, done: ['goblet-squat', 'split-squat'], weights: { 'goblet-squat': 12 }, updatedAt: '' },
    ], acts);
    const by = (id: string) => week.sessions.find((s) => s.id === `${w}-${id}`)!;
    expect(by('tue-run').status).toBe('skipped');
    expect(by('wed-run').status).toBe('done');
    expect(by('wed-run').actual?.km).toBe(4.6);
    expect(by('fri-run').date).toBe('2027-01-23');
    expect(by('fri-run').movedFrom).toBe('2027-01-22');
    expect(by('fri-run').actual?.activityIds).toEqual([3]);
    expect(by('tue-strength').status).toBe('planned');
    expect(by('tue-strength').weights['goblet-squat']).toBe(12);
    expect(week.extras).toEqual([]);
    expect(week.actualKm).toBe(9.6);
  });
});

describe('workout structure and paces', () => {
  const season = buildSeason(berlin);

  it('gives every run a structure that adds up to its distance', () => {
    for (let i = 0; i < season.length; i++) {
      for (const x of planWeek(season[i], i)) {
        if (x.kind !== 'run' && x.kind !== 'race') continue;
        expect(x.blocks?.length).toBeGreaterThan(0);
        expect(Math.abs(blocksKm(x.blocks!) - x.km!)).toBeLessThanOrEqual(0.3);
      }
    }
  });

  it('frames quality runs with warm-up and cool-down', () => {
    const i = season.findIndex((w) => w.phase === 'specific');
    const q = planWeek(season[i], i).find((x) => x.type === 'tempo' || x.type === 'intervals')!;
    expect(q.blocks!.map((b) => b.kind)).toEqual(['warmup', 'main', 'cooldown']);
    expect(q.blocks![1].rest?.intensity).toBe('jog');
  });

  it('derives paces from the 10k time, slow end first', () => {
    const t10 = 57 * 60 + 17;
    const easy = paceRange('easy', t10)!;
    const thr = paceRange('threshold', t10)!;
    expect(easy[0]).toBeGreaterThan(easy[1]);
    expect(easy[1]).toBeGreaterThan(thr[0]);
    expect(paceRange('10k', t10)![1]).toBeLessThanOrEqual(344);
    expect(paceRange('stride', t10)).toBeNull();
    expect(paceRange('easy')).toBeNull();
    const [lo, hi] = blocksMinutes([{ kind: 'main', reps: 1, work: { intensity: 'hmp', km: 21.1 } }], t10);
    expect(lo).toBeGreaterThanOrEqual(120);
    expect(hi).toBeLessThanOrEqual(135);
  });
});

describe('validating a plan', () => {
  const today = '2026-12-05';
  it('accepts a clean plan and starts it this week', () => {
    const p = validatePlan({ races: berlin.races, blackouts: berlin.blackouts, startKm: 14.6, startLongKm: 8 }, today, null);
    expect(typeof p).toBe('object');
    if (typeof p === 'object') {
      expect(p.startDate).toBe('2026-11-30');
      expect(p.startKm).toBe(15);
    }
  });
  it('rejects past races, races too close together and silly numbers', () => {
    expect(validatePlan({ races: [{ name: 'x', date: '2026-11-01', distance: 'half' }], startKm: 10, startLongKm: 5 }, today, null)).toMatch(/two years/);
    expect(validatePlan({ races: [{ name: 'a', date: '2027-04-04', distance: 'half' }, { name: 'b', date: '2027-04-11', distance: '10k' }], startKm: 10, startLongKm: 5 }, today, null)).toMatch(/three weeks/);
    expect(validatePlan({ races: berlin.races, startKm: 500, startLongKm: 5 }, today, null)).toMatch(/Weekly km/);
    expect(validatePlan({ races: [], startKm: 10, startLongKm: 5 }, today, null)).toMatch(/races/);
    expect(validatePlan({ races: berlin.races, startKm: 10, startLongKm: 5, ref10kS: 600 }, today, null)).toMatch(/10k time/);
    const p = validatePlan({ races: berlin.races, startKm: 10, startLongKm: 5, ref10kS: 3437 }, today, null);
    expect(typeof p === 'object' && p.ref10kS).toBe(3437);
  });
});

describe('training routes', () => {
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });

  it('suggests a start from Strava and journey events, saves the plan and edits sessions', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
    try {
      await store.putActivities('owner', [
        { id: 11, name: 'r', sportType: 'Run', distanceM: 7600, movingTimeS: 2880, elevationGainM: 0, startDate: '2026-11-19T07:12:00Z', startDateLocal: '2026-11-19T08:12:00Z' },
        { id: 12, name: 'r', sportType: 'Run', distanceM: 8500, movingTimeS: 3500, elevationGainM: 0, startDate: '2026-11-18T07:12:00Z', startDateLocal: '2026-11-18T08:12:00Z' },
      ]);
      await store.putJourney('owner', {
        id: 'j1', name: 'To Berlin', createdAt: '2026-11-01T00:00:00Z', startDate: '2026-11-01', sportTypes: ['Run'], useStrava: true, manualEntries: [], excludedActivityIds: [],
        waypoints: [{ name: 'A', lat: 52.5, lon: 13.4 }, { name: 'B', lat: 52.6, lon: 13.5 }], mode: 'foot',
        route: { points: [[52.5, 13.4], [52.6, 13.5]], totalM: 15_000, provider: 'test' },
        event: { name: 'Berlin-Marathon', date: '2027-09-26' },
      });
      const training = await import('../routes/training');
      const session = await import('../routes/training/session');

      const empty = (await (await training.GET(req('/api/training?today=2026-12-05', { headers: OWNER }))).json()) as { plan: null; suggestion: { startKm: number; startLongKm: number; races: { distance: string }[] } };
      expect(empty.plan).toBeNull();
      expect(empty.suggestion.startKm).toBe(4);
      expect(empty.suggestion.startLongKm).toBe(9);
      expect(empty.suggestion.races).toEqual([{ name: 'Berlin-Marathon', date: '2027-09-26', distance: 'marathon' }]);

      expect((await training.PUT(req('/api/training', { method: 'PUT', headers: OWNER, json: { races: [{ name: '', date: '2027-04-04', distance: 'half' }], startKm: 10, startLongKm: 8 } }))).status).toBe(400);
      const put = await training.PUT(req('/api/training', { method: 'PUT', headers: OWNER, json: { races: berlin.races, blackouts: berlin.blackouts, startKm: 15, startLongKm: 8, today: '2026-12-05' } }));
      expect(put.status).toBe(200);
      const saved = (await put.json()) as { plan: TrainingPlan; week: { weekOf: string; sessions: { id: string }[] } };
      expect(saved.plan.startDate).toBe('2026-11-30');
      expect(saved.week.weekOf).toBe('2026-11-30');

      const r = await training.GET(req('/api/training?today=2026-12-05&week=2026-12-09', { headers: OWNER }));
      const got = (await r.json()) as { week: { weekOf: string; sessions: { id: string; kind: string }[] } };
      expect(got.week.weekOf).toBe('2026-12-07');
      const strength = got.week.sessions.find((s) => s.kind === 'strength')!;
      const run = got.week.sessions.find((s) => s.kind === 'run')!;

      const patch = (json: unknown) => session.PATCH(req('/api/training/session', { method: 'PATCH', headers: OWNER, json }));
      expect((await patch({ id: run.id, date: '2026-12-20' })).status).toBe(400);
      expect((await patch({ id: strength.id, done: ['nope'] })).status).toBe(400);
      expect((await patch({ id: '2026-12-07-sat-run', status: 'done' })).status).toBe(404);
      const moved = (await (await patch({ id: run.id, date: '2026-12-10' })).json()) as { week: { sessions: { id: string; date: string; movedFrom?: string }[] } };
      expect(moved.week.sessions.find((s) => s.id === run.id)).toMatchObject({ date: '2026-12-10' });
      const ticked = (await (await patch({ id: strength.id, done: ['goblet-squat'], weights: { 'goblet-squat': 10 } })).json()) as { week: { sessions: { id: string; doneExercises: string[]; weights: Record<string, number> }[] } };
      expect(ticked.week.sessions.find((s) => s.id === strength.id)).toMatchObject({ doneExercises: ['goblet-squat'], weights: { 'goblet-squat': 10 } });
      const back = (await (await patch({ id: run.id, date: null, status: 'skipped' })).json()) as { week: { sessions: { id: string; status: string; movedFrom?: string }[] } };
      expect(back.week.sessions.find((s) => s.id === run.id)).toMatchObject({ status: 'skipped' });
      expect(back.week.sessions.find((s) => s.id === run.id)?.movedFrom).toBeUndefined();

      // other users can't see or change it
      const other = bearer('other', 'other@example.com');
      await store.allow({ email: 'other@example.com', addedBy: 'owner@example.com', addedAt: '2026-12-01T00:00:00Z' });
      const theirs = (await (await training.GET(req('/api/training', { headers: other }))).json()) as { plan: null };
      expect(theirs.plan).toBeNull();
      expect((await session.PATCH(req('/api/training/session', { method: 'PATCH', headers: other, json: { id: run.id, status: 'done' } }))).status).toBe(404);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('coach API with a personal key', () => {
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });

  it('creates a training-only key and lets a coach plan, adjust and comment', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
    try {
      const tokens = await import('../routes/tokens');
      const training = await import('../routes/training');
      const session = await import('../routes/training/session');
      const weeks = await import('../routes/training/weeks');
      const note = await import('../routes/training/note');
      const journeys = await import('../routes/journeys');

      const created = (await (await tokens.POST(req('/api/tokens', { method: 'POST', headers: OWNER, json: { label: 'Claude' } }))).json()) as { token: string; key: { id: string } };
      expect(created.token).toMatch(/^rtgt_/);
      const KEY = { authorization: `Bearer ${created.token}` };
      // stored only as a hash
      expect((await store.listApiTokens('owner'))[0].hash).not.toContain(created.token.slice(5));

      // a key cannot manage keys or reach other routes
      expect((await tokens.GET(req('/api/tokens', { headers: KEY }))).status).toBe(403);
      expect((await journeys.GET(req('/api/journeys', { headers: KEY }))).status).toBe(403);

      expect((await training.PUT(req('/api/training', { method: 'PUT', headers: KEY, json: { races: berlin.races, blackouts: berlin.blackouts, startKm: 15, startLongKm: 8, ref10kS: 3500, today: '2026-12-05' } }))).status).toBe(200);

      const ws = (await (await weeks.GET(req('/api/training/weeks?from=2026-12-07&to=2026-12-20', { headers: KEY }))).json()) as { weeks: { weekOf: string; sessions: { id: string; kind: string; type: string }[] }[] };
      expect(ws.weeks.map((w) => w.weekOf)).toEqual(['2026-12-07', '2026-12-14']);
      const tue = ws.weeks[0].sessions.find((s) => s.kind === 'run')!;

      const patch = (json: unknown) => session.PATCH(req('/api/training/session', { method: 'PATCH', headers: KEY, json }));
      expect((await patch({ id: tue.id, replace: { title: 'Fahrtspiel', blocks: [{ work: { intensity: 'warp', km: 1 } }] } })).status).toBe(400);
      const replaced = (await (
        await patch({
          id: tue.id,
          replace: {
            type: 'tempo',
            title: 'Fahrtspiel im Park',
            details: ['Nach Gefühl, kurze Tempowechsel.'],
            blocks: [
              { kind: 'warmup', work: { intensity: 'easy', km: 1.5 } },
              { kind: 'main', reps: 6, work: { intensity: '10k', seconds: 60 }, rest: { intensity: 'jog', seconds: 60 } },
              { kind: 'cooldown', work: { intensity: 'easy', km: 1 } },
            ],
          },
          feedback: 'Sauber gelaufen, Puls blieb im Rahmen.',
        })
      ).json()) as { week: { sessions: { id: string; title: { en: string }; km: number; custom?: boolean; feedback?: string; type: string }[] } };
      const s1 = replaced.week.sessions.find((s) => s.id === tue.id)!;
      expect(s1).toMatchObject({ title: { en: 'Fahrtspiel im Park' }, custom: true, type: 'tempo', feedback: 'Sauber gelaufen, Puls blieb im Rahmen.' });
      expect(s1.km).toBeGreaterThan(3);

      const add = (await (await session.POST(req('/api/training/session', { method: 'POST', headers: KEY, json: { date: '2026-12-12', kind: 'mobility', type: 'mobility', title: 'Yoga 20 min', minutes: 20 } }))).json()) as { id: string; week: { sessions: { id: string; date: string }[] } };
      expect(add.week.sessions.find((s) => s.id === add.id)?.date).toBe('2026-12-12');
      const removed = (await (await patch({ id: add.id, removed: true })).json()) as { week: { sessions: { id: string }[] } };
      expect(removed.week.sessions.some((s) => s.id === add.id)).toBe(false);

      const noted = (await (await note.PUT(req('/api/training/note', { method: 'PUT', headers: KEY, json: { weekOf: '2026-12-09', note: 'Ruhige Woche, Fokus Kraft.' } }))).json()) as { week: { weekOf: string; note: string } };
      expect(noted.week).toMatchObject({ weekOf: '2026-12-07', note: 'Ruhige Woche, Fokus Kraft.' });

      // back to the generated session
      const reset = (await (await patch({ id: tue.id, replace: null, feedback: null })).json()) as { week: { sessions: { id: string; custom?: boolean; feedback?: string }[] } };
      expect(reset.week.sessions.find((s) => s.id === tue.id)).not.toHaveProperty('custom');

      // revoked keys stop working
      expect((await tokens.DELETE(req(`/api/tokens?id=${created.key.id}`, { method: 'DELETE', headers: OWNER }))).status).toBe(200);
      expect((await training.GET(req('/api/training', { headers: KEY }))).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('next sessions and Strava routes', () => {
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });

  it('lists the next open sessions and links a Strava route to a run', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
    const sync = await import('../server/sync');
    const strava = await import('../server/strava');
    const tokens = vi.spyOn(sync, 'tokensFor').mockResolvedValue({ accessToken: 'a', refreshToken: 'r', expiresAt: 9e9 });
    const route = vi.spyOn(strava, 'getRoute').mockResolvedValue({ id: '3141592653589793', name: 'Landwehrkanal-Runde', km: 8.1, elevationM: 12, type: 2, private: true, starred: false, polyline: '_p~iF~ps|U_ulLnnqC' });
    try {
      const training = await import('../routes/training');
      const session = await import('../routes/training/session');
      await training.PUT(req('/api/training', { method: 'PUT', headers: OWNER, json: { races: berlin.races, startKm: 12, startLongKm: 8, today: '2026-12-05' } }));
      const r = (await (await training.GET(req('/api/training?today=2026-12-05', { headers: OWNER }))).json()) as { upcoming: { id: string; date: string; kind: string }[] };
      expect(r.upcoming.length).toBeGreaterThan(0);
      expect(r.upcoming[0].date).toBe('2026-12-06');
      expect(r.upcoming.every((s) => s.kind !== 'mobility' && s.date >= '2026-12-05')).toBe(true);

      const patch = (json: unknown) => session.PATCH(req('/api/training/session', { method: 'PATCH', headers: OWNER, json }));
      expect((await patch({ id: '2026-12-07-tue-strength', route: { id: '3141592653589793' } })).status).toBe(400);
      expect((await patch({ id: '2026-12-07-sun-run', route: { id: 'abc' } })).status).toBe(400);
      const linked = (await (await patch({ id: '2026-12-07-sun-run', route: { id: '3141592653589793' } })).json()) as { week: { sessions: { id: string; route?: { name: string; km: number } }[] } };
      expect(linked.week.sessions.find((s) => s.id === '2026-12-07-sun-run')?.route).toMatchObject({ name: 'Landwehrkanal-Runde', km: 8.1 });
      const unlinked = (await (await patch({ id: '2026-12-07-sun-run', route: null })).json()) as { week: { sessions: { id: string; route?: unknown }[] } };
      expect(unlinked.week.sessions.find((s) => s.id === '2026-12-07-sun-run')?.route).toBeUndefined();
    } finally {
      tokens.mockRestore();
      route.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe('exercise guides', () => {
  it('has steps, mistakes and a video search for every built-in exercise, in English and German', async () => {
    const { GUIDES } = await import('../shared/exercise-guides');
    const season = buildSeason(berlin);
    const ids = new Set<string>();
    season.forEach((w, i) => planWeek(w, i).forEach((s) => s.exercises?.forEach((e) => ids.add(e.id))));
    expect(ids.size).toBeGreaterThanOrEqual(17);
    for (const id of ids) {
      for (const lang of ['en', 'de'] as const) {
        const g = GUIDES[id]?.[lang];
        expect(g, `${id} ${lang}`).toBeDefined();
        expect(g!.steps.length).toBeGreaterThanOrEqual(3);
        expect(g!.mistakes.length).toBeGreaterThanOrEqual(1);
        expect(g!.video.length).toBeGreaterThan(5);
      }
      expect(GUIDES[id].en.steps.length).toBe(GUIDES[id].de.steps.length);
    }
  });
});
