import { Alert, Button, TextField } from '@mui/material';
import { useState } from 'react';
import { todayIso } from '../lib/format';
import { type WeightEntry, useGoalActions } from '../lib/goals';
import { t } from '../lib/i18n';
import { n1, parseNum } from './nutrition/look';

/** Today's weight: one field, saved per day (a second value replaces the first). */
export default function WeighIn({ weights }: { weights: WeightEntry[] }) {
  const today = todayIso();
  const act = useGoalActions();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const entry = weights.find((w) => w.id === today);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await act.logWeight(today, parseNum(value));
      setValue('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <TextField
        fullWidth
        size="small"
        label={entry ? t('Today: {kg}', { kg: `${n1(entry.kg)} kg` }) : t('Weight today (kg)')}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        slotProps={{
          htmlInput: { inputMode: 'decimal' },
          input: {
            sx: { pr: 0.5 },
            endAdornment: (
              <Button size="small" loading={busy} disabled={!(parseNum(value) > 0)} onClick={() => void save()}>
                {t('Save')}
              </Button>
            ),
          },
        }}
      />
      {error && <Alert severity="error">{error}</Alert>}
    </>
  );
}
