import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PrimeReactProvider } from 'primereact/api';
import { useTranslation } from 'react-i18next';
import 'primereact/resources/themes/lara-dark-amber/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import '@mdi/font/css/materialdesignicons.min.css';
import 'primeflex/primeflex.css';
import App from './App';
import './index.css';
import './i18n';

// PrimeReact components follow the UI language (the i18n setup also switches the global locale).
const LocalizedPrimeProvider = ({ children }: { children: React.ReactNode }) => {
  const { i18n } = useTranslation();
  return <PrimeReactProvider value={{ locale: i18n.language === 'de' ? 'de' : 'en' }}>{children}</PrimeReactProvider>;
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <LocalizedPrimeProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </LocalizedPrimeProvider>
  </React.StrictMode>
);
