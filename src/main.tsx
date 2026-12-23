import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/inter';
import './styles.css';
import App from './App';
import { ToastProvider } from './components/UI';
import { requestPersistence } from './db';
import { applyTheme } from './lib/theme';

applyTheme();
requestPersistence();

// Neue Version sofort laden: beim Start und jedes Mal, wenn die App wieder in den Vordergrund kommt
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) reg?.update().catch(() => {});
    });
  }
});

createRoot(document.getElementById('root')!).render(
  <ToastProvider>
    <App />
  </ToastProvider>
);
