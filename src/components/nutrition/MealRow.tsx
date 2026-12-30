import { ButtonBase, IconButton, Stack, Typography } from '@mui/material';
import { Check as CheckIcon } from '../../icons';
import { t } from '../../lib/i18n';
import type { FoodMap, Macros, Meal, Recipe } from '../../lib/nutrition';
import { C } from '../../theme';
import { n0 } from './look';

/** A planned meal: name and what the owner gets, a tick once it is eaten. */
export default function MealRow({ m, macros, foods, recipes, label, onOpen, onToggle }: { m: Meal; macros: Macros; foods: FoodMap; recipes: Map<string, Recipe>; label?: string; onOpen: () => void; onToggle: () => void }) {
  const name = m.recipeId ? (recipes.get(m.recipeId)?.name ?? t('Deleted recipe')) : (m.items ?? []).map((i) => foods.get(i.foodId)?.name ?? t('Deleted food')).join(', ');
  return (
    <Stack direction="row" sx={{ alignItems: 'center', borderTop: 1, borderColor: 'divider' }}>
      <ButtonBase onClick={onOpen} sx={{ flexGrow: 1, minWidth: 0, display: 'block', textAlign: 'left', py: 1.25 }}>
        <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {label ? `${label} · ` : ''}
          {n0(macros.kcal)} kcal · {t('{n} g protein', { n: n0(macros.protein) })}
          {m.leftover ? ` · ${t('Leftovers')}` : ''}
        </Typography>
      </ButtonBase>
      <IconButton
        onClick={onToggle}
        aria-label={m.eaten ? t('Undo') : t('Mark eaten')}
        sx={{ ml: 1, width: 40, height: 40, border: 2, borderColor: m.eaten ? C.accent : C.ink, bgcolor: m.eaten ? C.accent : 'transparent', color: m.eaten ? C.onAccent : 'transparent', '&:hover': { bgcolor: m.eaten ? C.accent : 'action.hover' } }}
      >
        <CheckIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}
