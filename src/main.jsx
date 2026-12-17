import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { StoreProvider } from './store.jsx';
import { ConfirmProvider } from './components/Confirm.jsx';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import './styles.css';
import { applyPrefs } from './lib/prefs.js';

applyPrefs();

createRoot(document.getElementById('root')).render(
  <StrictMode><StoreProvider><ConfirmProvider><App /></ConfirmProvider></StoreProvider></StrictMode>,
);
