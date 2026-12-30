import { CssBaseline, ThemeProvider, useColorScheme } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { type ReactNode, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-ext-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-ext-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-ext-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-ext-600.css';
import 'leaflet/dist/leaflet.css';
import App from './App';
import { initPwa } from './lib/pwa';
import './styles.css';
import { useScheme } from './lib/scheme';
import { SCHEMES } from './schemes';
import { themeFor } from './theme';

initPwa();

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

/** The chosen colour scheme, and the browser's own bar in its colour. */
function Themed({ children }: { children: ReactNode }) {
  const id = useScheme();
  return (
    <ThemeProvider theme={themeFor(id)} defaultMode="system">
      <CssBaseline enableColorScheme />
      <BrowserBar />
      {children}
    </ThemeProvider>
  );
}

function BrowserBar() {
  const id = useScheme();
  const { mode, systemMode } = useColorScheme();
  const side = (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light';
  useEffect(() => {
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', SCHEMES[id][side].band));
  }, [id, side]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Themed>
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </Themed>
    </QueryClientProvider>
  </StrictMode>,
);
