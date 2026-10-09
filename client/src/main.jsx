import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorModalProvider } from './components/ErrorModal';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorModalProvider>
        <App />
      </ErrorModalProvider>
    </BrowserRouter>
  </StrictMode>,
);
