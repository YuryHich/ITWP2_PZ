import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getUser } from '../auth';
import { messages } from '../i18n';
import { dropHashedKeys, hmacHex, matchAllowed, sealPlainValues } from '../sealed';

const PreferencesContext = createContext(null);
const SHARED_KEY = 'mc_prefs';
const THEMES = ['light', 'dark'];
const LOCALES = ['ru', 'en'];
const PAIRS = THEMES.flatMap((theme) => LOCALES.map((locale) => `${theme}\n${locale}`));

function ownerOf(user) {
  if (user && user.id) return String(user.id);
  return 'guest';
}

function prefsKey(owner) {
  return `${SHARED_KEY}:${owner}`;
}

async function readChoice(stored) {
  const pair = await matchAllowed(stored, PAIRS);
  if (pair) return pair.split('\n');
  try {
    const raw = JSON.parse(stored || 'null');
    if (!raw || typeof raw !== 'object') return null;
    const theme = THEMES.includes(raw.theme) ? raw.theme : await matchAllowed(raw.theme, THEMES);
    const locale = LOCALES.includes(raw.locale) ? raw.locale : await matchAllowed(raw.locale, LOCALES);
    if (!theme || !locale) return null;
    return [theme, locale];
  } catch {
    return null;
  }
}

async function loadFor(owner) {
  const key = prefsKey(owner);
  let stored = localStorage.getItem(key);
  if (!stored && owner !== 'guest') {
    const legacy = localStorage.getItem(SHARED_KEY);
    if (legacy) {
      localStorage.setItem(key, legacy);
      localStorage.removeItem(SHARED_KEY);
      stored = legacy;
    }
  }
  const choice = await readChoice(stored);
  if (!choice) return { theme: 'light', locale: 'ru' };
  return { theme: choice[0], locale: choice[1] };
}

function keptPrefKeys() {
  const keys = ['mc_user'];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && (key === SHARED_KEY || key.startsWith(`${SHARED_KEY}:`))) keys.push(key);
  }
  return keys;
}

async function storeFor(owner, theme, locale) {
  localStorage.setItem(prefsKey(owner), await hmacHex(`${theme}\n${locale}`));
  localStorage.removeItem(SHARED_KEY);
  await sealPlainValues(keptPrefKeys());
  dropHashedKeys();
}

export function PreferencesProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [owner, setOwner] = useState(null);
  const [theme, setTheme] = useState('light');
  const [locale, setLocale] = useState('ru');

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    let cancel = false;
    async function apply() {
      const nextOwner = ownerOf(getUser());
      const prefs = await loadFor(nextOwner);
      if (cancel) return;
      setTheme(prefs.theme);
      setLocale(prefs.locale);
      setOwner(nextOwner);
      setReady(true);
    }
    const onAuth = () => {
      setReady(false);
      apply();
    };
    window.addEventListener('mc-auth', onAuth);
    return () => {
      cancel = true;
      window.removeEventListener('mc-auth', onAuth);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (!ready || !owner) return;
    storeFor(owner, theme, locale);
  }, [theme, locale, ready, owner]);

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
