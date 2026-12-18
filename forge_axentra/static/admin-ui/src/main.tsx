import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

if (typeof window !== 'undefined' && window.self !== window.top) {
  void import('@forge/bridge')
    .then(({ view }) => view?.theme?.enable?.())
    .catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
