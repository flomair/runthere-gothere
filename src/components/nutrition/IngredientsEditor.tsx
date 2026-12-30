import { Autocomplete, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Add as AddIcon, DeleteOutlined as DeleteIcon } from '../../icons';
import { t } from '../../lib/i18n';
import type { Food, Ingredient } from '../../lib/nutrition';
import FoodDialog from './FoodDialog';
import { Row, parseNum } from './look';

export interface IngredientRow {
  key: string;
  foodId: string | null;
  amount: string;
}
let n = 0;
export const newRow = (): IngredientRow => ({ key: `r${n++}`, foodId: null, amount: '' });
export const toRows = (l: Ingredient[]): IngredientRow[] => l.map((i) => ({ key: `r${n++}`, foodId: i.foodId, amount: String(i.amount).replace('.', ',') }));
export const fromRows = (l: IngredientRow[]): Ingredient[] => l.filter((r) => r.foodId && parseNum(r.amount) > 0).map((r) => ({ foodId: r.foodId!, amount: parseNum(r.amount) }));

export default function IngredientsEditor({ rows, onChange, foods }: { rows: IngredientRow[]; onChange: (r: IngredientRow[]) => void; foods: Food[] }) {
  const [adding, setAdding] = useState(false);
  const sorted = [...foods].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const set = (key: string, p: Partial<IngredientRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  return (
    <Stack spacing={1.25}>
      {rows.map((r) => {
        const food = foods.find((f) => f.id === r.foodId) ?? null;
        const pieces = food?.pieceG && parseNum(r.amount) > 0 ? parseNum(r.amount) / food.pieceG : null;
        return (
          <Row key={r.key}>
            <Autocomplete
              size="small"
              options={sorted}
              value={food}
              getOptionLabel={(f) => (f.brand ? `${f.name} (${f.brand})` : f.name)}
              getOptionKey={(f) => f.id}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, f) => set(r.key, { foodId: f?.id ?? null, amount: r.amount || (f?.pieceG ? String(f.pieceG) : '') })}
              renderInput={(p) => <TextField {...p} label={t('Food')} />}
              noOptionsText={t('Not found. Add it as a new food.')}
              sx={{ flexGrow: 1, minWidth: 0 }}
            />
            <TextField size="small" label={food?.unit ?? 'g'} value={r.amount} onChange={(e) => set(r.key, { amount: e.target.value })} helperText={pieces ? t('≈ {n} pcs', { n: Math.round(pieces * 10) / 10 }) : undefined} slotProps={{ htmlInput: { inputMode: 'decimal' } }} sx={{ width: 88, flexShrink: 0 }} />
            <IconButton size="small" onClick={() => onChange(rows.filter((x) => x.key !== r.key))} aria-label={t('Remove')}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Row>
        );
      })}
      <Row>
        <Button size="small" startIcon={<AddIcon />} onClick={() => onChange([...rows, newRow()])}>
          {t('Ingredient')}
        </Button>
        <Button size="small" onClick={() => setAdding(true)}>
          {t('New food')}
        </Button>
      </Row>
      <Typography variant="caption" color="text.secondary">
        {t('Raw or dry weight, as you put it in the pot.')}
      </Typography>
      {adding && <FoodDialog onClose={() => setAdding(false)} onSaved={(f) => onChange([...rows.filter((r) => r.foodId), { ...newRow(), foodId: f.id, amount: f.pieceG ? String(f.pieceG) : '' }])} />}
    </Stack>
  );
}
