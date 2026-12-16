import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const configured = !!(SUPABASE_URL && SUPABASE_ANON_KEY && API_URL);

export const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export class ApiError extends Error {
  constructor(code, status, message) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

async function accessToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

async function call(path, { method = 'GET', body, signal } = {}) {
  const token = await accessToken();
  if (!token) throw new ApiError('session_expired', 401);
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new ApiError('cancelled', 0);
    // A blocked CORS request looks the same as being offline, so say where to look.
    console.error(`Could not reach ${API_URL}${path}. If the backend is up, add ${location.origin} to the backend's ALLOWED_ORIGINS (or set ALLOW_VERCEL_PREVIEWS) and redeploy the backend.`, e);
    throw new ApiError('network', 0);
  }
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(json?.error || 'http_' + res.status, res.status, json?.message);
  return json;
}

export const api = {
  getState: () => call('/api/state'),
  patchState: body => call('/api/state', { method: 'PATCH', body }),
  wipe: () => call('/api/state', { method: 'DELETE' }),
  analyzeMeal: (body, signal) => call('/api/analyze-meal', { method: 'POST', body, signal }),
};
