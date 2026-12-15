import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';

const ErrorModalContext = createContext(null);

export function ErrorModalProvider({ children }) {
  const { t } = usePreferences();
  const [state, setState] = useState(null);
  const showError = useCallback((title, messages, code) => {
    const list = Array.isArray(messages) ? messages : [String(messages || t.errorWord)];
    setState({ title: title || t.errorWord, messages: list.filter(Boolean), code: code || t.errorWord });
  }, [t]);
  const hideError = useCallback(() => setState(null), []);
  const value = useMemo(() => ({ showError, hideError }), [showError, hideError]);
  return (
    <ErrorModalContext.Provider value={value}>
      {children}
      {state && (
        <div className="modal" role="presentation">
          <div className="modal-backdrop" onClick={hideError} />
          <div className="modal-box" role="alertdialog" aria-modal="true">
            <p className="eyebrow">{state.code}</p>
            <h2>{state.title}</h2>
            <ul className="modal-list">
              {state.messages.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <button className="btn" type="button" onClick={hideError}>{t.ok}</button>
          </div>
        </div>
      )}
    </ErrorModalContext.Provider>
  );
}

export function useErrorModal() {
  const ctx = useContext(ErrorModalContext);
  if (!ctx) return { showError() {}, hideError() {} };
  return ctx;
}
