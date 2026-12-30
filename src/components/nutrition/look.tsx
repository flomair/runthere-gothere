import { Stack } from '@mui/material';
import type { ReactNode } from 'react';
import { locale, t } from '../../lib/i18n';
import type { DayKind, FoodCategory, Macros, Slot } from '../../lib/nutrition';

export const SLOT: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };
export const CATEGORY: Record<FoodCategory, string> = { produce: 'Fruit & vegetables', dairy: 'Dairy & eggs', chilled: 'Chilled', bread: 'Bread', dry: 'Pantry', canned: 'Cans & jars', frozen: 'Frozen', other: 'Other' };
export const DAY_KIND: Record<DayKind, string> = { rest: 'No run', run: 'Run', long: 'Long run' };

export const n0 = (x: number) => Math.round(x).toLocaleString(locale());
export const n1 = (x: number) => x.toLocaleString(locale(), { maximumFractionDigits: 1 });
/** "1,25" or "1.25" to a number; empty or invalid is NaN. */
export const parseNum = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : NaN);
export const amountText = (a: number, unit: string) => (a >= 1000 ? `${n1(a / 1000)} ${unit === 'ml' ? 'l' : 'kg'}` : `${n0(a)} ${unit}`);
export const macroLine = (m: Macros) => t('{kcal} kcal · {p} g protein · {c} g carbs · {f} g fat', { kcal: n0(m.kcal), p: n0(m.protein), c: n0(m.carbs), f: n0(m.fat) });

export const Row = ({ children }: { children: ReactNode }) => (
  <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
    {children}
  </Stack>
);
