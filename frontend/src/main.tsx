import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/source-serif-4';
import './index.css';
import App from './App.tsx';
import { startAutomaticTheme } from './models/theme.model';

// Tema automático (oscuro de 19:00 a 7:00) salvo que el usuario haya elegido otro con el botón.
startAutomaticTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
