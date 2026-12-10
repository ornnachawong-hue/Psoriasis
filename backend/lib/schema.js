/* Field map between the app's JavaScript objects and the database columns.
   Every value coming from the browser is checked here before it reaches the database. */

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const num = (lo, hi) => v => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
};
const txt = max => v => (v === null || v === undefined ? '' : String(v).slice(0, max));
const ntxt = max => v => (v === null || v === undefined || v === '' ? null : String(v).slice(0, max));
const bool = v => v === true;
const oneOf = (list, dflt = '') => v => (list.includes(v) ? v : dflt);
const listOf = allowed => v => (Array.isArray(v) ? [...new Set(v.filter(x => allowed.includes(x)))] : []);
const date = v => (typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) ? v : null);
const thumb = v => (typeof v === 'string' && v.length <= 40000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null);

export const CONDS = ['dm', 'ht', 'lipid', 'fatty', 'psa'];
export const TX = ['topical', 'photo', 'mtx', 'oral', 'bio', 'wt'];
export const TRIG = ['stress', 'alcohol', 'infect', 'injury', 'sleep', 'med', 'weather'];
export const EX_TYPES = ['cardio', 'strength', 'flex', 'sport', 'daily'];
export const MEALS = ['b', 'l', 'd', 's'];

/* [jsKey, column, sanitizer] */
const COLLECTIONS = {
  entries: {
    table: 'entries',
    fields: [
      ['date', 'date', date],
      ['bsa', 'bsa', num(0, 100)], ['weight', 'weight', num(0, 400)], ['waist', 'waist', num(0, 300)],
      ['sbp', 'sbp', num(0, 300)], ['dbp', 'dbp', num(0, 200)], ['fbs', 'fbs', num(0, 1000)],
      ['exercise', 'exercise', num(0, 10000)], ['sleep', 'sleep', num(0, 24)], ['alcohol', 'alcohol', num(0, 500)],
      ['red', 'red', num(0, 4)], ['thick', 'thick', num(0, 4)], ['scale', 'scale', num(0, 4)],
      ['itch', 'itch', num(0, 10)], ['pain', 'pain', num(0, 10)], ['qol', 'qol', num(0, 10)], ['stress', 'stress', num(0, 10)],
      ['joint', 'joint', oneOf(['', 'none', 'pain', 'stiff', 'swell'])],
      ['meds', 'meds', oneOf(['', 'all', 'some', 'none', 'na'])],
      ['note', 'note', txt(2000)],
      ['wide', 'wide', bool], ['pus', 'pus', bool], ['fever', 'fever', bool], ['smoke', 'smoke', bool],
      ['q2a', 'q2a', bool], ['q2b', 'q2b', bool],
      ['trig', 'trig', listOf(TRIG)],
    ],
  },
  exlog: {
    table: 'exercise_logs',
    fields: [
      ['date', 'date', date],
      ['type', 'type', oneOf(EX_TYPES, 'cardio')],
      ['int', 'intensity', v => { const n = Number(v); return n === 0 || n === 1 || n === 2 ? n : 1; }],
      ['total', 'total', num(0, 600)], ['brk', 'brk', oneOf(['n', 'y'], 'n')],
      ['bn', 'bn', num(0, 50)], ['bm', 'bm', num(0, 120)], ['kg', 'kg', num(0, 400)],
      ['act', 'act', num(0, 600)], ['met', 'met', num(0, 30)], ['kcal', 'kcal', num(0, 20000)], ['aer', 'aer', num(0, 1200)],
    ],
  },
  dlog: {
    table: 'meal_logs',
    fields: [
      ['date', 'date', date],
      ['meal', 'meal', oneOf(MEALS, 's')],
      ['thumb', 'thumb', thumb],
      ['note', 'note', txt(300)], ['food', 'food', txt(80)],
      ['kcal', 'kcal', num(0, 4000)], ['score', 'score', num(0, 10)],
      ['veg', 'veg', num(0, 10)], ['fruit', 'fruit', num(0, 10)],
      ['fatty', 'fatty', bool], ['sugary', 'sugary', bool], ['processed', 'processed', bool],
      ['redmeat', 'redmeat', bool], ['fish', 'fish', bool], ['whole', 'whole', bool], ['alcohol', 'alcohol', bool],
      ['good', 'good', txt(200)], ['improve', 'improve', txt(200)],
    ],
  },
};
export const COLLECTION_NAMES = Object.keys(COLLECTIONS);
export const tableOf = name => COLLECTIONS[name].table;

export function rowFromItem(name, item, userId) {
  if (!item || typeof item !== 'object' || !ID_RE.test(String(item.id || ''))) return null;
  const row = { user_id: userId, id: String(item.id) };
  for (const [k, col, fn] of COLLECTIONS[name].fields) row[col] = fn(item[k]);
  if (!row.date) return null;
  return row;
}

const out = v => (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v);
export function itemFromRow(name, row) {
  const o = { id: row.id };
  for (const [k, col] of COLLECTIONS[name].fields) o[k] = out(row[col]);
  if (name === 'exlog') o.int = String(o.int); // the UI keeps intensity as a radio value '0' | '1' | '2'
  return o;
}

export function validId(id) {
  return typeof id === 'string' && ID_RE.test(id);
}

/* profile */
export function profileRow(p, userId) {
  if (!p || typeof p !== 'object') return null;
  const by = Number(p.birthYear);
  const h = Number(p.height);
  return {
    user_id: userId,
    nick: txt(30)(p.nick).trim(),
    sex: oneOf(['', 'f', 'm'])(p.sex || ''),
    birth_year: Number.isInteger(by) && by > 0 && by < 3000 ? by : null,
    height: Number.isFinite(h) && h > 0 && h < 300 ? h : null,
    conds: listOf(CONDS)(p.conds),
    tx: listOf(TX)(p.tx),
    consent: p.consent === true,
  };
}
export function profileFromRow(r) {
  if (!r) return null;
  return {
    nick: r.nick || '',
    sex: r.sex || '',
    birthYear: r.birth_year == null ? '' : String(r.birth_year),
    height: r.height == null ? '' : String(r.height),
    conds: r.conds || [],
    tx: r.tx || [],
    consent: !!r.consent,
  };
}
