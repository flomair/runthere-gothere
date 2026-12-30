import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Goals, GoalsResponse } from '../../shared/goals';
import { api } from './api';

export type * from '../../shared/goals';
export { OFFICIAL_KM, nextMilestone, weeklyMeans, weightHint } from '../../shared/goals';

export function useGoals() {
  return useQuery({ queryKey: ['goals'], queryFn: () => api<GoalsResponse>('/api/goals'), staleTime: 60_000 });
}
export function useGoalActions() {
  const qc = useQueryClient();
  const run = async <T,>(p: Promise<T>) => {
    const r = await p;
    await qc.invalidateQueries({ queryKey: ['goals'] });
    return r;
  };
  return {
    save: (g: Goals) => run(api('/api/goals', { method: 'PUT', json: g })),
    logWeight: (date: string, kg: number) => run(api('/api/goals', { method: 'POST', json: { date, kg } })),
    removeWeight: (date: string) => run(api(`/api/goals?date=${date}`, { method: 'DELETE' })),
  };
}
