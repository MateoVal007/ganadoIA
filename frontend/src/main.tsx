import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/source-serif-4';
import './index.css';
import App from './App.tsx';
import { startAutomaticTheme } from './models/theme.model';
import { wakeApi } from './infrastructure/api/client';

// Tema automático (oscuro de 19:00 a 7:00) salvo que el usuario haya elegido otro con el botón.
startAutomaticTheme();
// Despierta la API (plan gratis de Render) mientras el usuario lee la página.
wakeApi();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
