import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  translations,
  type Language,
  type Theme,
  type TranslationDict,
} from '../i18n/translations';

export interface BrandingData {
  appName: string;
  theme: Theme;
  language: Language;
  fullWidth: boolean;
  hasLogo: boolean;
  logoUrl: string | null;
  faviconUrl: string;
}

interface BrandingContextValue extends BrandingData {
  t: TranslationDict;
  refreshBranding: () => Promise<void>;
  updateBrandingState: (data: BrandingData) => void;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('simplecrm_theme');
  return saved === 'light' ? 'light' : 'dark';
}

function getInitialLanguage(): Language {
  const saved = localStorage.getItem('simplecrm_language');
  return saved === 'en' ? 'en' : 'es';
}

function getInitialFullWidth(): boolean {
  return localStorage.getItem('simplecrm_full_width') === 'true';
}

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<BrandingData>(() => ({
    appName: 'simplecrm',
    theme: getInitialTheme(),
    language: getInitialLanguage(),
    fullWidth: getInitialFullWidth(),
    hasLogo: false,
    logoUrl: null,
    faviconUrl: '/favicon.ico',
  }));

  const applyDocumentAttributes = (data: BrandingData) => {
    document.title = data.appName;
    document.documentElement.lang = data.language;
    document.documentElement.classList.toggle('dark', data.theme === 'dark');

    localStorage.setItem('simplecrm_theme', data.theme);
    localStorage.setItem('simplecrm_language', data.language);
    localStorage.setItem('simplecrm_full_width', String(Boolean(data.fullWidth)));

    const link = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (link) {
      link.href = data.faviconUrl;
    }
  };

  useEffect(() => {
    applyDocumentAttributes(state);
  }, []);

  const refreshBranding = async () => {
    try {
      const res = await fetch('/api/settings');
      if (!res.ok) return;
      const data: BrandingData = await res.json();
      setState(data);
      applyDocumentAttributes(data);
    } catch {
      // Fallback silencioso
    }
  };

  const updateBrandingState = (data: BrandingData) => {
    setState(data);
    applyDocumentAttributes(data);
  };

  useEffect(() => {
    refreshBranding();
  }, []);

  const t = translations[state.language];

  return (
    <BrandingContext.Provider
      value={{ ...state, t, refreshBranding, updateBrandingState }}
    >
      {children}
    </BrandingContext.Provider>
  );
};

export const useBranding = () => {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding debe usarse dentro de BrandingProvider');
  return ctx;
};
