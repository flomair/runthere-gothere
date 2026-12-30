import { Alert, Box, Button, ButtonBase, Card, CardContent, Checkbox, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Snackbar, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Add as AddIcon, ArrowBack as ArrowBackIcon, Check as CheckIcon, ChevronLeft, ChevronRight, Restaurant as NutritionIcon, SettingsOutlined as SettingsIcon } from '../icons';
import { formatDate, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { CATEGORIES, type Food, type FoodMap, type Macros, type Meal, type MealDraft, type NutritionResponse, type NutritionSettings, type Recipe, SLOTS, ZERO, mealMacros, perPortion, shoppingList, useNutrition, useNutritionActions } from '../lib/nutrition';
import { addDays, mondayOf } from '../lib/training';
import { ROUNDED } from '../theme';
import FoodDialog from './nutrition/FoodDialog';
import MealDialog from './nutrition/MealDialog';
import RecipeDialog from './nutrition/RecipeDialog';
import SettingsForm from './nutrition/SettingsForm';
import { CATEGORY, DAY_KIND, SLOT, TargetBar, amountText, macroLine, n0 } from './nutrition/look';

type View = 'week' | 'recipes' | 'shopping' | 'foods';

/** Nutrition: meals per day against targets that follow the training, recipes, shopping list, foods. */
export default function NutritionPage() {
  const today = todayIso();
  const [week, setWeek] = useState(() => mondayOf(today));
  const [view, setView] = useState<View>('week');
  const [settings, setSettings] = useState(false);
  const { data, error, isLoading, foods, recipes } = useNutrition(week);

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <IconButton onClick={() => navigate('/')} aria-label={t('Back')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1, fontFamily: ROUNDED, fontWeight: 800 }}>
          {t('Nutrition')}
        </Typography>
        {data?.settings && (
          <IconButton onClick={() => setSettings(true)} aria-label={t('People and targets')}>
            <SettingsIcon />
          </IconButton>
        )}
      </Stack>
      {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {data && !data.settings && (
        <Card>
          <CardContent>
            <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', mb: 1.5 }}>
              <NutritionIcon color="primary" fontSize="large" />
              <Box>
                <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
                  {t('Cook for the family, eat for your training')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('Plan vegetarian meals, scale them to everyone at the table and get one shopping list.')}
                </Typography>
              </Box>
            </Stack>
            <SettingsForm />
          </CardContent>
        </Card>
      )}
      {data?.settings && (
        <>
          <Tabs value={view} onChange={(_, v: View) => setView(v)} variant="fullWidth">
            <Tab value="week" label={t('Week')} sx={{ minWidth: 0, px: 0.5 }} />
            <Tab value="recipes" label={t('Recipes')} sx={{ minWidth: 0, px: 0.5 }} />
            <Tab value="shopping" label={t('Shopping')} sx={{ minWidth: 0, px: 0.5 }} />
            <Tab value="foods" label={t('Foods')} sx={{ minWidth: 0, px: 0.5 }} />
          </Tabs>
          {(view === 'week' || view === 'shopping') && <WeekNav week={week} today={today} onWeek={setWeek} />}
          {data.weekOf !== week && (view === 'week' || view === 'shopping') ? (
            <CircularProgress sx={{ display: 'block', mx: 'auto !important', mt: 6 }} />
          ) : view === 'week' ? (
            <WeekView key={week} data={data} settings={data.settings} today={today} foods={foods} recipes={recipes} />
          ) : view === 'shopping' ? (
            <ShoppingView data={data} settings={data.settings} foods={foods} recipes={recipes} />
          ) : view === 'recipes' ? (
            <RecipesView data={data} settings={data.settings} today={today} foods={foods} recipes={recipes} />
          ) : (
            <FoodsView foods={data.foods} />
          )}
        </>
      )}
      <Dialog open={settings} onClose={() => setSettings(false)} fullWidth maxWidth="sm">
        <DialogTitle>{t('People and targets')}</DialogTitle>
        <DialogContent>
          <SettingsForm initial={data?.settings} onSaved={() => setSettings(false)} />
        </DialogContent>
      </Dialog>
    </Stack>
  );
}

function WeekNav({ week, today, onWeek }: { week: string; today: string; onWeek: (w: string) => void }) {
  const d = (x: string) => formatDate(x, { day: 'numeric', month: 'short' });
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }}>
      <IconButton onClick={() => onWeek(addDays(week, -7))} aria-label={t('Previous week')}>
        <ChevronLeft />
      </IconButton>
      <Box sx={{ flexGrow: 1, textAlign: 'center' }}>
        <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '1.15rem' }}>{week === mondayOf(today) ? t('This week') : t('Week of {week}', { week: d(week) })}</Typography>
        <Typography variant="caption" color="text.secondary">
          {d(week)} – {d(addDays(week, 6))}
        </Typography>
      </Box>
      <IconButton onClick={() => onWeek(addDays(week, 7))} aria-label={t('Next week')}>
        <ChevronRight />
      </IconButton>
    </Stack>
  );
}

interface Ctx {
  data: NutritionResponse;
  settings: NutritionSettings;
  foods: FoodMap;
  recipes: Map<string, Recipe>;
}
const daysOf = (week: string) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

function WeekView({ data, settings, today, foods, recipes }: Ctx & { today: string }) {
  const act = useNutritionActions();
  const days = daysOf(data.weekOf);
  const [day, setDay] = useState(() => (days.includes(today) ? today : days[0]));
  const [edit, setEdit] = useState<MealDraft | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const me = settings.people[0];
  const macros = (m: Meal) => mealMacros(m, me, settings.people, recipes, foods);
  const total = (list: Meal[]) => list.reduce<Macros>((s, m) => { const x = macros(m); return { kcal: s.kcal + x.kcal, protein: s.protein + x.protein, carbs: s.carbs + x.carbs, fat: s.fat + x.fat }; }, ZERO);
  const meals = data.meals.filter((m) => m.date === day);
  const target = data.targets.find((x) => x.date === day);
  const planned = total(meals);
  const eaten = total(meals.filter((m) => m.eaten));

  return (
    <>
      <Stack direction="row" sx={{ gap: 0.5 }}>
        {days.map((d) => {
          const on = d === day;
          const has = data.meals.some((m) => m.date === d);
          const run = data.targets.find((x) => x.date === d)?.kind !== 'rest';
          return (
            <ButtonBase key={d} onClick={() => setDay(d)} aria-pressed={on} aria-label={formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })} sx={{ flex: 1, flexDirection: 'column', py: 0.75, borderRadius: 3, bgcolor: on ? 'primary.main' : 'transparent', color: on ? 'primary.contrastText' : d === today ? 'secondary.main' : 'text.primary' }}>
              <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                {formatDate(d, { weekday: 'short' })}
              </Typography>
              <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800 }}>{Number(d.slice(8))}</Typography>
              <Stack direction="row" sx={{ gap: '3px', height: 6 }}>
                {run && <Box sx={{ width: 6, height: 6, borderRadius: 9, bgcolor: 'secondary.main' }} />}
                {has && <Box sx={{ width: 6, height: 6, borderRadius: 9, bgcolor: 'success.main' }} />}
              </Stack>
            </ButtonBase>
          );
        })}
      </Stack>
      <Stack direction="row" sx={{ gap: 2, justifyContent: 'center', color: 'text.secondary', mt: '8px !important' }}>
        {[['secondary.main', t('Run')], ['success.main', t('Meals planned')]].map(([c, l]) => (
          <Typography key={l} variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box component="span" sx={{ width: 6, height: 6, borderRadius: 9, bgcolor: c }} /> {l}
          </Typography>
        ))}
      </Stack>

      {target && (
        <Card>
          <CardContent>
            <Stack spacing={1.25}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, flexGrow: 1 }}>{formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}</Typography>
                <Chip size="small" label={t(DAY_KIND[target.kind])} />
              </Stack>
              <TargetBar label={t('Calories')} eaten={eaten.kcal} planned={planned.kcal} target={target.kcal} unit="kcal" color="#5B5BF0" />
              <TargetBar label={t('Protein')} eaten={eaten.protein} planned={planned.protein} target={target.protein} unit="g" color="#149A80" />
              <TargetBar label={t('Carbs')} eaten={eaten.carbs} planned={planned.carbs} target={target.carbs} unit="g" color="#E0703A" />
              <TargetBar label={t('Fat')} eaten={eaten.fat} planned={planned.fat} target={target.fat} unit="g" color="#C2477A" />
              <Typography variant="caption" color="text.secondary">
                {t('{name} only. Light: planned, solid: eaten.', { name: me.name })}
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      )}

      {SLOTS.map((slot) => (
        <Box key={slot}>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
              {t(SLOT[slot])}
            </Typography>
            <IconButton size="small" onClick={() => setEdit({ date: day, slot })} aria-label={t('Add {meal}', { meal: t(SLOT[slot]) })}>
              <AddIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Stack spacing={1}>
            {meals.filter((m) => m.slot === slot).map((m) => {
              const r = m.recipeId ? recipes.get(m.recipeId) : undefined;
              const x = macros(m);
              const name = m.recipeId ? (r?.name ?? t('Deleted recipe')) : (m.items ?? []).map((i) => foods.get(i.foodId)?.name ?? t('Deleted food')).join(', ');
              return (
                <Card key={m.id} sx={{ borderRadius: '16px' }}>
                  <Stack direction="row" sx={{ alignItems: 'center' }}>
                    <ButtonBase onClick={() => setEdit(m)} sx={{ flexGrow: 1, minWidth: 0, display: 'block', textAlign: 'left', p: 1.5 }}>
                      <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {n0(x.kcal)} kcal · {t('{n} g protein', { n: n0(x.protein) })}
                        {m.leftover ? ` · ${t('Leftovers')}` : ''}
                      </Typography>
                    </ButtonBase>
                    <IconButton
                      onClick={() => void act.saveMeal(data.weekOf, { ...m, eaten: !m.eaten }).catch((e: Error) => setErr(e.message))}
                      aria-label={m.eaten ? t('Undo') : t('Mark eaten')}
                      sx={{ mr: 1, width: 40, height: 40, border: 2, borderColor: m.eaten ? 'success.main' : 'divider', bgcolor: m.eaten ? 'success.main' : 'transparent', color: m.eaten ? '#fff' : 'text.disabled' }}
                    >
                      <CheckIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Card>
              );
            })}
          </Stack>
        </Box>
      ))}
      {edit && <MealDialog initial={edit} week={data.weekOf} days={days} people={settings.people} foods={data.foods} recipes={data.recipes} map={foods} recipeMap={recipes} onClose={() => setEdit(null)} />}
      <Snackbar open={!!err} autoHideDuration={6000} onClose={() => setErr(null)}>
        <Alert severity="error" variant="filled" onClose={() => setErr(null)}>
          {err}
        </Alert>
      </Snackbar>
    </>
  );
}

function RecipesView({ data, settings, today, foods, recipes }: Ctx & { today: string }) {
  const [open, setOpen] = useState<Recipe | 'new' | null>(null);
  const [plan, setPlan] = useState<Recipe | null>(null);
  const days = daysOf(data.weekOf);
  return (
    <>
      <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen('new')} sx={{ alignSelf: 'flex-start' }}>
        {t('New recipe')}
      </Button>
      {[...data.recipes].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((r) => (
        <Card key={r.id} sx={{ borderRadius: '16px' }}>
          <ButtonBase onClick={() => setOpen(r)} sx={{ display: 'block', width: '100%', textAlign: 'left', p: 1.75 }}>
            <Typography sx={{ fontWeight: 700 }}>{r.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {r.minutes ? `${t('{n} min', { n: r.minutes })} · ` : ''}
              {macroLine(perPortion(r, foods))}
            </Typography>
          </ButtonBase>
        </Card>
      ))}
      {open && <RecipeDialog key={open === 'new' ? 'new' : open.id} recipe={open === 'new' ? undefined : open} foods={data.foods} map={foods} onClose={() => setOpen(null)} onPlan={(r) => (setOpen(null), setPlan(r))} />}
      {plan && <MealDialog initial={{ date: days.includes(today) ? today : days[0], slot: 'dinner', recipeId: plan.id }} week={data.weekOf} days={days} people={settings.people} foods={data.foods} recipes={data.recipes} map={foods} recipeMap={recipes} onClose={() => setPlan(null)} />}
    </>
  );
}

function ShoppingView({ data, settings, foods, recipes }: Ctx) {
  const act = useNutritionActions();
  const [err, setErr] = useState<string | null>(null);
  const items = shoppingList(data.meals, settings.people, recipes, foods);
  const bought = new Set(data.bought);
  const toggle = (id: string) => void act.setBought(data.weekOf, bought.has(id) ? data.bought.filter((x) => x !== id) : [...data.bought, id]).catch((e: Error) => setErr(e.message));
  if (!items.length) return <Typography color="text.secondary">{t('Nothing to buy. Plan meals for this week first.')}</Typography>;
  return (
    <>
      <Typography variant="body2" color="text.secondary">
        {t('For everyone at the table, without leftovers and meals already eaten.')}
      </Typography>
      {err && <Alert severity="error">{err}</Alert>}
      {CATEGORIES.map((c) => {
        const list = items.filter((i) => i.category === c);
        return list.length ? (
          <Card key={c}>
            <CardContent sx={{ py: '12px !important' }}>
              <Typography variant="overline" color="text.secondary">
                {t(CATEGORY[c])}
              </Typography>
              {list.map((i) => (
                <ButtonBase key={i.foodId} onClick={() => toggle(i.foodId)} role="checkbox" aria-checked={bought.has(i.foodId)} sx={{ display: 'flex', width: '100%', textAlign: 'left', gap: 1, py: 0.25, opacity: bought.has(i.foodId) ? 0.5 : 1 }}>
                  <Checkbox checked={bought.has(i.foodId)} tabIndex={-1} disableRipple sx={{ p: 0.75 }} slotProps={{ input: { 'aria-hidden': true } }} />
                  <Typography sx={{ flexGrow: 1, textDecoration: bought.has(i.foodId) ? 'line-through' : 'none' }}>{i.name}</Typography>
                  <Typography color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                    {i.pieces ? t('{n} pcs', { n: i.pieces }) : amountText(i.amount, i.unit)}
                  </Typography>
                </ButtonBase>
              ))}
            </CardContent>
          </Card>
        ) : null;
      })}
    </>
  );
}

function FoodsView({ foods }: { foods: Food[] }) {
  const act = useNutritionActions();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Food | 'new' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const list = foods.filter((f) => !needle || `${f.name} ${f.brand ?? ''} ${f.barcode ?? ''}`.toLowerCase().includes(needle)).sort((a, b) => Number(a.source === 'basic') - Number(b.source === 'basic') || a.name.localeCompare(b.name, 'de'));
  return (
    <>
      <Stack direction="row" sx={{ gap: 1 }}>
        <TextField size="small" label={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} sx={{ flexGrow: 1 }} />
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen('new')}>
          {t('New')}
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        {t('Values per 100 g or ml. The built-in basics are typical values; add your products by barcode or photo for exact ones.')}
      </Typography>
      {err && <Alert severity="error">{err}</Alert>}
      {list.map((f) => (
        <Card key={f.id} sx={{ borderRadius: '16px' }}>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <ButtonBase onClick={() => setOpen(f)} sx={{ flexGrow: 1, minWidth: 0, display: 'block', textAlign: 'left', p: 1.5 }}>
              <Typography sx={{ fontWeight: 700 }}>
                {f.name}
                {f.brand ? ` (${f.brand})` : ''}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {macroLine(f.per100)}
              </Typography>
              {f.vegetarian !== true && (
                <Typography variant="caption" color={f.vegetarian === false ? 'error' : 'text.secondary'}>
                  {f.vegetarian === false ? t('Not vegetarian') : t('Vegetarian? Check the label (rennet, gelatine).')}
                </Typography>
              )}
            </ButtonBase>
            {f.source !== 'basic' && (
              <Button size="small" onClick={() => window.confirm(t('Delete "{name}"?', { name: f.name })) && void act.remove('food', f.id).then(() => setErr(null), (e: Error) => setErr(e.message))}>
                {t('Delete')}
              </Button>
            )}
          </Stack>
        </Card>
      ))}
      {open && <FoodDialog food={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </>
  );
}
