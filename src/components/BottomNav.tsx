import { Badge, Box, ButtonBase, Typography } from '@mui/material';
import type { ReactElement } from 'react';
import { CardGiftcardOutlined as GiftIcon, FitnessCenter as TrainingIcon, MapOutlined as MapIcon, Restaurant as NutritionIcon } from '../icons';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { usePlayCount } from './PlayStrip';

export type TopTab = 'journeys' | 'training' | 'nutrition' | 'gifts';

const TABS: { value: TopTab; path: string; label: string; icon: ReactElement }[] = [
  { value: 'journeys', path: '/', label: 'Journeys', icon: <MapIcon /> },
  { value: 'training', path: '/training', label: 'Training', icon: <TrainingIcon /> },
  { value: 'nutrition', path: '/nutrition', label: 'Nutrition', icon: <NutritionIcon /> },
  { value: 'gifts', path: '/play', label: 'Gifts', icon: <GiftIcon /> },
];

/** Room a page (and its snackbars) must leave at the bottom so the bar covers nothing. */
export const BOTTOM_NAV_SPACE = 'calc(92px + env(safe-area-inset-bottom))';

/** The app's main areas: a floating bar at the foot of every page. Tapping the current tab goes back to its start, or to the top. */
export default function BottomNav({ value }: { value: TopTab | null }) {
  const gifts = usePlayCount();
  return (
    <Box
      component="nav"
      aria-label={t('Main navigation')}
      className="no-print"
      sx={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 'max(10px, env(safe-area-inset-bottom))',
        mx: 'auto',
        maxWidth: 440,
        // above the page and the header, below sheets and dialogs
        zIndex: 1150,
        display: 'flex',
        gap: 0.5,
        p: 0.5,
        borderRadius: '32px',
        border: 1,
        borderColor: 'divider',
        backdropFilter: 'saturate(180%) blur(20px)',
        bgcolor: 'color-mix(in srgb, var(--mui-palette-background-paper) 84%, transparent)',
        boxShadow: '0 12px 32px -12px rgba(0,0,0,0.35)',
      }}
    >
      {TABS.map((x) => {
        const on = x.value === value;
        return (
          <ButtonBase
            key={x.value}
            className={on ? 'Mui-selected' : undefined}
            aria-current={on ? 'page' : undefined}
            onClick={() => (window.location.hash === `#${x.path}` ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate(x.path))}
            sx={{
              flex: 1,
              minWidth: 0,
              height: 56,
              flexDirection: 'column',
              gap: 0.5,
              borderRadius: '28px',
              color: on ? 'var(--rtgt-you-text)' : 'text.secondary',
              bgcolor: on ? 'rgb(91 91 240 / 13%)' : 'transparent',
              transition: 'background-color .2s ease, color .2s ease',
            }}
          >
            <Badge color="error" badgeContent={x.value === 'gifts' ? gifts : 0}>
              {x.icon}
            </Badge>
            <Typography component="span" noWrap sx={{ fontSize: '0.72rem', fontWeight: on ? 700 : 600, lineHeight: 1, maxWidth: '100%' }}>
              {t(x.label)}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
