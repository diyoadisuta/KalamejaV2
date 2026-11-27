export interface AppUser {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
}

const TOKEN_STORAGE_KEY = 'kalameja_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token
    ? {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      }
    : {
        'Content-Type': 'application/json',
      };
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<AppUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Server backend API belum berjalan. Matikan terminal dev server lama (Ctrl+C) lalu jalankan ulang: npm run dev'
    );
  }
  const data = (await res.json().catch(() => ({}))) as {
    user?: AppUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'Username atau password salah.');
  }
  setStoredToken(data.token);
  return data.user;
}

export async function fetchCurrentSessionUser(): Promise<AppUser | null> {
  const token = getStoredToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/auth/me', {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      setStoredToken(null);
      return null;
    }
    const data = (await res.json()) as { user?: AppUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders(),
    });
  } catch {
    // ignore network errors on logout
  } finally {
    setStoredToken(null);
  }
}
