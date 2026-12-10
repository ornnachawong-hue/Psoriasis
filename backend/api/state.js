/* /api/state
   GET    → the signed-in user's whole record: { profile, entries, exlog, dlog }
   PATCH  → apply changes: { profile?, upsert: { entries, exlog, dlog }, remove: { entries, exlog, dlog } }
   DELETE → remove all of the user's health data (the login itself stays) */
import { cors, send, fail, authenticate, readBody } from '../lib/http.js';
import { COLLECTION_NAMES, tableOf, rowFromItem, itemFromRow, validId, profileRow, profileFromRow } from '../lib/schema.js';

const MAX_ITEMS = 2000;

async function getState(sb, userId) {
  const [p, ...lists] = await Promise.all([
    sb.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    ...COLLECTION_NAMES.map(n => sb.from(tableOf(n)).select('*').eq('user_id', userId).order('date', { ascending: true }).limit(10000)),
  ]);
  for (const r of [p, ...lists]) if (r.error) throw r.error;
  const state = { profile: profileFromRow(p.data) };
  COLLECTION_NAMES.forEach((n, i) => { state[n] = (lists[i].data || []).map(r => itemFromRow(n, r)); });
  return state;
}

async function patchState(sb, userId, body) {
  if (body.profile !== undefined && body.profile !== null) {
    const row = profileRow(body.profile, userId);
    if (!row) throw Object.assign(new Error('bad profile'), { status: 400 });
    const { data: cur, error: e0 } = await sb.from('profiles').select('consent_at').eq('user_id', userId).maybeSingle();
    if (e0) throw e0;
    row.consent_at = row.consent ? (cur?.consent_at || new Date().toISOString()) : null;
    const { error } = await sb.from('profiles').upsert(row, { onConflict: 'user_id' });
    if (error) throw error;
  }
  for (const n of COLLECTION_NAMES) {
    const up = Array.isArray(body.upsert?.[n]) ? body.upsert[n] : [];
    const rm = Array.isArray(body.remove?.[n]) ? body.remove[n].filter(validId) : [];
    if (up.length > MAX_ITEMS || rm.length > MAX_ITEMS) throw Object.assign(new Error('too many items'), { status: 413 });
    if (rm.length) {
      const { error } = await sb.from(tableOf(n)).delete().eq('user_id', userId).in('id', rm);
      if (error) throw error;
    }
    const rows = up.map(x => rowFromItem(n, x, userId)).filter(Boolean);
    if (rows.length) {
      const { error } = await sb.from(tableOf(n)).upsert(rows, { onConflict: 'user_id,id' });
      if (error) throw error;
    }
  }
}

async function wipe(sb, userId) {
  for (const n of COLLECTION_NAMES) {
    const { error } = await sb.from(tableOf(n)).delete().eq('user_id', userId);
    if (error) throw error;
  }
  const { error } = await sb.from('profiles').delete().eq('user_id', userId);
  if (error) throw error;
}

export default async function handler(req, res) {
  if (cors(req, res, 'GET,PATCH,DELETE')) return;
  if (!['GET', 'PATCH', 'DELETE'].includes(req.method)) return fail(res, 405, 'method_not_allowed');
  const auth = await authenticate(req, res);
  if (!auth) return;
  const { sb, user } = auth;
  try {
    if (req.method === 'GET') return send(res, 200, await getState(sb, user.id));
    if (req.method === 'DELETE') { await wipe(sb, user.id); return send(res, 200, { ok: true }); }
    const body = readBody(req);
    if (!body || typeof body !== 'object') return fail(res, 400, 'bad_request', 'JSON body required');
    await patchState(sb, user.id, body);
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error('state error', e?.message || e);
    return fail(res, e?.status || 500, e?.status === 413 ? 'too_large' : 'db_error', 'Could not save data');
  }
}
