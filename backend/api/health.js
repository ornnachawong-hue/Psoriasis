/* GET /api/health — quick check that the backend is deployed and configured (no secrets are returned). */
import { cors, send } from '../lib/http.js';

export default function handler(req, res) {
  if (cors(req, res, 'GET')) return;
  send(res, 200, {
    ok: true,
    supabase: !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
    anthropic: !!process.env.ANTHROPIC_API_KEY,
    corsOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean).length,
  });
}
