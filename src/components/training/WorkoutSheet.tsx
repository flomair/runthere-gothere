import { Alert, Box, Button, Checkbox, Collapse, Dialog, IconButton, InputAdornment, Link, ListItemText, Menu, MenuItem, Stack, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';
import { GUIDES, videoSearchUrl } from '../../../shared/exercise-guides';
import { useEffect, useState } from 'react';
import { Check as CheckIcon, Close as CloseIcon, ExpandMore, OpenInNew, Replay as UndoIcon, SkipNext as SkipIcon, SwapHoriz as MoveIcon } from '../../icons';
import { formatDate, formatDuration, formatPace } from '../../lib/format';
import { t, useLang } from '../../lib/i18n';
import type { Exercise, SessionPatch, TrainingSession } from '../../lib/training';
import { DISPLAY } from '../../theme';
import RouteSection from './RouteSection';
import WorkoutChart from './WorkoutChart';
import { KIND_ICON, LOOK, ZONE, blockTitle, kmText, mainIntensity, paceText, restText, sessionMeta, tx } from './look';

/** A session in full: what to do, at which pace, and done / skip / move. */
export default function WorkoutSheet({ s, days, ref10kS, onClose, onChange }: { s: TrainingSession | null; days: string[]; ref10kS?: number; onClose: () => void; onChange: (s: TrainingSession, p: SessionPatch) => void }) {
  const theme = useTheme();
  const full = useMediaQuery(theme.breakpoints.down('sm'));
  return (
    <Dialog open={!!s} onClose={onClose} fullScreen={full} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { overflow: 'hidden' } } }}>
      {s && <Sheet s={s} days={days} ref10kS={ref10kS} onClose={onClose} onChange={(p) => onChange(s, p)} />}
    </Dialog>
  );
}

function Sheet({ s, days, ref10kS, onClose, onChange }: { s: TrainingSession; days: string[]; ref10kS?: number; onClose: () => void; onChange: (p: SessionPatch) => void }) {
  const look = LOOK[s.type];
  const Icon = KIND_ICON[s.kind];
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const manual = s.status !== 'planned' && !(s.status === 'done' && s.actual);
  const total = s.exercises?.length ?? 0;
  const main = mainIntensity(s);
  const mainPace = main ? paceText(main, ref10kS) : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: { sm: '88vh' } }}>
      <Box sx={{ bgcolor: look.color, color: look.on, px: 2.5, pt: 1.5, pb: 2.5, position: 'relative' }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexGrow: 1, opacity: 0.9 }}>
            <Icon fontSize="small" />
            <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>
              {t(look.label)} · {formatDate(s.date, { weekday: 'long', day: 'numeric', month: 'short' })}
              {s.custom ? ` · ${t('adjusted')}` : ''}
            </Typography>
          </Stack>
          <IconButton onClick={onClose} sx={{ color: 'inherit' }} aria-label={t('Close')}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '2.32rem', lineHeight: 1.15 }}>
          {tx(s.title)}
        </Typography>
        <Typography sx={{ mt: 0.5, fontWeight: 600, opacity: 0.92 }}>{sessionMeta(s, ref10kS)}</Typography>
        {s.status !== 'planned' && (
          <Box sx={{ position: 'absolute', right: 20, bottom: -18, bgcolor: s.status === 'done' ? 'success.main' : 'grey.600', color: '#fff', borderRadius: 99, px: 1.5, py: 0.5, display: 'flex', alignItems: 'center', gap: 0.5, boxShadow: 2 }}>
            {s.status === 'done' ? <CheckIcon fontSize="small" /> : <SkipIcon fontSize="small" />}
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {s.status === 'done' ? t('Session done') : t('Skipped')}
            </Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ flexGrow: 1, overflowY: 'auto', px: 2.5, py: 2.5 }}>
        {s.feedback && (
          <Box sx={{ border: 2, borderColor: 'primary.main', borderRadius: 1, p: 1.5, mb: 2.5 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 600 }}>
              {t('Feedback from your coach')}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
              {s.feedback}
            </Typography>
          </Box>
        )}
        {s.blocks && (
          <>
            <Stack direction="row" sx={{ gap: 1, mb: 2 }}>
              <Stat label={t('Distance')} value={kmText(s.km ?? 0)} />
              <Stat label={t('Time')} value={sessionMeta(s, ref10kS).split(' · ')[1] ?? '–'} />
              {main && <Stat label={t('Target pace')} value={mainPace ? mainPace.replace(/ \/.*/, '') : t(ZONE[main].label)} />}
            </Stack>
            <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5, mb: 2.5 }}>
              <WorkoutChart blocks={s.blocks} ref10kS={ref10kS} />
            </Box>
            {(s.kind === 'run' || s.kind === 'race') && <RouteSection s={s} onPick={(route) => onChange({ route })} />}
            <Typography variant="overline" color="text.secondary">
              {t('Steps')}
            </Typography>
            <Stack sx={{ mb: 2 }}>
              {s.blocks.map((b, i) => {
                const pace = paceText(b.work.intensity, ref10kS);
                const rest = restText(b);
                return (
                  <Stack key={i} direction="row" sx={{ gap: 1.5, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
                    <Box sx={{ width: 6, borderRadius: 1, bgcolor: ZONE[b.work.intensity].color, flexShrink: 0 }} />
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography sx={{ fontWeight: 600 }}>{blockTitle(b)}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t(ZONE[b.work.intensity].label)}
                        {pace ? ` · ${pace}` : ''}
                      </Typography>
                      {rest && <Typography variant="body2" color="text.secondary">{rest}</Typography>}
                    </Box>
                  </Stack>
                );
              })}
            </Stack>
            {!ref10kS && s.kind === 'run' && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {t('Add your 10k time to the plan to see target paces.')}
              </Alert>
            )}
          </>
        )}

        {s.actual && (
          <Box sx={{ border: 2, borderColor: 'success.main', borderRadius: 1, p: 1.5, mb: 2 }}>
            <Typography variant="overline" sx={{ color: 'success.main', fontWeight: 600 }}>
              {t('Your run on Strava')}
            </Typography>
            <Stack direction="row" sx={{ gap: 1 }}>
              <Stat label={t('Distance')} value={kmText(s.actual.km)} />
              <Stat label={t('Time')} value={formatDuration(s.actual.movingTimeS)} />
              <Stat label={t('Pace')} value={s.actual.km ? formatPace(s.actual.movingTimeS / s.actual.km).replace(/ \/.*/, '') : '–'} />
            </Stack>
          </Box>
        )}

        {s.details.length > 0 && (
          <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5, mb: 2 }}>
            <Typography variant="overline" color="text.secondary">
              {t('Coach notes')}
            </Typography>
            {s.details.map((d, i) => (
              <Typography key={i} variant="body2" sx={{ mt: i ? 0.5 : 0 }}>
                {tx(d)}
              </Typography>
            ))}
          </Box>
        )}

        {s.exercises && (
          <>
            <Typography variant="overline" color="text.secondary">
              {t('{done} of {total} exercises', { done: s.doneExercises.length, total })}
            </Typography>
            {s.exercises.map((e) => (
              <ExerciseRow
                key={e.id}
                e={e}
                done={s.doneExercises.includes(e.id)}
                kg={s.weights[e.id]}
                onToggle={(v) => onChange({ done: v ? [...s.doneExercises, e.id] : s.doneExercises.filter((x) => x !== e.id) })}
                onKg={(v) => onChange({ weights: { ...s.weights, [e.id]: v } })}
              />
            ))}
          </>
        )}
      </Box>

      <Stack sx={{ gap: 0.5, p: 2, pb: 'max(16px, env(safe-area-inset-bottom))', borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        {s.status === 'planned' ? (
          <Button variant="contained" size="large" fullWidth startIcon={<CheckIcon />} onClick={() => onChange(total ? { done: s.exercises!.map((e) => e.id) } : { status: 'done' })}>
            {t('Mark done')}
          </Button>
        ) : manual ? (
          <Button variant="outlined" size="large" fullWidth startIcon={<UndoIcon />} onClick={() => onChange(total ? { status: null, done: [] } : { status: null })}>
            {t('Undo')}
          </Button>
        ) : null}
        <Stack direction="row" sx={{ gap: 1 }}>
          {s.status === 'planned' && (
            <Button startIcon={<SkipIcon />} onClick={() => onChange({ status: 'skipped' })} sx={{ flex: 1 }}>
              {t('Skip')}
            </Button>
          )}
          {s.kind !== 'race' && (
            <Button startIcon={<MoveIcon />} onClick={(e) => setAnchor(e.currentTarget)} sx={{ flex: 1 }}>
              {t('Move')}
            </Button>
          )}
        </Stack>
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          {days
            .filter((d) => d !== s.date)
            .map((d) => (
              <MenuItem
                key={d}
                onClick={() => {
                  setAnchor(null);
                  onChange({ date: d === (s.movedFrom ?? s.date) ? null : d });
                }}
              >
                <ListItemText primary={formatDate(d, { weekday: 'long', day: 'numeric', month: 'short' })} secondary={d === s.movedFrom ? t('planned day') : undefined} />
              </MenuItem>
            ))}
        </Menu>
      </Stack>
    </Box>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.52rem', lineHeight: 1.2 }} noWrap>
        {value}
      </Typography>
    </Box>
  );
}

function ExerciseRow({ e, done, kg, onToggle, onKg }: { e: Exercise; done: boolean; kg?: number; onToggle: (v: boolean) => void; onKg: (v: number) => void }) {
  const [val, setVal] = useState(kg ? String(kg) : '');
  const [open, setOpen] = useState(false);
  const lang = useLang();
  useEffect(() => setVal(kg ? String(kg) : ''), [kg]);
  const reps = tx(e.reps);
  const g = GUIDES[e.id]?.[lang];
  const steps = e.steps ?? g?.steps;
  const mistakes = e.mistakes ?? g?.mistakes;
  const video = e.video ?? (g ? videoSearchUrl(g.video) : e.steps ? null : videoSearchUrl(t(e.name)));
  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 0.5, py: 1, borderBottom: 1, borderColor: 'divider' }}>
      <Checkbox checked={done} onChange={(_, v) => onToggle(v)} sx={{ mt: -0.5 }} slotProps={{ input: { 'aria-label': t(e.name) } }} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, textDecoration: done ? 'line-through' : 'none' }}>{t(e.name)}</Typography>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {e.sets > 1 ? `${e.sets} × ${reps}` : reps}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {t(e.cue)}
        </Typography>
        {(steps || video) && (
          <Button size="small" onClick={() => setOpen((v) => !v)} endIcon={<ExpandMore sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />} sx={{ px: 0, minWidth: 0, mt: 0.25 }}>
            {open ? t('Hide guide') : t('How to do it')}
          </Button>
        )}
        <Collapse in={open} unmountOnExit>
          <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5, mt: 0.5 }}>
            {steps && (
              <Box component="ol" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.75 } }}>
                {steps.map((x, i) => (
                  <Typography key={i} component="li" variant="body2">
                    {x}
                  </Typography>
                ))}
              </Box>
            )}
            {mistakes && mistakes.length > 0 && (
              <>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, mt: 1 }}>
                  {t('Watch out for')}
                </Typography>
                {mistakes.map((x, i) => (
                  <Typography key={i} variant="body2" color="text.secondary">
                    – {x}
                  </Typography>
                ))}
              </>
            )}
            {video && (
              <Link href={video} target="_blank" rel="noopener" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 1, fontWeight: 600 }}>
                {e.video ? t('Watch the video') : t('Find videos on YouTube')} <OpenInNew sx={{ fontSize: 14 }} />
              </Link>
            )}
          </Box>
        </Collapse>
      </Box>
      {e.weighted && (
        <TextField
          size="small"
          type="number"
          value={val}
          onChange={(ev) => setVal(ev.target.value)}
          onBlur={() => {
            const n = Number(val.replace(',', '.'));
            if (Number.isFinite(n) && n >= 0 && n <= 200 && n !== (kg ?? 0)) onKg(n);
          }}
          sx={{ width: 92, flexShrink: 0 }}
          slotProps={{ input: { endAdornment: <InputAdornment position="end">kg</InputAdornment> }, htmlInput: { min: 0, max: 200, step: 0.5, inputMode: 'decimal', 'aria-label': t('Weight in kg') } }}
        />
      )}
    </Stack>
  );
}
