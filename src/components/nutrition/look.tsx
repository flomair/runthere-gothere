import { Box, Stack, Typography } from '@mui/material';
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

/** A label with value and a bar: planned as a light bar, eaten as a solid one. */
export function TargetBar({ label, eaten, planned, target, unit, color }: { label: string; eaten: number; planned: number; target: number; unit: string; color: string }) {
  const w = (x: number) => `${Math.min(100, target > 0 ? (x / target) * 100 : 0)}%`;
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, flexGrow: 1 }}>
          {label}
        </Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <b>{n0(planned)}</b> {t('of {n}', { n: `${n0(target)} ${unit}` })}
        </Typography>
      </Stack>
      <Box sx={{ position: 'relative', height: 8, borderRadius: 99, bgcolor: 'action.selected', overflow: 'hidden', mt: 0.5 }}>
        <Box sx={{ position: 'absolute', inset: 0, width: w(planned), bgcolor: color, opacity: 0.35 }} />
        <Box sx={{ position: 'absolute', inset: 0, width: w(eaten), bgcolor: color }} />
      </Box>
    </Box>
  );
}

export const Row = ({ children }: { children: ReactNode }) => (
  <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
    {children}
  </Stack>
);
