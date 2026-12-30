import { Alert, Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Food, type FoodMap, type Meal, type MealDraft, type Person, type Recipe, SLOTS, type Slot, cookPortions, mealMacros, portionOf, splitPot, useNutritionActions } from '../../lib/nutrition';
import IngredientsEditor, { fromRows, newRow, toRows } from './IngredientsEditor';
import { Row, SLOT, amountText, macroLine, n1, parseNum } from './look';

const round = (x: number) => Math.max(0, Math.min(5, Math.round(x * 10) / 10));

function Stepper({ label, value, onChange, sub, step = 0.1 }: { label: string; value: number; onChange: (v: number) => void; sub?: string; step?: number }) {
  return (
    <Row>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }} noWrap>
          {label}
        </Typography>
        {sub && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {sub}
          </Typography>
        )}
      </Box>
      <IconButton onClick={() => onChange(round(value - step))} aria-label={t('Less for {name}', { name: label })} sx={{ width: 40, height: 40, border: 1, borderColor: 'divider' }}>
        −
      </IconButton>
      <Typography sx={{ width: 44, textAlign: 'center', fontWeight: 700, color: value ? 'text.primary' : 'text.disabled' }}>{value ? n1(value) : '–'}</Typography>
      <IconButton onClick={() => onChange(round(value + step))} aria-label={t('More for {name}', { name: label })} sx={{ width: 40, height: 40, border: 1, borderColor: 'divider' }}>
        +
      </IconButton>
    </Row>
  );
}

/** Plan or change a meal: a recipe with everyone's portions, or single foods for the owner. */
export default function MealDialog({ initial, week, days, people, foods, recipes, map, recipeMap, onClose }: { initial: MealDraft; week: string; days: string[]; people: Person[]; foods: Food[]; recipes: Recipe[]; map: FoodMap; recipeMap: Map<string, Recipe>; onClose: () => void }) {
  const act = useNutritionActions();
  const [mode, setMode] = useState<'recipe' | 'items'>(initial.items ? 'items' : 'recipe');
  const [date, setDate] = useState(initial.date);
  const [slot, setSlot] = useState<Slot>(initial.slot);
  const [recipeId, setRecipeId] = useState(initial.recipeId ?? null);
  const [portions, setPortions] = useState<Record<string, number>>(() => Object.fromEntries(people.map((p) => [p.id, portionOf(initial as Meal, p)])));
  const [extra, setExtra] = useState(initial.extra ?? 0);
  const [leftover, setLeftover] = useState(!!initial.leftover);
  const [rows, setRows] = useState(() => (initial.items ? toRows(initial.items) : [newRow()]));
  const [pot, setPot] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recipe = recipeId ? recipeMap.get(recipeId) : undefined;
  const draft: MealDraft = mode === 'recipe' ? { id: initial.id, date, slot, recipeId: recipeId ?? undefined, portions, extra: extra || undefined, leftover: leftover || undefined, eaten: initial.eaten } : { id: initial.id, date, slot, items: fromRows(rows), eaten: initial.eaten };
  const cook = cookPortions(draft as Meal, people);
  const mine = mealMacros(draft as Meal, people[0], people, recipeMap, map);
  const ready = mode === 'recipe' ? !!recipe && cook > 0 : !!draft.items?.length;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial.id ? t('Edit meal') : t('Plan a meal')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Row>
            <TextField size="small" select label={t('Day')} value={date} onChange={(e) => setDate(e.target.value)} sx={{ flex: 1, minWidth: 0 }}>
              {days.map((d) => (
                <MenuItem key={d} value={d}>
                  {formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}
                </MenuItem>
              ))}
            </TextField>
            <TextField size="small" select label={t('Meal')} value={slot} onChange={(e) => setSlot(e.target.value as Slot)} sx={{ flex: 1, minWidth: 0 }}>
              {SLOTS.map((s) => (
                <MenuItem key={s} value={s}>
                  {t(SLOT[s])}
                </MenuItem>
              ))}
            </TextField>
          </Row>
          <ToggleButtonGroup exclusive fullWidth size="small" value={mode} onChange={(_, m) => m && setMode(m)}>
            <ToggleButton value="recipe">{t('Recipe for everyone')}</ToggleButton>
            <ToggleButton value="items">{t('Just for me')}</ToggleButton>
          </ToggleButtonGroup>

          {mode === 'items' && <IngredientsEditor rows={rows} onChange={setRows} foods={foods} />}
          {mode === 'recipe' && (
            <>
              <Autocomplete
                size="small"
                options={[...recipes].sort((a, b) => a.name.localeCompare(b.name, 'de'))}
                value={recipe ?? null}
                getOptionLabel={(r) => r.name}
                getOptionKey={(r) => r.id}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                onChange={(_, r) => setRecipeId(r?.id ?? null)}
                renderInput={(p) => <TextField {...p} label={t('Recipe')} />}
              />
              {recipe && (
                <>
                  <Stack spacing={1}>
                    <Typography variant="subtitle2">{t('Portions')}</Typography>
                    {people.map((p, i) => (
                      <Stepper key={p.id} label={p.name} value={portions[p.id] ?? 0} onChange={(v) => setPortions({ ...portions, [p.id]: v })} sub={i === 0 ? macroLine(mine) : undefined} />
                    ))}
                    <Stepper label={t('Extra for later')} value={extra} onChange={setExtra} step={0.5} />
                  </Stack>
                  <FormControlLabel control={<Checkbox checked={leftover} onChange={(e) => setLeftover(e.target.checked)} />} label={t('Leftovers: already cooked, nothing to buy')} />
                  {!leftover && cook > 0 && (
                    <Box sx={{ bgcolor: 'action.hover', borderRadius: 3, p: 2 }}>
                      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                        {t('Into the pot: {n} adult portions', { n: n1(cook) })}
                      </Typography>
                      {recipe.ingredients.map((i) => {
                        const f = map.get(i.foodId);
                        return f ? (
                          <Typography key={i.foodId} variant="body2">
                            {amountText((i.amount * cook) / recipe.portions, f.unit)} {f.name}
                          </Typography>
                        ) : null;
                      })}
                    </Box>
                  )}
                  <Stack spacing={1}>
                    <Typography variant="subtitle2">{t('Share the pot')}</Typography>
                    <TextField size="small" label={t('Cooked weight without the pot (g)')} value={pot} onChange={(e) => setPot(e.target.value)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} helperText={t('Optional. Weigh what you cooked and see how much goes on each plate.')} />
                    {splitPot(parseNum(pot), draft as Meal, people).map((x) => (
                      <Row key={x.id}>
                        <Typography variant="body2" sx={{ flexGrow: 1 }}>
                          {x.name || t('Extra for later')}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {amountText(x.grams, 'g')}
                        </Typography>
                      </Row>
                    ))}
                  </Stack>
                </>
              )}
            </>
          )}
          {mode === 'items' && ready && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {macroLine(mine)}
            </Typography>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        {initial.id && (
          <Button color="error" disabled={busy} onClick={() => void run(() => act.remove('meal', initial.id!))}>
            {t('Delete')}
          </Button>
        )}
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" loading={busy} disabled={!ready} onClick={() => void run(() => act.saveMeal(week, draft))}>
          {t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
