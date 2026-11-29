import type { MediaItem, NetworkStream, Settings, User, UserState } from './types';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const body = (data || {}) as { message?: string; error?: string };
    throw new ApiError(body.message || `Request failed (${res.status})`, res.status, body.error || 'error');
  }
  return data as T;
}

export interface CatalogResponse {
  items: MediaItem[];
  genres: string[];
  streams: NetworkStream[];
  licensing: string;
}

export const api = {
  catalog: () => request<CatalogResponse>('/api/catalog'),
  item: (id: string) => request<{ item: MediaItem }>(`/api/catalog/${encodeURIComponent(id)}`),
  me: () => request<{ user: User | null; state: UserState | null }>('/api/auth/me'),
  register: (body: { email: string; name: string; password: string }) =>
    request<{ user: User; state: UserState }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ user: User; state: UserState }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  forgot: (email: string) =>
    request<{ ok: boolean; emailConfigured: boolean; resetToken?: string; message: string; note?: string }>(
      '/api/auth/forgot',
      { method: 'POST', body: JSON.stringify({ email }) },
    ),
  reset: (token: string, password: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
  updateAccount: (body: { name?: string; hue?: number; kids?: boolean }) =>
    request<{ user: User }>('/api/account', { method: 'PATCH', body: JSON.stringify(body) }),
  setPin: (pin: string) => request<{ ok: boolean }>('/api/account/pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  removePin: () => request<{ ok: boolean }>('/api/account/pin', { method: 'DELETE' }),
  verifyPin: (pin: string) =>
    request<{ ok: boolean }>('/api/account/pin/verify', { method: 'POST', body: JSON.stringify({ pin }) }),
  deleteAccount: () => request<{ ok: boolean }>('/api/account', { method: 'DELETE' }),
  saveState: (patch: Partial<UserState>) =>
    request<{ state: UserState }>('/api/state', { method: 'POST', body: JSON.stringify({ patch }) }),
  saveSettings: (settings: Settings) =>
    request<{ state: UserState }>('/api/state', { method: 'POST', body: JSON.stringify({ patch: { settings } }) }),
  progress: (body: { itemId: string; episodeId?: string | null; position: number; duration: number }) =>
    request<{ ok: boolean }>('/api/progress', { method: 'POST', body: JSON.stringify(body) }),
  removeProgress: (body: { itemId: string; episodeId?: string | null }) =>
    request<{ ok: boolean }>('/api/progress/remove', { method: 'POST', body: JSON.stringify(body) }),
  readNotifications: () => request<{ ok: boolean }>('/api/notifications/read', { method: 'POST' }),
};
