import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/pwa/ErrorBoundary.tsx';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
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

// Keep canonical URL, OpenGraph URL, and structured data aligned with the active deployment origin
try {
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  let canonicalEl = document.getElementById('canonical-link') as HTMLLinkElement | null;
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.id = 'canonical-link';
    canonicalEl.rel = 'canonical';
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', canonicalUrl);
  const ogUrlEl = document.getElementById('og-url-meta');
  if (ogUrlEl) ogUrlEl.setAttribute('content', canonicalUrl);
  const schemaEl = document.getElementById('schema-ld-json');
  if (schemaEl?.textContent) {
    const parsed = JSON.parse(schemaEl.textContent) as Record<string, unknown>;
    parsed.url = canonicalUrl;
    if (typeof parsed.image === 'string' && parsed.image.startsWith('/')) {
      parsed.image = `${window.location.origin}${parsed.image}`;
    }
    schemaEl.textContent = JSON.stringify(parsed);
  }
} catch {
  // leave static relative metadata intact
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ErrorBoundary>
);
