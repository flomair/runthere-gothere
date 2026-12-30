import { Alert, Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Add as AddIcon, DeleteOutlined as DeleteIcon } from '../../icons';
import { t } from '../../lib/i18n';
import { type NutritionSettings, PORTION_PRESETS, useNutritionActions } from '../../lib/nutrition';
import { DAY_KIND, Row, n1, parseNum } from './look';

/** Who eats along (portion sizes) and the owner's daily targets. */
export default function SettingsForm({ initial, onSaved }: { initial?: NutritionSettings | null; onSaved?: () => void }) {
  const act = useNutritionActions();
  const [people, setPeople] = useState(() => initial?.people ?? [{ id: 'me', name: t('Me'), factor: 1 }]);
  const [v, setV] = useState(() => ({ rest: String(initial?.kcal.rest ?? ''), run: String(initial?.kcal.run ?? ''), long: String(initial?.kcal.long ?? ''), protein: String(initial?.protein ?? ''), fat: String(initial?.fat ?? '') }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setPerson = (i: number, p: { name?: string; factor?: number }) => setPeople((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await act.saveSettings({ people, kcal: { rest: parseNum(v.rest), run: parseNum(v.run), long: parseNum(v.long) }, protein: parseNum(v.protein), fat: parseNum(v.fat) });
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const field = (k: keyof typeof v, label: string) => (
    <TextField size="small" label={label} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} slotProps={{ htmlInput: { inputMode: 'numeric' } }} sx={{ flex: 1, minWidth: 0 }} />
  );
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Stack>
        <Typography variant="subtitle2">{t('Who eats along')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('Portion sizes scale the recipes and the shopping list. You can change them per meal. Children eat by appetite; the sizes only help with cooking.')}
        </Typography>
      </Stack>
      {people.map((p, i) => (
        <Row key={p.id}>
          <TextField size="small" label={i === 0 ? t('You') : t('Name')} value={p.name} onChange={(e) => setPerson(i, { name: e.target.value })} sx={{ flex: 1, minWidth: 0 }} />
          <TextField size="small" select label={t('Portion')} value={p.factor} onChange={(e) => setPerson(i, { factor: Number(e.target.value) })} sx={{ flex: 1.2, minWidth: 0 }}>
            {(PORTION_PRESETS.some((x) => x.factor === p.factor) ? PORTION_PRESETS : [...PORTION_PRESETS, { factor: p.factor, label: 'Own size' }]).map((x) => (
              <MenuItem key={x.factor} value={x.factor}>
                {n1(x.factor)} · {t(x.label)}
              </MenuItem>
            ))}
          </TextField>
          <IconButton onClick={() => setPeople((l) => l.filter((_, j) => j !== i))} disabled={i === 0} aria-label={t('Remove')}>
            <DeleteIcon />
          </IconButton>
        </Row>
      ))}
      {people.length < 10 && (
        <Button size="small" startIcon={<AddIcon />} onClick={() => setPeople((l) => [...l, { id: `p${Date.now().toString(36)}`, name: '', factor: 1 }])} sx={{ alignSelf: 'flex-start' }}>
          {t('Add person')}
        </Button>
      )}
      <Stack>
        <Typography variant="subtitle2">{t('Your daily targets')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('Only for you. The app picks the day from your training plan. Runs are included, so do not add them again.')}
        </Typography>
      </Stack>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('Calories per day (kcal)')}
      </Typography>
      <Row>
        {field('rest', t(DAY_KIND.rest))}
        {field('run', t(DAY_KIND.run))}
        {field('long', t(DAY_KIND.long))}
      </Row>
      <Row>
        {field('protein', `${t('Protein')} (g)`)}
        {field('fat', `${t('Fat')} (g)`)}
      </Row>
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="contained" onClick={save} loading={busy} sx={{ alignSelf: 'flex-start' }}>
        {t('Save')}
      </Button>
    </Stack>
  );
}
