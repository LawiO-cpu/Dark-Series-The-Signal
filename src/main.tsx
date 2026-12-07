import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/pwa/ErrorBoundary.tsx';
import './index.css';

// Recover gracefully if a lazy-loaded chunk fails after a new deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'signal1986_chunk_reload_once';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
