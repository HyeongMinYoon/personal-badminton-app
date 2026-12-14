import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { BackupPage } from './components/BackupPage';
import { startApp } from './lib/pwa';
import './styles.css';

const showBackup = new URLSearchParams(location.search).get('page') === 'backup';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showBackup ? <BackupPage /> : <App />}
  </StrictMode>,
);

startApp();
