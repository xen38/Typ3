import React from 'react';
import ReactDOM from 'react-dom/client';
import AppShell from './ui/AppShell';
import { ThemeProvider } from './ui/theme-manager';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  </React.StrictMode>
);
