import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TrainingResponse, TrainingSession, TrainingWeek } from '../../shared/training';
import { api } from './api';
import { addDays } from '../../shared/training';
import { todayIso } from './format';

export type * from '../../shared/training';
export { RACE_DISTANCES, addDays, blocksMinutes, mondayOf, paceRange, segmentSeconds } from '../../shared/training';

/** The plan, the season and one week (default: this week, in the runner's local time). */
export function useTraining(week?: string) {
  return useQuery({
    queryKey: ['training', week ?? 'current'],
    queryFn: () => api<TrainingResponse>(`/api/training?today=${todayIso()}${week ? `&week=${week}` : ''}`),
    staleTime: 60_000,
  });
}

/** All weeks that touch the 14 days from today. */
export function useTrainingAhead(today: string) {
  return useQuery({
    queryKey: ['training', 'ahead', today],
    queryFn: () => api<{ weeks: TrainingWeek[] }>(`/api/training/weeks?from=${today}&to=${addDays(today, 13)}`),
    staleTime: 60_000,
  });
}

export interface SessionPatch {
  status?: 'done' | 'skipped' | null;
  date?: string | null;
  done?: string[];
  weights?: Record<string, number>;
  route?: { id: string } | null;
}

/** Show a change at once, then replace it with the server's version of the week. */
function applyLocal(s: TrainingSession, p: SessionPatch): TrainingSession {
  const n = { ...s };
  if (p.status !== undefined) n.status = p.status ?? (s.actual ? 'done' : 'planned');
  if (p.date !== undefined) {
    const planned = s.movedFrom ?? s.date;
    n.date = p.date ?? planned;
    n.movedFrom = n.date !== planned ? planned : undefined;
  }
  if (p.done) n.doneExercises = p.done;
  if (p.weights) n.weights = p.weights;
  return n;
}

export function useSessionActions() {
  const qc = useQueryClient();
  const putWeek = (w: TrainingWeek) => {
    qc.setQueriesData<{ weeks?: TrainingWeek[] }>({ queryKey: ['training', 'ahead'] }, (old) => (old?.weeks ? { ...old, weeks: old.weeks.map((x) => (x.weekOf === w.weekOf ? w : x)) } : old));
    qc.setQueriesData<TrainingResponse>({ queryKey: ['training'] }, (old) => (old?.week?.weekOf === w.weekOf ? { ...old, week: w } : old));
  };
  return async (session: TrainingSession, patch: SessionPatch) => {
    qc.setQueriesData<TrainingResponse>({ queryKey: ['training'] }, (old) =>
      old?.week?.weekOf === session.weekOf ? { ...old, week: { ...old.week, sessions: old.week.sessions.map((s) => (s.id === session.id ? applyLocal(s, patch) : s)) } } : old,
    );
    try {
      const r = await api<{ week: TrainingWeek }>('/api/training/session', { method: 'PATCH', json: { id: session.id, ...patch } });
      putWeek(r.week);
    } catch (e) {
      await qc.invalidateQueries({ queryKey: ['training'] });
      throw e;
    }
  };
}

export async function savePlan(input: unknown) {
  return api<TrainingResponse>('/api/training', { method: 'PUT', json: { ...(input as object), today: todayIso() } });
}

export interface StravaRoute {
  id: string;
  name: string;
  km: number;
  elevationM: number;
  type: number;
  private: boolean;
  starred: boolean;
  polyline: string;
}

/** Saved Strava routes, loaded when the picker opens. */
export function useStravaRoutes(enabled: boolean) {
  return useQuery({
    queryKey: ['strava-routes'],
    queryFn: () => api<{ routes: StravaRoute[]; privateAccess: boolean | null }>('/api/strava/routes'),
    enabled,
    staleTime: 5 * 60_000,
  });
}
