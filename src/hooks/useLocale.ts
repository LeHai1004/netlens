'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n';

const listeners = new Set<() => void>();
let fallbackLocale: Locale = 'en';

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function getClientSnapshot(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') {
      return saved;
    }
  } catch {
    // Fallback state keeps locale toggle working when localStorage is blocked/full
  }
  return fallbackLocale;
}

function getServerSnapshot(): Locale {
  return 'en';
}

export function useLocale() {
  const locale = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const toggleLocale = useCallback(() => {
    const next: Locale = getClientSnapshot() === 'en' ? 'vi' : 'en';
    fallbackLocale = next;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    listeners.forEach((listener) => listener());
  }, []);

  return { locale, toggleLocale };
}
