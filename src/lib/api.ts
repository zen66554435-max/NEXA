import supabase from './supabase';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function getToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
};

export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new ApiError('network_error', 0, 'network_error');
  }

  const text = await res.text();
  let payload: { message?: string; error?: string } | null = null;
  if (text) {
    try {
      const parsed: unknown = JSON.parse(text);
      payload = typeof parsed === 'object' && parsed !== null ? parsed as { message?: string; error?: string } : { message: text };
    } catch {
      payload = { message: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(payload?.message || `request_failed_${res.status}`, res.status, payload?.error);
  }
  return payload as T;
}

export const mediaUrl = (path: string | null | undefined): string | null => {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  return `${base}/storage/v1/object/public/media/${path}`;
};
