import { BASIC_FOODS } from './foods.js';
import { STARTER_RECIPES } from './recipes.js';
import { addDays, isIsoDate, mondayOf } from './training.js';

/**
 * Nutrition: foods, recipes with family portions, a meal plan per week, day targets that follow the
 * training plan, and the shopping list. Pure functions, shared by the web app, the API and the MCP connector.
 */

/** Per 100 g (or 100 ml). */
export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}
export const MACRO_KEYS = ['kcal', 'protein', 'carbs', 'fat'] as const;
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export const CATEGORIES = ['produce', 'dairy', 'chilled', 'bread', 'dry', 'canned', 'frozen', 'other'] as const;
export type FoodCategory = (typeof CATEGORIES)[number];
export type FoodSource = 'basic' | 'barcode' | 'photo' | 'manual' | 'coach';

export interface Food {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  unit: 'g' | 'ml';
  per100: Macros;
  /** Weight of one piece or slice. */
  pieceG?: number;
  category: FoodCategory;
  /** null = unknown (e.g. cheese with unclear rennet, sweets with gelatine). */
  vegetarian: boolean | null;
  source: FoodSource;
  updatedAt?: string;
  /** Hides a built-in food. */
  removed?: boolean;
}

export interface Ingredient {
  foodId: string;
  /** g or ml, for the whole recipe. Raw weight. */
  amount: number;
}

export interface Recipe {
  id: string;
  name: string;
  /** Standard adult portions the amounts are for. */
  portions: number;
  minutes?: number;
  ingredients: Ingredient[];
  steps: string[];
  /** "Hint" line, e.g. what to serve separately for children. */
  note?: string;
  updatedAt?: string;
  removed?: boolean;
}

export interface Person {
  id: string;
  name: string;
  /** Portion size; 1 = standard adult portion. */
  factor: number;
}

export type DayKind = 'rest' | 'run' | 'long';
export interface NutritionSettings {
  /** The first person is the owner of the account: targets and sums are theirs. */
  people: Person[];
  kcal: Record<DayKind, number>;
  protein: number;
  fat: number;
  updatedAt?: string;
}

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export type Slot = (typeof SLOTS)[number];

export interface Meal {
  id: string;
  date: string;
  slot: Slot;
  recipeId?: string;
  /** Without a recipe: foods eaten by the account owner only. */
  items?: Ingredient[];
  /** Portion size per person for this meal; 0 = not eating along. Missing people use their usual size. */
  portions?: Record<string, number>;
  /** Cook this many standard portions more (for the freezer or tomorrow). */
  extra?: number;
  /** Already cooked: counts for the day, not for the shopping list. */
  leftover?: boolean;
  eaten?: boolean;
  updatedAt?: string;
}

export interface DayTarget extends Macros {
  date: string;
  kind: DayKind;
}

export interface NutritionResponse {
  settings: NutritionSettings | null;
  foods: Food[];
  recipes: Recipe[];
  weekOf: string;
  meals: Meal[];
  targets: DayTarget[];
  /** Food ids ticked on the shopping list. */
  bought: string[];
}

const add = (a: Macros, b: Macros, f = 1): Macros => ({ kcal: a.kcal + b.kcal * f, protein: a.protein + b.protein * f, carbs: a.carbs + b.carbs * f, fat: a.fat + b.fat * f });
export const scale = (m: Macros, f: number): Macros => add(ZERO, m, f);
export const roundMacros = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });

export type FoodMap = Map<string, Food>;
export const foodMap = (foods: Food[]): FoodMap => new Map(foods.map((f) => [f.id, f]));

export const sumIngredients = (list: Ingredient[], foods: FoodMap): Macros =>
  list.reduce((m, i) => {
    const f = foods.get(i.foodId);
    return f ? add(m, f.per100, i.amount / 100) : m;
  }, ZERO);

/** One standard adult portion. */
export const perPortion = (r: Recipe, foods: FoodMap): Macros => scale(sumIngredients(r.ingredients, foods), 1 / r.portions);

export const portionOf = (m: Meal, p: Person): number => m.portions?.[p.id] ?? p.factor;

/** How many standard portions to cook for a meal. */
export const cookPortions = (m: Meal, people: Person[]): number => people.reduce((n, p) => n + portionOf(m, p), 0) + (m.extra ?? 0);

/** What one person eats at a meal. Foods without a recipe belong to the first person. */
export function mealMacros(m: Meal, person: Person, people: Person[], recipes: Map<string, Recipe>, foods: FoodMap): Macros {
  if (m.recipeId) {
    const r = recipes.get(m.recipeId);
    return r ? scale(perPortion(r, foods), portionOf(m, person)) : ZERO;
  }
  return person.id === people[0]?.id ? sumIngredients(m.items ?? [], foods) : ZERO;
}

/** Splits a cooked pot by weight: grams on each plate, plus what is left. */
export function splitPot(potG: number, m: Meal, people: Person[]): { id: string; name: string; grams: number }[] {
  const total = cookPortions(m, people);
  if (!(total > 0) || !(potG > 0)) return [];
  const rows = people.filter((p) => portionOf(m, p) > 0).map((p) => ({ id: p.id, name: p.name, grams: Math.round(((potG * portionOf(m, p)) / total) / 5) * 5 }));
  if (m.extra) rows.push({ id: '+extra', name: '', grams: Math.round(((potG * m.extra) / total) / 5) * 5 });
  return rows;
}

export interface ShoppingItem {
  foodId: string;
  name: string;
  category: FoodCategory;
  unit: 'g' | 'ml';
  amount: number;
  pieces?: number;
}

/** Everything still to be cooked or eaten, added up per food. */
export function shoppingList(meals: Meal[], people: Person[], recipes: Map<string, Recipe>, foods: FoodMap): ShoppingItem[] {
  const sum = new Map<string, number>();
  const plus = (i: Ingredient, f: number) => sum.set(i.foodId, (sum.get(i.foodId) ?? 0) + i.amount * f);
  for (const m of meals) {
    if (m.leftover || m.eaten) continue;
    const r = m.recipeId ? recipes.get(m.recipeId) : undefined;
    if (r) for (const i of r.ingredients) plus(i, cookPortions(m, people) / r.portions);
    else for (const i of m.items ?? []) plus(i, 1);
  }
  const out: ShoppingItem[] = [];
  for (const [id, amount] of sum) {
    const f = foods.get(id);
    if (!f || amount <= 0) continue;
    out.push({ foodId: id, name: f.name, category: f.category, unit: f.unit, amount: Math.ceil(amount), pieces: f.pieceG ? Math.ceil(amount / f.pieceG - 0.05) : undefined });
  }
  return out.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.name.localeCompare(b.name, 'de'));
}

/** Day targets from the training: long runs and races, other runs, or no run. Carbs fill up the calories. */
export function dayTargets(s: NutritionSettings, weekOf: string, sessions: { date: string; kind: string; type: string; status: string }[]): DayTarget[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekOf, i);
    const runs = sessions.filter((x) => x.date === date && (x.kind === 'run' || x.kind === 'race') && x.status !== 'skipped');
    const kind: DayKind = runs.some((x) => x.kind === 'race' || x.type === 'long') ? 'long' : runs.length ? 'run' : 'rest';
    const kcal = s.kcal[kind];
    return { date, kind, kcal, protein: s.protein, fat: s.fat, carbs: Math.max(0, Math.round((kcal - s.protein * 4 - s.fat * 9) / 4)) };
  });
}

/** Built-in entries, replaced or hidden by the user's own ones with the same id. */
export function mergeById<T extends { id: string; removed?: boolean }>(builtIn: T[], own: T[]): T[] {
  const m = new Map(builtIn.map((x) => [x.id, x]));
  for (const x of own) m.set(x.id, x);
  return [...m.values()].filter((x) => !x.removed);
}
export const allFoods = (own: Food[]) => mergeById(BASIC_FOODS, own);
export const allRecipes = (own: Recipe[]) => mergeById(STARTER_RECIPES, own);

/** EAN-8, UPC-A, EAN-13 or GTIN-14 from a barcode or from a GS1 QR code (https://…/01/<gtin>). Null if the check digit is wrong. */
export function parseBarcode(raw: string): string | null {
  const s = raw.trim();
  const code = /\/01\/(\d{8,14})(?:[/?#]|$)/.exec(s)?.[1] ?? /^\(?01\)?(\d{14})/.exec(s)?.[1] ?? (/^\d{8,14}$/.test(s) ? s : null);
  if (!code || ![8, 12, 13, 14].includes(code.length)) return null;
  const d = [...code].map(Number);
  const check = d.pop()!;
  const sum = d.reverse().reduce((n, x, i) => n + x * (i % 2 === 0 ? 3 : 1), 0);
  if ((10 - (sum % 10)) % 10 !== check) return null;
  return code.length === 14 && code.startsWith('0') ? code.slice(1) : code;
}

/** True when the calories don't match the macros, e.g. after a misread label. Fibre and polyols allow some slack. */
export function macrosLookWrong(m: Macros): boolean {
  const calc = m.protein * 4 + m.carbs * 4 + m.fat * 9;
  return Math.abs(calc - m.kcal) > Math.max(40, m.kcal * 0.25);
}

// ---- validation (string = error message) ----
const num = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const text = (x: unknown, max: number): string | null => (typeof x === 'string' && x.trim() && x.trim().length <= max ? x.trim() : null);
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
export const isId = (x: unknown): x is string => typeof x === 'string' && ID.test(x);
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const r1 = (n: number) => Math.round(n * 10) / 10;

export function parseFood(x: unknown, newId: string, now: string): Food | string {
  const b = obj(x);
  const name = text(b.name, 100);
  if (!name) return 'name is required (max 100 characters)';
  const p = obj(b.per100);
  if (!num(p.kcal, 0, 905) || !num(p.protein, 0, 100) || !num(p.carbs, 0, 100) || !num(p.fat, 0, 100)) return 'per100 needs kcal (0–905), protein, carbs and fat (0–100 g)';
  if (p.protein + p.carbs + p.fat > 105) return 'protein, carbs and fat add up to more than 100 g';
  const barcode = b.barcode ? parseBarcode(String(b.barcode)) : null;
  if (b.barcode && !barcode) return 'barcode is not valid';
  if (b.pieceG !== undefined && b.pieceG !== null && !num(b.pieceG, 1, 5000)) return 'pieceG must be 1–5000';
  return {
    id: isId(b.id) ? b.id : newId,
    name,
    brand: text(b.brand, 80) ?? undefined,
    barcode: barcode ?? undefined,
    unit: b.unit === 'ml' ? 'ml' : 'g',
    per100: { kcal: Math.round(p.kcal), protein: r1(p.protein), carbs: r1(p.carbs), fat: r1(p.fat) },
    pieceG: num(b.pieceG, 1, 5000) ? Math.round(b.pieceG) : undefined,
    category: CATEGORIES.includes(b.category as FoodCategory) ? (b.category as FoodCategory) : 'other',
    vegetarian: typeof b.vegetarian === 'boolean' ? b.vegetarian : null,
    source: ['barcode', 'photo', 'coach'].includes(b.source as string) ? (b.source as FoodSource) : 'manual',
    updatedAt: now,
  };
}

function parseIngredients(x: unknown, foods: FoodMap, max: number): Ingredient[] | string {
  if (!Array.isArray(x) || !x.length || x.length > max) return `1–${max} ingredients { foodId, amount } are required`;
  const out: Ingredient[] = [];
  for (const i of x.map(obj)) {
    if (typeof i.foodId !== 'string' || !foods.has(i.foodId)) return `unknown food: ${String(i.foodId)}`;
    if (!num(i.amount, 0.1, 20_000)) return 'amount must be 0.1–20000 (g or ml)';
    out.push({ foodId: i.foodId, amount: r1(i.amount) });
  }
  return out;
}

export function parseRecipe(x: unknown, foods: FoodMap, newId: string, now: string): Recipe | string {
  const b = obj(x);
  const name = text(b.name, 100);
  if (!name) return 'name is required (max 100 characters)';
  if (!num(b.portions, 0.5, 30)) return 'portions must be 0.5–30';
  const ingredients = parseIngredients(b.ingredients, foods, 40);
  if (typeof ingredients === 'string') return ingredients;
  if (b.steps !== undefined && (!Array.isArray(b.steps) || b.steps.length > 20 || !b.steps.every((s) => typeof s === 'string' && s.length <= 600))) return 'steps: at most 20 texts of 600 characters';
  return {
    id: isId(b.id) ? b.id : newId,
    name,
    portions: b.portions,
    minutes: num(b.minutes, 1, 600) ? Math.round(b.minutes) : undefined,
    ingredients,
    steps: ((b.steps as string[] | undefined) ?? []).map((s) => s.trim()).filter(Boolean),
    note: text(b.note, 400) ?? undefined,
    updatedAt: now,
  };
}

export function parseSettings(x: unknown, now: string): NutritionSettings | string {
  const b = obj(x);
  if (!Array.isArray(b.people) || !b.people.length || b.people.length > 10) return '1–10 people are required';
  const people: Person[] = [];
  for (const p of b.people.map(obj)) {
    const name = text(p.name, 40);
    if (!name || !isId(p.id) || !num(p.factor, 0.1, 3)) return 'each person needs an id, a name and a portion size (0.1–3)';
    if (people.some((q) => q.id === p.id)) return 'people need different ids';
    people.push({ id: p.id, name, factor: p.factor });
  }
  const k = obj(b.kcal);
  // the lower bound keeps typos and crash diets out
  if (!num(k.rest, 1500, 6000) || !num(k.run, 1500, 6000) || !num(k.long, 1500, 6000)) return 'calories per day must be 1500–6000';
  if (!num(b.protein, 30, 350) || !num(b.fat, 30, 250)) return 'protein must be 30–350 g and fat 30–250 g';
  if (b.protein * 4 + b.fat * 9 > Math.min(k.rest, k.run, k.long)) return 'protein and fat add up to more than the calories';
  return { people, kcal: { rest: Math.round(k.rest), run: Math.round(k.run), long: Math.round(k.long) }, protein: Math.round(b.protein), fat: Math.round(b.fat), updatedAt: now };
}

export function parseMeal(x: unknown, ctx: { foods: FoodMap; recipes: Map<string, Recipe>; people: Person[] }, newId: string, now: string): Meal | string {
  const b = obj(x);
  if (!isIsoDate(b.date)) return 'date is required (YYYY-MM-DD)';
  if (!SLOTS.includes(b.slot as Slot)) return `slot must be one of ${SLOTS.join(', ')}`;
  const m: Meal = { id: isId(b.id) ? b.id : newId, date: b.date, slot: b.slot as Slot, updatedAt: now };
  if (b.recipeId) {
    if (typeof b.recipeId !== 'string' || !ctx.recipes.has(b.recipeId)) return `unknown recipe: ${String(b.recipeId)}`;
    m.recipeId = b.recipeId;
    const portions: Record<string, number> = {};
    for (const [id, f] of Object.entries(obj(b.portions))) {
      if (!ctx.people.some((p) => p.id === id)) continue; // someone who was removed since
      if (!num(f, 0, 5)) return 'portions must be 0–5 per person';
      portions[id] = f;
    }
    if (Object.keys(portions).length) m.portions = portions;
    if (b.extra !== undefined && !num(b.extra, 0, 20)) return 'extra must be 0–20 portions';
    if (b.extra) m.extra = b.extra as number;
    if (b.leftover === true) m.leftover = true;
    if (cookPortions(m, ctx.people) <= 0) return 'nobody eats this meal';
  } else {
    const items = parseIngredients(b.items, ctx.foods, 20);
    if (typeof items === 'string') return items;
    m.items = items;
  }
  if (b.eaten === true) m.eaten = true;
  return m;
}

export { addDays, mondayOf };
