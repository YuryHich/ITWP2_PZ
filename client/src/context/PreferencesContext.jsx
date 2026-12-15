import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { messages } from '../i18n';
import { dropHashedKeys, hmacHex, matchAllowed, sealPlainValues } from '../sealed';

const PreferencesContext = createContext(null);
const PREFS_KEY = 'mc_prefs';
const THEMES = ['light', 'dark'];
const LOCALES = ['ru', 'en'];

async function readPlain(value, allowed) {
  if (allowed.includes(value)) return value;
  return matchAllowed(value, allowed);
}

async function loadPrefs() {
  let theme = 'light';
  let locale = 'ru';
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      theme = (await readPlain(raw.theme, THEMES)) || theme;
      locale = (await readPlain(raw.locale, LOCALES)) || locale;
    }
  } catch {
    theme = 'light';
    locale = 'ru';
  }
  const pair = await matchAllowed(localStorage.getItem(PREFS_KEY), THEMES.flatMap((item) => (
    LOCALES.map((code) => `${item}\n${code}`)
  )));
  if (pair) {
    [theme, locale] = pair.split('\n');
  }
  theme = (await matchAllowed(localStorage.getItem(await hmacHex('key:theme')), THEMES)) || theme;
  locale = (await matchAllowed(localStorage.getItem(await hmacHex('key:locale')), LOCALES)) || locale;
  return { theme, locale };
}

async function storePrefs(theme, locale) {
  localStorage.setItem(PREFS_KEY, await hmacHex(`${theme}\n${locale}`));
  await sealPlainValues([PREFS_KEY, 'mc_user']);
  dropHashedKeys();
}

export function PreferencesProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState('light');
  const [locale, setLocale] = useState('ru');

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    loadPrefs().then((prefs) => {
      setTheme(prefs.theme);
      setLocale(prefs.locale);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (!ready) return;
    storePrefs(theme, locale);
  }, [theme, locale, ready]);

  const value = useMemo(() => ({
    theme,
    locale,
    t: messages[locale] || messages.ru,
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
