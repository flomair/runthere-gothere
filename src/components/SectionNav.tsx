import { AutoStoriesOutlined as AutoStoriesIcon } from '../icons';
import { CardGiftcardOutlined as GiftIcon } from '../icons';
import { EmojiEventsOutlined as EmojiEventsIcon } from '../icons';
import { FormatListBulleted as ListIcon } from '../icons';
import { MapOutlined as MapIcon } from '../icons';
import { TravelExplore as TravelExploreIcon } from '../icons';
import { Badge, Box, Tab, Tabs } from '@mui/material';
import { t } from '../lib/i18n';

export type Section = 'overview' | 'explore' | 'gifts' | 'goals' | 'log';

const ITEMS: { value: Section; label: string; icon: React.ReactElement }[] = [
  { value: 'overview', label: 'Overview', icon: <MapIcon /> },
  { value: 'explore', label: 'Explore', icon: <TravelExploreIcon /> },
  { value: 'gifts', label: 'Gifts', icon: <GiftIcon /> },
  { value: 'goals', label: 'Goals', icon: <EmojiEventsIcon /> },
  { value: 'log', label: 'Log', icon: <ListIcon /> },
];

/** Sections of a journey: sticky tabs under the header (the foot of the page belongs to the app's main navigation). */
export default function SectionNav({ value, onChange, onDiary, unseen, gifts = 0 }: { value: Section; onChange: (s: Section) => void; onDiary: () => void; unseen: number; gifts?: number }) {
  const icon = (it: (typeof ITEMS)[number]) =>
    it.value === 'gifts' ? (
      <Badge color="secondary" badgeContent={gifts} invisible={!gifts}>
        {it.icon}
      </Badge>
    ) : (
      it.icon
    );
  return (
      <Box
        sx={{
          position: 'sticky',
          top: { xs: 'calc(56px + env(safe-area-inset-top))', sm: 'calc(64px + env(safe-area-inset-top))' },
          zIndex: 1100,
          mx: -1,
          px: 1,
          py: 0.5,
          backdropFilter: 'saturate(180%) blur(12px)',
          bgcolor: 'color-mix(in srgb, var(--mui-palette-background-default) 80%, transparent)',
        }}
      >
        <Tabs value={value} onChange={(_, v) => onChange(v)} variant="scrollable">
          {ITEMS.map((it) => (
            <Tab key={it.value} value={it.value} label={t(it.label)} icon={icon(it)} iconPosition="start" />
          ))}
          <Tab
            value="diary"
            label={t('Diary')}
            iconPosition="start"
            icon={
              <Badge color="secondary" variant="dot" invisible={!unseen}>
                <AutoStoriesIcon />
              </Badge>
            }
            onClick={onDiary}
          />
        </Tabs>
      </Box>
  );
}
