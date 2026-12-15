import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthGate } from './auth';
import { PreferencesProvider } from './context/PreferencesContext';
import { AppointmentsProvider } from './context/AppointmentsContext';
import { ErrorModalProvider } from './components/ErrorModal';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PreferencesProvider>
      <ErrorModalProvider>
        <AppointmentsProvider>
          <BrowserRouter>
            <AuthGate>
              <App />
            </AuthGate>
          </BrowserRouter>
        </AppointmentsProvider>
      </ErrorModalProvider>
    </PreferencesProvider>
  </StrictMode>,
);
