import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { Food, Meal, NutritionResponse, NutritionSettings, Person, Recipe } from '../../shared/nutrition';
import { foodMap } from '../../shared/nutrition';
import { ApiError, api, authHeaders } from './api';
import { todayIso } from './format';

export type * from '../../shared/nutrition';
export { CATEGORIES, SLOTS, ZERO, cookPortions, macrosLookWrong, mealMacros, parseBarcode, perPortion, portionOf, scale, shoppingList, splitPot, sumIngredients } from '../../shared/nutrition';

export function useNutrition(week: string) {
  const q = useQuery({
    queryKey: ['nutrition', week],
    queryFn: () => api<NutritionResponse>(`/api/nutrition?today=${todayIso()}&week=${week}`),
    staleTime: 60_000,
    placeholderData: (old) => old,
  });
  const maps = useMemo(() => ({ foods: foodMap(q.data?.foods ?? []), recipes: new Map((q.data?.recipes ?? []).map((r) => [r.id, r])) }), [q.data]);
  return { ...q, ...maps };
}

export type FoodDraft = Omit<Food, 'id'> & { id?: string };
export type RecipeDraft = Omit<Recipe, 'id'> & { id?: string };
export type MealDraft = Omit<Meal, 'id'> & { id?: string };

export function useNutritionActions() {
  const qc = useQueryClient();
  const done = async <T,>(p: Promise<T>): Promise<T> => {
    try {
      return await p;
    } finally {
      await qc.invalidateQueries({ queryKey: ['nutrition'] });
    }
  };
  const patch = (week: string, f: (d: NutritionResponse) => NutritionResponse) => qc.setQueryData<NutritionResponse>(['nutrition', week], (d) => (d ? f(d) : d));
  const post = <T,>(json: unknown) => done(api<T>('/api/nutrition/item', { method: 'POST', json }));
  return {
    saveSettings: (s: NutritionSettings) => done(api('/api/nutrition', { method: 'PUT', json: s })),
    saveFood: (food: FoodDraft) => post<{ food: Food }>({ food }).then((r) => r.food),
    saveRecipe: (recipe: RecipeDraft) => post<{ recipe: Recipe }>({ recipe }),
    saveMeal: (week: string, meal: MealDraft) => {
      // ticks show at once
      if (meal.id) patch(week, (d) => ({ ...d, meals: d.meals.map((m) => (m.id === meal.id ? (meal as Meal) : m)) }));
      return post({ meals: [meal] });
    },
    remove: (kind: 'food' | 'recipe' | 'meal', id: string) => done(api(`/api/nutrition/item?kind=${kind}&id=${encodeURIComponent(id)}`, { method: 'DELETE' })),
    setBought: (week: string, bought: string[]) => {
      patch(week, (d) => ({ ...d, bought }));
      return api('/api/nutrition/shopping', { method: 'PUT', json: { weekOf: week, bought } });
    },
  };
}

export const lookupBarcode = (code: string) => api<{ food: FoodDraft; known: boolean }>(`/api/nutrition/lookup?code=${encodeURIComponent(code)}`);

/** Sends a photo of the nutrition table to be read; it is not stored. */
export async function readLabel(photo: Blob): Promise<FoodDraft> {
  const res = await fetch('/api/nutrition/label', { method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'image/jpeg' }, body: photo });
  const b = (await res.json().catch(() => null)) as { food?: FoodDraft; error?: string } | null;
  if (!res.ok || !b?.food) throw new ApiError(res.status, b?.error ?? `${res.status}`);
  return b.food;
}

/** First person's usual portion and similar presets. */
export const PORTION_PRESETS: { factor: number; label: string }[] = [
  { factor: 0.4, label: 'Small child' },
  { factor: 0.6, label: 'Primary-school child' },
  { factor: 0.8, label: 'Light eater' },
  { factor: 1, label: 'Adult / teenager' },
  { factor: 1.3, label: 'Big appetite' },
];
export const owner = (s: NutritionSettings): Person => s.people[0];
