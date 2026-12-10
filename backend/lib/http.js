import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

/* CORS: the frontend is a separate Vercel project, so its origin must be allowed.
   ALLOWED_ORIGINS is a comma-separated list, e.g. "https://psoriasis.vercel.app,http://localhost:5173".
   Preview deployments of the frontend project are allowed when ALLOW_VERCEL_PREVIEWS=<frontend project name>. */
function allowedOrigin(origin) {
  if (!origin) return null;
  const list = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  if (list.includes('*') || list.includes(origin)) return origin;
  const preview = (process.env.ALLOW_VERCEL_PREVIEWS || '').trim();
  if (preview && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) && origin.startsWith('https://' + preview + '-')) return origin;
  return null;
}

export function cors(req, res, methods) {
  const o = allowedOrigin(req.headers.origin);
  if (o) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', methods + ',OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

export function send(res, status, body) {
  res.status(status).json(body);
}

export function fail(res, status, code, message) {
  res.status(status).json({ error: code, message: message || code });
}

/* Verifies the Supabase access token from "Authorization: Bearer <jwt>" and returns a client
   that acts as that user, so every query is also checked by Row Level Security. */
export async function authenticate(req, res) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    fail(res, 500, 'not_configured', 'SUPABASE_URL / SUPABASE_ANON_KEY are not set on the backend');
    return null;
  }
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) {
    fail(res, 401, 'session_expired', 'Missing access token');
    return null;
  }
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    fail(res, 401, 'session_expired', 'Invalid or expired session');
    return null;
  }
  return { sb, user: data.user };
}

export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}
