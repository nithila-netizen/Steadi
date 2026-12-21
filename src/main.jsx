import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { StoreProvider } from './store.jsx';
import { ConfirmProvider } from './components/Confirm.jsx';
import './styles.css';
import { applyPrefs } from './lib/prefs.js';

applyPrefs();

// Offline support for the installed app. Production only, so development always loads fresh code.
if (import.meta.env.PROD && !import.meta.env.VITE_HOSTED_PREVIEW && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

createRoot(document.getElementById('root')).render(
  <StrictMode><StoreProvider><ConfirmProvider><App /></ConfirmProvider></StoreProvider></StrictMode>,
);
