const DELETE_TOKEN_PREFIX = 'netlens:delete-token:';

export function saveDeleteToken(id: string, token: string): void {
  try {
    window.localStorage.setItem(`${DELETE_TOKEN_PREFIX}${id}`, token);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getDeleteToken(id: string): string | null {
  try {
    return window.localStorage.getItem(`${DELETE_TOKEN_PREFIX}${id}`);
  } catch {
    return null;
  }
}

export function removeDeleteToken(id: string): void {
  try {
    window.localStorage.removeItem(`${DELETE_TOKEN_PREFIX}${id}`);
  } catch {
    // ignore storage errors
  }
}
