import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './data/store';
import { GcalSync } from './data/GcalSync';
import { FxProvider } from './components/ui';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <GcalSync />
      <FxProvider>
        <App />
      </FxProvider>
    </StoreProvider>
  </StrictMode>,
);
