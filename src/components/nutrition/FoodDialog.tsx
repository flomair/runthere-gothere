import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useRef, useState } from 'react';
import { AddAPhotoOutlined as PhotoIcon, Barcode as BarcodeIcon, EditOutlined as EditIcon } from '../../icons';
import { t } from '../../lib/i18n';
import { CATEGORIES, type Food, type FoodCategory, type FoodDraft, lookupBarcode, macrosLookWrong, readLabel, useNutritionActions } from '../../lib/nutrition';
import { resizeImage } from '../../lib/uploads';
import Scanner from './Scanner';
import { CATEGORY, Row, parseNum } from './look';

const EMPTY: FoodDraft = { name: '', unit: 'g', per100: { kcal: NaN, protein: NaN, carbs: NaN, fat: NaN }, category: 'other', vegetarian: null, source: 'manual' };
const str = (x: number | undefined) => (x === undefined || Number.isNaN(x) ? '' : String(Math.round(x * 10) / 10).replace('.', ','));

/** New food by barcode, photo of the label or typing; or edit one. Read values are always shown for checking first. */
export default function FoodDialog({ food, onClose, onSaved }: { food?: Food; onClose: () => void; onSaved?: (f: Food) => void }) {
  const [draft, setDraft] = useState<{ food: FoodDraft; note?: string } | null>(food ? { food } : null);
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Kept when a product is not in the database, so the photo entry gets the code. */
  const [code, setCode] = useState<string>();
  const file = useRef<HTMLInputElement>(null);

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^\d{3}: /, '') : String(e));
    } finally {
      setBusy(false);
    }
  };
  const onCode = (c: string) =>
    run(async () => {
      setScan(false);
      setCode(c);
      const r = await lookupBarcode(c);
      setDraft({ food: r.food, note: r.known ? t('You already have this product.') : t('From Open Food Facts, entered by volunteers. Please compare it with the label.') });
    });
  const onPhoto = (f: File) =>
    run(async () => {
      const r = await readLabel(await resizeImage(f, 1600, 0.85));
      setDraft({ food: { ...r, barcode: r.barcode ?? code }, note: t('Read from your photo. Please compare it with the label.') });
    });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{food ? t('Edit food') : t('New food')}</DialogTitle>
      {draft ? (
        <FoodForm key={draft.food.barcode ?? draft.food.id ?? 'new'} initial={draft.food} note={draft.note} onCancel={onClose} onSaved={(f) => (onSaved?.(f), onClose())} />
      ) : (
        <>
          <DialogContent>
            <Stack spacing={1.5}>
              {error && <Alert severity="warning">{t(error)}</Alert>}
              {scan ? (
                <Scanner onCode={(c) => void onCode(c)} busy={busy} />
              ) : (
                <>
                  <Button variant="contained" size="large" startIcon={<BarcodeIcon />} loading={busy} onClick={() => setScan(true)}>
                    {t('Scan barcode or QR code')}
                  </Button>
                  <Button variant="outlined" size="large" startIcon={<PhotoIcon />} disabled={busy} onClick={() => file.current?.click()}>
                    {t('Photo of the nutrition table')}
                  </Button>
                  <Button size="large" startIcon={<EditIcon />} disabled={busy} onClick={() => setDraft({ food: { ...EMPTY, barcode: code } })}>
                    {t('Type it in')}
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    {t('The photo goes to Anthropic with your own API key to be read and is not stored. You can also send it to Claude in the chat and have it saved here.')}
                  </Typography>
                </>
              )}
              <Box component="input" type="file" accept="image/*" capture="environment" ref={file} sx={{ display: 'none' }} onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void onPhoto(f);
              }} />
            </Stack>
          </DialogContent>
          <DialogActions>
            {scan && <Button onClick={() => setScan(false)}>{t('Back')}</Button>}
            <Button onClick={onClose}>{t('Cancel')}</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

function FoodForm({ initial, note, onCancel, onSaved }: { initial: FoodDraft; note?: string; onCancel: () => void; onSaved: (f: Food) => void }) {
  const act = useNutritionActions();
  const [name, setName] = useState(initial.name);
  const [brand, setBrand] = useState(initial.brand ?? '');
  const [unit, setUnit] = useState(initial.unit);
  const [category, setCategory] = useState(initial.category);
  const [veg, setVeg] = useState(initial.vegetarian === null ? '' : initial.vegetarian ? 'yes' : 'no');
  const [v, setV] = useState({ kcal: str(initial.per100.kcal), protein: str(initial.per100.protein), carbs: str(initial.per100.carbs), fat: str(initial.per100.fat), piece: str(initial.pieceG) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const per100 = { kcal: parseNum(v.kcal), protein: parseNum(v.protein), carbs: parseNum(v.carbs), fat: parseNum(v.fat) };
  const complete = Object.values(per100).every((x) => Number.isFinite(x));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await act.saveFood({ ...initial, name, brand: brand || undefined, unit, category, vegetarian: veg === '' ? null : veg === 'yes', per100, pieceG: v.piece ? parseNum(v.piece) : undefined }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const field = (k: keyof typeof v, label: string) => (
    <TextField size="small" label={label} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} slotProps={{ htmlInput: { inputMode: 'decimal' } }} sx={{ flex: 1, minWidth: 0 }} />
  );
  return (
    <>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {note && <Alert severity="info">{note}</Alert>}
          <TextField size="small" label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField size="small" label={t('Brand (optional)')} value={brand} onChange={(e) => setBrand(e.target.value)} />
          <Typography variant="subtitle2">{t('Per 100 {unit}', { unit })}</Typography>
          <Row>
            {field('kcal', 'kcal')}
            {field('protein', `${t('Protein')} (g)`)}
          </Row>
          <Row>
            {field('carbs', `${t('Carbs')} (g)`)}
            {field('fat', `${t('Fat')} (g)`)}
          </Row>
          {complete && macrosLookWrong(per100) && <Alert severity="warning">{t('Calories and nutrients do not match. Check for kJ instead of kcal or a misread number.')}</Alert>}
          <Row>
            <TextField size="small" select label={t('Unit')} value={unit} onChange={(e) => setUnit(e.target.value as 'g' | 'ml')} sx={{ flex: 1 }}>
              <MenuItem value="g">g</MenuItem>
              <MenuItem value="ml">ml</MenuItem>
            </TextField>
            {field('piece', t('One piece ({unit}, optional)', { unit }))}
          </Row>
          <Row>
            <TextField size="small" select label={t('Shelf')} value={category} onChange={(e) => setCategory(e.target.value as FoodCategory)} sx={{ flex: 1, minWidth: 0 }}>
              {CATEGORIES.map((c) => (
                <MenuItem key={c} value={c}>
                  {t(CATEGORY[c])}
                </MenuItem>
              ))}
            </TextField>
            <TextField size="small" select label={t('Vegetarian')} value={veg} onChange={(e) => setVeg(e.target.value)} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 0 }}>
              <MenuItem value="">{t('Unknown')}</MenuItem>
              <MenuItem value="yes">{t('Yes')}</MenuItem>
              <MenuItem value="no">{t('No')}</MenuItem>
            </TextField>
          </Row>
          {veg === 'no' && <Alert severity="warning">{t('Not vegetarian: check the ingredients.')}</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{t('Cancel')}</Button>
        <Button variant="contained" onClick={save} loading={busy} disabled={!name.trim() || !complete}>
          {t('Save')}
        </Button>
      </DialogActions>
    </>
  );
}
