import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { PreferencesProvider } from './context/PreferencesContext';
import { AppointmentsProvider } from './context/AppointmentsContext';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PreferencesProvider>
      <AppointmentsProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AppointmentsProvider>
    </PreferencesProvider>
  </StrictMode>,
);
