import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashToken } from '../server/access';
import { setRepo } from '../server/repo';
import { memoryRepo } from '../server/repo-memory';
import { BASIC_FOODS } from '../shared/foods';
import { STARTER_RECIPES } from '../shared/recipes';
import { type Meal, type NutritionResponse, type Person, cookPortions, dayTargets, foodMap, macrosLookWrong, mealMacros, parseBarcode, parseFood, parseRecipe, parseSettings, perPortion, shoppingList, splitPot } from '../shared/nutrition';
import { bearer, fakeVerify, mockFetch, req } from './helpers';

vi.mock('../server/firebase', () => ({
  verifyIdToken: async (t: string) => fakeVerify(t),
  db: () => {
    throw new Error('no Firestore in tests');
  },
}));

const people: Person[] = [
  { id: 'me', name: 'A', factor: 1 },
  { id: 'b', name: 'B', factor: 1 },
  { id: 'c', name: 'C', factor: 0.5 },
];
const foods = foodMap(BASIC_FOODS);
const recipes = new Map(STARTER_RECIPES.map((r) => [r.id, r]));
const SETTINGS = { people, kcal: { rest: 2000, run: 2300, long: 2600 }, protein: 120, fat: 70 };
const meal = (m: Partial<Meal>): Meal => ({ id: 'm1', date: '2027-01-04', slot: 'dinner', ...m });

describe('nutrition maths', () => {
  it('starter recipes only use known, plausible foods', () => {
    for (const r of STARTER_RECIPES) {
      for (const i of r.ingredients) expect(foods.has(i.foodId), `${r.id}: ${i.foodId}`).toBe(true);
      const p = perPortion(r, foods);
      expect(p.kcal, r.name).toBeGreaterThan(350);
      expect(p.kcal, r.name).toBeLessThan(850);
      expect(p.protein, r.name).toBeGreaterThan(15);
      expect(parseRecipe(r, foods, 'x', 'now')).toMatchObject({ id: r.id });
    }
    for (const f of BASIC_FOODS) expect(macrosLookWrong(f.per100), f.name).toBe(false);
  });

  it('scales a recipe to the family and splits the pot', () => {
    const m = meal({ recipeId: 'start-chili', extra: 1, portions: { b: 0 } });
    expect(cookPortions(m, people)).toBe(2.5); // me 1, b not eating, c 0.5, 1 extra
    const one = perPortion(recipes.get('start-chili')!, foods);
    expect(mealMacros(m, people[0], people, recipes, foods).kcal).toBeCloseTo(one.kcal);
    expect(mealMacros(m, people[2], people, recipes, foods).kcal).toBeCloseTo(one.kcal / 2);
    expect(splitPot(1500, m, people).map((x) => x.grams)).toEqual([600, 300, 600]);
    const list = shoppingList([m], people, recipes, foods);
    expect(list.find((i) => i.foodId === 'reis')?.amount).toBe(150); // 240 g for 4 portions
  });

  it('leaves leftovers and eaten meals off the shopping list and counts own items once', () => {
    const l = shoppingList([meal({ recipeId: 'start-chili', leftover: true }), meal({ recipeId: 'start-chili', eaten: true }), meal({ items: [{ foodId: 'eier', amount: 165 }] })], people, recipes, foods);
    expect(l).toEqual([{ foodId: 'eier', name: 'Eier', category: 'dairy', unit: 'g', amount: 165, pieces: 3 }]);
    expect(mealMacros(meal({ items: [{ foodId: 'eier', amount: 100 }] }), people[1], people, recipes, foods).kcal).toBe(0);
  });

  it('takes the day target from the training', () => {
    const s = (date: string, kind: string, type: string, status = 'planned') => ({ date, kind, type, status });
    const t = dayTargets(SETTINGS, '2027-01-04', [s('2027-01-05', 'run', 'intervals'), s('2027-01-06', 'run', 'easy', 'skipped'), s('2027-01-07', 'strength', 'strength'), s('2027-01-10', 'run', 'long')]);
    expect(t.map((x) => x.kind)).toEqual(['rest', 'run', 'rest', 'rest', 'rest', 'rest', 'long']);
    expect(t[0]).toMatchObject({ kcal: 2000, protein: 120, fat: 70, carbs: Math.round((2000 - 480 - 630) / 4) });
  });

  it('reads barcodes and GS1 QR codes and rejects misreads', () => {
    expect(parseBarcode('3017620422003')).toBe('3017620422003');
    expect(parseBarcode('3017620422004')).toBeNull();
    expect(parseBarcode('https://example.com/01/03017620422003?17=270101')).toBe('3017620422003');
    expect(parseBarcode('https://example.com/promo')).toBeNull();
    expect(parseBarcode('')).toBeNull();
  });

  it('rejects bad input', () => {
    const per100 = { kcal: 100, protein: 10, carbs: 10, fat: 2 };
    expect(parseFood({ name: 'X', per100: { ...per100, kcal: 1500 } }, 'x', 'now')).toContain('per100');
    expect(parseFood({ name: 'X', per100, vegetarian: 'yes' }, 'x', 'now')).toMatchObject({ vegetarian: null, source: 'manual' });
    expect(macrosLookWrong({ ...per100, kcal: 418 })).toBe(true);
    expect(parseSettings({ ...SETTINGS, kcal: { ...SETTINGS.kcal, rest: 900 } }, 'now')).toContain('1500');
    expect(parseRecipe({ name: 'X', portions: 2, ingredients: [{ foodId: 'nope', amount: 1 }] }, foods, 'x', 'now')).toContain('unknown food');
  });
});

describe('nutrition routes', () => {
  const OWNER = bearer('owner', 'owner@example.com');
  let store: ReturnType<typeof memoryRepo>;
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough';
    process.env.ADMIN_EMAILS = 'owner@example.com';
    store = memoryRepo();
    setRepo(store);
  });
  const load = async (headers = OWNER) => {
    const { GET } = await import('../routes/nutrition');
    return (await (await GET(req('/api/nutrition?week=2027-01-06', { headers }))).json()) as NutritionResponse;
  };

  it('saves settings, food, recipe, meals and ticks; keeps users apart', async () => {
    const nutrition = await import('../routes/nutrition');
    const item = await import('../routes/nutrition/item');
    const shopping = await import('../routes/nutrition/shopping');
    const post = (json: unknown) => item.POST(req('/api/nutrition/item', { method: 'POST', headers: OWNER, json }));
    expect((await load()).settings).toBeNull();
    expect((await post({ meals: [{ date: '2027-01-04', slot: 'dinner', recipeId: 'start-chili' }] })).status).toBe(409);
    expect((await nutrition.PUT(req('/api/nutrition', { method: 'PUT', headers: OWNER, json: SETTINGS }))).status).toBe(200);
    const { food } = (await (await post({ food: { name: 'Linsennudeln', per100: { kcal: 340, protein: 25, carbs: 50, fat: 2 } } })).json()) as { food: { id: string } };
    const { recipe } = (await (await post({ recipe: { name: 'Test', portions: 2, ingredients: [{ foodId: food.id, amount: 200 }] } })).json()) as { recipe: { id: string } };
    // one bad meal: nothing is written
    expect((await post({ meals: [{ date: '2027-01-04', slot: 'dinner', recipeId: recipe.id }, { date: 'x', slot: 'dinner' }] })).status).toBe(400);
    expect((await load()).meals).toEqual([]);
    expect((await post({ meals: [{ date: '2027-01-04', slot: 'dinner', recipeId: recipe.id }, { date: '2027-01-12', slot: 'lunch', recipeId: recipe.id }] })).status).toBe(200);
    await shopping.PUT(req('/api/nutrition/shopping', { method: 'PUT', headers: OWNER, json: { weekOf: '2027-01-06', bought: [food.id] } }));
    const d = await load();
    expect(d.weekOf).toBe('2027-01-04');
    expect(d.meals).toHaveLength(1);
    expect(d.targets).toHaveLength(7);
    expect(d.bought).toEqual([food.id]);

    const del = (q: string) => item.DELETE(req(`/api/nutrition/item?${q}`, { method: 'DELETE', headers: OWNER }));
    expect((await del(`kind=food&id=${food.id}`)).status).toBe(409); // used by the recipe
    expect((await del(`kind=recipe&id=start-chili`)).status).toBe(200);
    expect((await load()).recipes.some((r) => r.id === 'start-chili')).toBe(false);

    await store.allow({ email: 'b@example.com', addedBy: 'x', addedAt: 'now' });
    const other = await load(bearer('b', 'b@example.com'));
    expect(other.meals).toEqual([]);
    expect(other.recipes.some((r) => r.id === recipe.id)).toBe(false);
  });

  it('looks up a barcode and refuses incomplete products', async () => {
    const { GET } = await import('../routes/nutrition/lookup');
    let product: object = { product_name_de: 'Käse', brands: 'Marke, Zwei', nutriments: { 'energy-kj_100g': 1500, proteins_100g: 25, carbohydrates_100g: 0, fat_100g: 29 }, ingredients_analysis_tags: ['en:non-vegetarian'] };
    mockFetch(() => ({ status: 1, product }));
    try {
      const look = () => GET(req('/api/nutrition/lookup?code=3017620422003', { headers: OWNER }));
      expect(await (await look()).json()).toMatchObject({ known: false, food: { name: 'Käse', brand: 'Marke', per100: { kcal: 359, protein: 25 }, vegetarian: false, source: 'barcode' } });
      product = { product_name: 'Leer', nutriments: {} };
      expect((await look()).status).toBe(404);
      expect((await GET(req('/api/nutrition/lookup?code=123', { headers: OWNER }))).status).toBe(400);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keys approved for training only do not open nutrition', async () => {
    const mcp = await import('../routes/mcp');
    const { GET } = await import('../routes/nutrition');
    const key = async (scope: 'training' | 'training nutrition') => {
      const token = `rtgt_${scope.length}`;
      await store.putApiToken({ hash: hashToken(token), uid: 'owner', email: 'owner@example.com', label: 'x', prefix: 'rtgt_', scope, createdAt: 'now' });
      return { authorization: `Bearer ${token}` };
    };
    const call = async (headers: Record<string, string>, method: string, params?: unknown) => (await (await mcp.POST(req('/api/mcp', { method: 'POST', headers, json: { jsonrpc: '2.0', id: 1, method, params } }))).json()) as { result?: { tools?: { name: string }[]; content?: { text: string }[] }; error?: object };
    const old = await key('training');
    expect((await GET(req('/api/nutrition', { headers: old }))).status).toBe(403);
    expect((await call(old, 'tools/list')).result!.tools!.some((t) => t.name === 'save_food')).toBe(false);
    expect((await call(old, 'tools/call', { name: 'get_nutrition', arguments: {} })).error).toBeTruthy();

    const now = await key('training nutrition');
    await call(now, 'tools/call', { name: 'save_nutrition_settings', arguments: SETTINGS });
    await call(now, 'tools/call', { name: 'plan_meals', arguments: { meals: [{ date: '2027-01-04', slot: 'dinner', recipeId: 'start-chili' }] } });
    const got = JSON.parse((await call(now, 'tools/call', { name: 'get_nutrition', arguments: { week: '2027-01-04' } })).result!.content![0].text) as { days: { planned: { kcal: number } }[]; shopping: unknown[] };
    expect(got.days[0].planned.kcal).toBeGreaterThan(300);
    expect(got.shopping.length).toBeGreaterThan(5);
  });
});
