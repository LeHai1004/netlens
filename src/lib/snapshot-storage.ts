const DELETE_TOKEN_PREFIX = 'netlens:delete-token:';
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeDeleteTokens(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(DELETE_TOKEN_PREFIX)) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

export function saveDeleteToken(id: string, token: string): void {
  try {
    window.localStorage.setItem(`${DELETE_TOKEN_PREFIX}${id}`, token);
    notifyListeners();
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getDeleteToken(id: string): string | null {
  if (!id) return null;
  try {
    return window.localStorage.getItem(`${DELETE_TOKEN_PREFIX}${id}`);
  } catch {
    return null;
  }
}

export function removeDeleteToken(id: string): void {
  try {
    window.localStorage.removeItem(`${DELETE_TOKEN_PREFIX}${id}`);
    notifyListeners();
  } catch {
    // ignore storage errors
  }
}
