'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n';

const listeners = new Set<() => void>();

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
    return saved === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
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

  const toggleLocale = useCallback(() => {
    const next: Locale = getClientSnapshot() === 'en' ? 'vi' : 'en';
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    listeners.forEach((listener) => listener());
  }, []);

  return { locale, toggleLocale };
}
