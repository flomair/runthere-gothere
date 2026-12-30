import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import type { IScannerControls } from '@zxing/browser';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../lib/i18n';
import { parseBarcode } from '../../lib/nutrition';
import { Row } from './look';

/** Live camera scan for product barcodes and GS1 QR codes, with typing as a fallback. */
export default function Scanner({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onCode);
  found.current = onCode;
  const [hint, setHint] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    let off = false;
    let controls: IScannerControls | undefined;
    void (async () => {
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
        const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.QR_CODE]]]);
        if (off || !video.current) return;
        const c = await new BrowserMultiFormatReader(hints).decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1280 } } }, video.current, (r) => {
          if (!r || off) return;
          const code = parseBarcode(r.getText());
          if (!code) return setHint(t('This QR code has no product number. Use the barcode with the digits below it.'));
          off = true;
          controls?.stop();
          found.current(code);
        });
        controls = c;
        if (off) c.stop();
      } catch {
        if (!off) setHint(t('The camera is not available. Type the digits below the barcode instead.'));
      }
    })();
    return () => {
      off = true;
      controls?.stop();
    };
  }, []);
  const code = parseBarcode(typed);
  return (
    <Stack spacing={1.5}>
      <Box component="video" ref={video} muted playsInline sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 3, bgcolor: '#000' }} />
      <Typography variant="body2" color="text.secondary">
        {t('Hold the barcode in front of the camera.')}
      </Typography>
      {hint && <Alert severity="info">{hint}</Alert>}
      <Row>
        <TextField size="small" label={t('Barcode digits')} value={typed} onChange={(e) => setTyped(e.target.value)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} sx={{ flexGrow: 1 }} />
        <Button variant="outlined" disabled={!code} loading={busy} onClick={() => code && onCode(code)}>
          {t('Look up')}
        </Button>
      </Row>
    </Stack>
  );
}
