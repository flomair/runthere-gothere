import { Badge, Box, ButtonBase, Typography } from '@mui/material';
import type { ReactElement } from 'react';
import { CalendarMonthOutlined as TodayIcon, FitnessCenter as TrainingIcon, FlagOutlined as GoalsIcon, Restaurant as NutritionIcon } from '../icons';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { C } from '../theme';
import { usePlayCount } from './PlayStrip';

export type TopTab = 'today' | 'training' | 'nutrition' | 'goals';

const TABS: { value: TopTab; path: string; label: string; icon: ReactElement }[] = [
  { value: 'today', path: '/today', label: 'Today', icon: <TodayIcon /> },
  { value: 'training', path: '/training', label: 'Training', icon: <TrainingIcon /> },
  { value: 'nutrition', path: '/nutrition', label: 'Nutrition', icon: <NutritionIcon /> },
  { value: 'goals', path: '/goals', label: 'Goals', icon: <GoalsIcon /> },
];

/** Room a page (and its snackbars) must leave at the bottom so the bar covers nothing. */
export const BOTTOM_NAV_SPACE = 'calc(92px + env(safe-area-inset-bottom))';

/** The app's main areas: a flat bar at the foot of every page. Tapping the current tab goes back to its start, or to the top. */
export default function BottomNav({ value }: { value: TopTab | null }) {
  const gifts = usePlayCount();
  return (
    <Box
      component="nav"
      aria-label={t('Main navigation')}
      className="no-print"
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        pb: 'env(safe-area-inset-bottom)',
        // above the page and the header, below sheets and dialogs
        zIndex: 1150,
        display: 'flex',
        justifyContent: 'center',
        borderTop: '3px solid var(--rtgt-ink)',
        bgcolor: 'background.default',
      }}
    >
      {TABS.map((x) => {
        const on = x.value === value;
        return (
          <ButtonBase
            key={x.value}
            className={on ? 'Mui-selected' : undefined}
            aria-current={on ? 'page' : undefined}
            onClick={() => (on && ['', '#/', `#${x.path}`].includes(window.location.hash) ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate(x.path))}
            sx={{
              flex: 1,
              maxWidth: 200,
              minWidth: 0,
              height: 66,
              flexDirection: 'column',
              gap: 0.5,
              color: on ? 'primary.contrastText' : 'text.primary',
              bgcolor: on ? 'primary.main' : 'transparent',
              boxShadow: on ? `inset 0 5px 0 ${C.accent}` : 'none',
              transition: 'background-color .2s ease, color .2s ease',
            }}
          >
            <Badge color="error" badgeContent={x.value === 'goals' ? gifts : 0}>
              {x.icon}
            </Badge>
            <Typography component="span" noWrap sx={{ fontSize: '0.82rem', fontWeight: on ? 700 : 600, lineHeight: 1, maxWidth: '100%' }}>
              {t(x.label)}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
