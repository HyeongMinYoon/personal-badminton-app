import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { BackupPage } from './components/BackupPage';
import { HealthGamesPage } from './components/HealthGamesPage';
import { VenuesPage } from './components/VenuesPage';
import { startApp } from './lib/pwa';
import { isAndroidApp } from './lib/venueVisits';
import './styles.css';

const page = new URLSearchParams(location.search).get('page');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {page === 'backup' ? <BackupPage /> : page === 'venues' && isAndroidApp ? <VenuesPage />
      : page === 'health' && isAndroidApp ? <HealthGamesPage /> : <App />}
  </StrictMode>,
);

if (!isAndroidApp) startApp();
