import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { messages } from '../i18n';

const PreferencesContext = createContext(null);
const STORAGE_KEY = 'mc_prefs';

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      locale: raw.locale === 'en' ? 'en' : 'ru',
    };
  } catch {
    return { theme: 'light', locale: 'ru' };
  }
}

export function PreferencesProvider({ children }) {
  const [theme, setTheme] = useState(() => loadPrefs().theme);
  const [locale, setLocale] = useState(() => loadPrefs().locale);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, locale }));
  }, [theme, locale]);

  const value = useMemo(() => ({
    theme,
    locale,
    t: messages[locale],
    toggleTheme,
    setLocale,
  }), [theme, locale, toggleTheme]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences вызван вне PreferencesProvider');
  return value;
}
