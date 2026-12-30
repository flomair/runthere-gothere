import { Alert, Box, CircularProgress, Container, Snackbar } from '@mui/material';
import { Suspense, lazy, useEffect, useState } from 'react';
import AdminPage from './components/AdminPage';
import AppHeader from './components/AppHeader';
import BottomNav, { BOTTOM_NAV_SPACE, type TopTab } from './components/BottomNav';
import AuthGate from './components/AuthGate';
import { PageTransition } from './components/motion';
import { t, useLang } from './lib/i18n';
import { useTraining } from './lib/training';
import { journeyStore, useJourneyState } from './lib/storage';

const JourneyView = lazy(() => import('./components/JourneyView'));
const DiaryPage = lazy(() => import('./components/DiaryPage'));
const TripPage = lazy(() => import('./components/TripPage'));
const GroupView = lazy(() => import('./components/GroupView'));
const QuestsPage = lazy(() => import('./components/QuestsPage'));
const CollectionPage = lazy(() => import('./components/CollectionPage'));
const PublicView = lazy(() => import('./components/PublicView'));
const TodayPage = lazy(() => import('./components/TodayPage'));
const TrainingPage = lazy(() => import('./components/TrainingPage'));
const NutritionPage = lazy(() => import('./components/NutritionPage'));
const GoalsPage = lazy(() => import('./components/GoalsPage'));
const ConnectPage = lazy(() => import('./components/ConnectPage'));

/** Tiny hash router: #/ (today; goals without a plan), #/today, #/goals (races, weight, week, journeys), #/training, #/nutrition, #/j/<id>, #/j/<id>/diary, #/j/<id>/trip, #/g/<id> (shared journey), #/s/<token> (public), #/collection, #/play (challenges & gifts; #/quests too), #/admin. */
function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const m = /^#\/j\/([^/?]+)(?:\/(diary|trip))?/.exec(hash);
  const g = /^#\/g\/([^/?]+)/.exec(hash);
  const s = /^#\/s\/([^/?]+)/.exec(hash);
  return {
    journeyId: m ? decodeURIComponent(m[1]) : null,
    sub: (m?.[2] ?? null) as 'diary' | 'trip' | null,
    groupId: g ? decodeURIComponent(g[1]) : null,
    shareToken: s ? decodeURIComponent(s[1]) : null,
    admin: hash.startsWith('#/admin'),
    collection: hash.startsWith('#/collection'),
    quests: hash.startsWith('#/quests') || hash.startsWith('#/play'),
    today: hash.startsWith('#/today'),
    training: hash.startsWith('#/training'),
    nutrition: hash.startsWith('#/nutrition'),
    goals: hash.startsWith('#/goals'),
    home: hash === '' || hash === '#' || hash === '#/' || hash.startsWith('#/?'),
    connect: hash.startsWith('#/connect'),
  };
}

function useFlash() {
  const [msg, setMsg] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('strava') === 'connected') setMsg({ severity: 'success', text: t('Strava connected. Your runs now move you forward, and new ones arrive automatically.') });
    else if (p.get('strava_error'))
      setMsg({ severity: 'error', text: t('Strava connection failed: {error}', { error: p.get('strava_error') ?? '' }) });
    if (p.has('strava') || p.has('strava_error')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
  }, []);
  // the test notification was tapped: say so, because its page may already be open
  useEffect(() => {
    const check = () => {
      if (!window.location.hash.endsWith('?opened=test')) return;
      window.history.replaceState(null, '', window.location.hash.replace('?opened=test', ''));
      setMsg({ severity: 'success', text: t('Notifications work, tapping them too.') });
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);
  return [msg, () => setMsg(null)] as const;
}

function Main() {
  const { journeyId, sub, groupId, admin, collection, quests, today: todayRoute, training, nutrition, goals, home, connect } = useHashRoute();
  // the app opens on today; without a plan (e.g. friends who only share journeys) on goals
  const plan = useTraining();
  const today = todayRoute || (home && !!plan.data?.plan);
  const loadingHome = home && plan.isLoading;
  const { journeys, status, error } = useJourneyState();
  const journey = journeyId ? journeys.find((j) => j.id === journeyId) : undefined;
  const [flash, clearFlash] = useFlash();
  const tab: TopTab | null = admin ? null : today ? 'today' : today ? 'today' : training ? 'training' : nutrition ? 'nutrition' : loadingHome ? null : 'goals';

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: BOTTOM_NAV_SPACE, '@media print': { pb: 0 } }}>
      <AppHeader />
      <Container maxWidth="lg" sx={{ pt: { xs: 1.5, sm: 3 }, px: { xs: 1.5, sm: 3 } }}>
        {error && (
          <Alert severity="error" onClose={() => journeyStore.clearError()} sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <PageTransition routeKey={admin ? 'admin' : connect ? 'connect' : training ? 'training' : nutrition ? 'nutrition' : collection ? 'collection' : quests ? 'quests' : groupId ? `g/${groupId}` : journeyId ? `${journeyId}${sub ? `/${sub}` : ''}` : loadingHome ? 'loading' : 'goals'}>
        {admin ? (
            <AdminPage />
          ) : connect ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <ConnectPage />
            </Suspense>
          ) : today ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <TodayPage />
            </Suspense>
          ) : training ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <TrainingPage />
            </Suspense>
          ) : nutrition ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <NutritionPage />
            </Suspense>
          ) : quests ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <QuestsPage />
            </Suspense>
          ) : collection ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <CollectionPage />
            </Suspense>
          ) : groupId ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <GroupView key={groupId} id={groupId} />
            </Suspense>
          ) : loadingHome || (journeyId && !goals && status !== 'ready' && status !== 'error') ? (
            <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />
          ) : journey ? (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              {sub === 'diary' ? (
                <DiaryPage key={`d-${journey.id}`} journey={journey} />
              ) : sub === 'trip' ? (
                <TripPage key={`t-${journey.id}`} journey={journey} />
              ) : (
                <JourneyView key={journey.id} journey={journey} />
              )}
            </Suspense>
          ) : (
            <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
              <GoalsPage />
            </Suspense>
          )}
        </PageTransition>
      </Container>
      {!connect && <BottomNav value={tab} />}
      <Snackbar open={!!flash} autoHideDuration={6000} onClose={clearFlash}>
        {flash ? (
          <Alert severity={flash.severity} onClose={clearFlash} variant="filled">
            {flash.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}

export default function App() {
  const { shareToken } = useHashRoute();
  const lang = useLang();
  // public share links work without signing in
  if (shareToken) {
    return (
      <Suspense fallback={<CircularProgress sx={{ display: 'block', mx: 'auto', mt: 8 }} />}>
        <PublicView key={lang} token={shareToken} />
      </Suspense>
    );
  }
  // switching the language re-renders the whole app with the new strings
  return (
    <AuthGate>
      <Main key={lang} />
    </AuthGate>
  );
}
