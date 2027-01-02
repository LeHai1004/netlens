'use client';

import { useCallback, useSyncExternalStore } from 'react';

import type { AnalyzerTab, WorkspaceMode } from '@/components/layout/Topbar';

const MODE_KEY = 'netlens:workspace-mode';
const TAB_KEY = 'netlens:analyzer-tab';
const listeners = new Set<() => void>();

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === MODE_KEY || event.key === TAB_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
  listeners.forEach((listener) => listener());
}

function getModeSnapshot(): WorkspaceMode {
  return readStorage(MODE_KEY) === 'live' ? 'live' : 'public';
}

function getServerMode(): WorkspaceMode {
  return 'public';
}

function getTabSnapshot(): AnalyzerTab {
  const saved = readStorage(TAB_KEY);
  return saved === 'waterfall' || saved === 'sql' ? saved : 'import';
}

function getServerTab(): AnalyzerTab {
  return 'import';
}

export function useWorkspaceNav() {
  const mode = useSyncExternalStore(subscribe, getModeSnapshot, getServerMode);
  const activeTab = useSyncExternalStore(
    subscribe,
    getTabSnapshot,
    getServerTab
  );

  const setMode = useCallback((next: WorkspaceMode) => {
    writeStorage(MODE_KEY, next);
  }, []);

  const setActiveTab = useCallback((next: AnalyzerTab) => {
    writeStorage(TAB_KEY, next);
  }, []);

  return { mode, setMode, activeTab, setActiveTab };
}
