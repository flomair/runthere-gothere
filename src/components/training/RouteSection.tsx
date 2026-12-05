import { Alert, Box, Button, ButtonBase, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Link, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { decodePolyline } from '../../../shared/geo';
import { Close as CloseIcon, OpenInNew } from '../../icons';
import { connectStrava } from '../../lib/api';
import { t } from '../../lib/i18n';
import { type SessionRoute, type StravaRoute, type TrainingSession, useStravaRoutes } from '../../lib/training';
import MiniMap from '../MiniMap';
import { kmText } from './look';

const stravaUrl = (id: string) => `https://www.strava.com/routes/${id}`;

/** The route of a run: map, name, distance; pick one of the saved Strava routes. */
export default function RouteSection({ s, onPick }: { s: TrainingSession; onPick: (route: { id: string } | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography variant="overline" color="text.secondary">
        {t('Route')}
      </Typography>
      {s.route ? (
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 3, overflow: 'hidden' }}>
          <RouteMap polyline={s.route.polyline} height={150} />
          <Box sx={{ p: 1.5 }}>
            <Typography sx={{ fontWeight: 800 }}>{s.route.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {routeMeta(s.route)}
              {s.km && Math.abs(s.route.km - s.km) > Math.max(0.5, s.km * 0.1) ? ` · ${t('planned: {km}', { km: kmText(s.km) })}` : ''}
            </Typography>
            <Stack direction="row" sx={{ gap: 1, mt: 1, flexWrap: 'wrap' }}>
              <Button size="small" variant="outlined" endIcon={<OpenInNew />} href={stravaUrl(s.route.id)} target="_blank" rel="noopener">
                {t('Open in Strava')}
              </Button>
              <Button size="small" onClick={() => setOpen(true)}>
                {t('Change')}
              </Button>
              <Button size="small" color="inherit" onClick={() => onPick(null)}>
                {t('Remove')}
              </Button>
            </Stack>
          </Box>
        </Box>
      ) : (
        <Button variant="outlined" fullWidth onClick={() => setOpen(true)} sx={{ borderStyle: 'dashed', py: 1.5 }}>
          {t('Choose a route from Strava')}
        </Button>
      )}
      <RoutePicker
        open={open}
        km={s.km}
        current={s.route?.id}
        onClose={() => setOpen(false)}
        onPick={(r) => {
          setOpen(false);
          onPick({ id: r.id });
        }}
      />
    </Box>
  );
}

const routeMeta = (r: Pick<SessionRoute, 'km' | 'elevationM'>) => `${kmText(r.km)} · ${r.elevationM} ${t('m elevation')}`;

function RouteMap({ polyline, height }: { polyline: string; height: number }) {
  const pts = useMemo(() => (polyline ? decodePolyline(polyline) : []), [polyline]);
  if (pts.length < 2) return <Box sx={{ height, bgcolor: 'action.hover' }} />;
  return <MiniMap points={pts} doneM={0} height={height} />;
}

function RoutePicker({ open, km, current, onClose, onPick }: { open: boolean; km?: number; current?: string; onClose: () => void; onPick: (r: StravaRoute) => void }) {
  const { data, isLoading, error } = useStravaRoutes(open);
  const fit = (r: StravaRoute) => (km ? Math.abs(r.km - km) : 0);
  const routes = [...(data?.routes ?? [])].sort((a, b) => Number(b.type === 2) - Number(a.type === 2) || fit(a) - fit(b));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flexGrow: 1 }}>
          {t('Your Strava routes')}
          {km ? (
            <Typography variant="body2" color="text.secondary">
              {t('Closest to {km} first', { km: kmText(km) })}
            </Typography>
          ) : null}
        </Box>
        <IconButton onClick={onClose} aria-label={t('Close')}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', my: 4 }} />}
        {error && <Alert severity="error">{error.message}</Alert>}
        {data && data.privateAccess !== true && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {t('Private routes only show after you reconnect Strava once and allow access to private data.')}
            <Button size="small" variant="outlined" color="inherit" onClick={() => void connectStrava()} sx={{ display: 'block', mt: 1 }}>
              {t('Reconnect')}
            </Button>
          </Alert>
        )}
        {data && routes.length === 0 && <Typography color="text.secondary">{t('No saved routes found on Strava.')}</Typography>}
        <Stack spacing={1}>
          {routes.map((r) => {
            const good = km ? fit(r) <= Math.max(0.5, km * 0.1) : false;
            return (
              <ButtonBase key={r.id} onClick={() => onPick(r)} sx={{ justifyContent: 'flex-start', textAlign: 'left', border: 2, borderColor: r.id === current ? 'primary.main' : 'divider', borderRadius: 3, overflow: 'hidden' }}>
                <Box sx={{ width: 96, flexShrink: 0, alignSelf: 'stretch' }}>
                  <RouteMap polyline={r.polyline} height={76} />
                </Box>
                <Box sx={{ p: 1.25, minWidth: 0, flexGrow: 1 }}>
                  <Typography sx={{ fontWeight: 700 }} noWrap>
                    {r.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {routeMeta(r)}
                  </Typography>
                  <Stack direction="row" sx={{ gap: 0.5, mt: 0.5 }}>
                    {good && <Chip size="small" color="success" label={t('Fits the distance')} />}
                    {r.type === 1 && <Chip size="small" label={t('Ride')} />}
                    {r.private && <Chip size="small" variant="outlined" label={t('Private')} />}
                  </Stack>
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
        {routes.length > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
            {t('New routes: create them in Strava, then they show up here.')}{' '}
            <Link href="https://www.strava.com/maps/create" target="_blank" rel="noopener">
              strava.com/maps
            </Link>
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
