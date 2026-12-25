import '@fontsource-variable/anek-latin/wdth.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { loadLastMatchId } from './lib/offline-snapshot';
import { registerServiceWorker } from './lib/register-sw';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// Opened from the Home Screen: straight to the match watched last. The wordmark still leads to the first page.
const last = window.location.pathname === '/' && window.matchMedia('(display-mode: standalone)').matches ? loadLastMatchId() : null;
if (last) window.history.replaceState(null, '', `/match/${encodeURIComponent(last)}`);

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 2000 } } });

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

registerServiceWorker();
