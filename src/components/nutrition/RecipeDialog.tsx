import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { t } from '../../lib/i18n';
import { type Food, type FoodMap, type Recipe, perPortion, useNutritionActions } from '../../lib/nutrition';
import IngredientsEditor, { fromRows, newRow, toRows } from './IngredientsEditor';
import { Row, amountText, macroLine, n1, parseNum } from './look';

/** A recipe to read (with "Plan it"), edit or create. */
export default function RecipeDialog({ recipe, foods, map, edit = false, onClose, onPlan }: { recipe?: Recipe; foods: Food[]; map: FoodMap; edit?: boolean; onClose: () => void; onPlan?: (r: Recipe) => void }) {
  const act = useNutritionActions();
  const [editing, setEditing] = useState(edit || !recipe);
  const [name, setName] = useState(recipe?.name ?? '');
  const [portions, setPortions] = useState(String(recipe?.portions ?? 4).replace('.', ','));
  const [minutes, setMinutes] = useState(recipe?.minutes ? String(recipe.minutes) : '');
  const [rows, setRows] = useState(() => (recipe ? toRows(recipe.ingredients) : [newRow()]));
  const [steps, setSteps] = useState(recipe?.steps.join('\n') ?? '');
  const [note, setNote] = useState(recipe?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = { id: recipe?.id, name, portions: parseNum(portions), minutes: minutes ? parseNum(minutes) : undefined, ingredients: fromRows(rows), steps: steps.split('\n').map((s) => s.trim()).filter(Boolean), note: note || undefined };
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
  const macros = draft.portions > 0 && draft.ingredients.length ? macroLine(perPortion(draft as Recipe, map)) : null;

  if (recipe && !editing) {
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="sm">
        <DialogTitle>{recipe.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {recipe.minutes ? `${t('{n} min', { n: recipe.minutes })} · ` : ''}
              {t('One adult portion:')} {macros}
            </Typography>
            <Stack>
              <Typography variant="subtitle2">{t('For {n} adult portions', { n: n1(recipe.portions) })}</Typography>
              {recipe.ingredients.map((i) => {
                const f = map.get(i.foodId);
                return (
                  <Typography key={i.foodId} variant="body2">
                    {f ? `${amountText(i.amount, f.unit)} ${f.name}` : t('Deleted food')}
                  </Typography>
                );
              })}
            </Stack>
            {recipe.steps.length > 0 && (
              <Stack component="ol" spacing={0.75} sx={{ pl: 2.5, m: 0 }}>
                {recipe.steps.map((s) => (
                  <Typography key={s} component="li" variant="body2">
                    {s}
                  </Typography>
                ))}
              </Stack>
            )}
            {recipe.note && <Alert severity="info">{recipe.note}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="error" disabled={busy} onClick={() => window.confirm(t('Delete "{name}"?', { name: recipe.name })) && void run(() => act.remove('recipe', recipe.id))}>
            {t('Delete')}
          </Button>
          <Button onClick={() => setEditing(true)}>{t('Edit')}</Button>
          {onPlan ? (
            <Button variant="contained" onClick={() => onPlan(recipe)}>
              {t('Plan it')}
            </Button>
          ) : (
            <Button onClick={onClose}>{t('Close')}</Button>
          )}
        </DialogActions>
      </Dialog>
    );
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{recipe ? t('Edit recipe') : t('New recipe')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField size="small" label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} />
          <Row>
            <TextField size="small" label={t('Adult portions')} value={portions} onChange={(e) => setPortions(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} sx={{ flex: 1 }} />
            <TextField size="small" label={t('Minutes')} value={minutes} onChange={(e) => setMinutes(e.target.value)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} sx={{ flex: 1 }} />
          </Row>
          <IngredientsEditor rows={rows} onChange={setRows} foods={foods} />
          {macros && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {t('One adult portion:')} {macros}
            </Typography>
          )}
          <TextField size="small" multiline minRows={3} label={t('Steps (one per line)')} value={steps} onChange={(e) => setSteps(e.target.value)} />
          <TextField size="small" multiline label={t('Note, e.g. for the children')} value={note} onChange={(e) => setNote(e.target.value)} />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" loading={busy} disabled={!name.trim() || !(draft.portions > 0) || !draft.ingredients.length} onClick={() => void run(() => act.saveRecipe(draft))}>
          {t('Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
