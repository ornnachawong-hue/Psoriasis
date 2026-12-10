/* POST /api/analyze-meal
   Body: { meal: 'b'|'l'|'d'|'s', note?: string, image?: base64 JPEG (no data: prefix), ctx?: { sex, age, bmi, conds, mtx } }
   Returns the per-meal estimate the diet tracker stores. The prompt is built here, on the server,
   so the endpoint can only be used for meal analysis. Each signed-in user gets AI_DAILY_LIMIT calls per 24 hours. */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { cors, send, fail, authenticate, readBody } from '../lib/http.js';
import { CONDS } from '../lib/schema.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
const DAILY_LIMIT = Math.max(1, parseInt(process.env.AI_DAILY_LIMIT || '30', 10) || 30);
const MAX_IMAGE_B64 = 3_000_000; // ~2.2 MB JPEG; the browser sends about 0.2–0.5 MB

const MEAL_EN = { b: 'breakfast', l: 'lunch', d: 'dinner', s: 'snack' };
const COND_EN = { dm: 'diabetes', ht: 'hypertension', lipid: 'high cholesterol', fatty: 'fatty liver', psa: 'psoriatic arthritis' };

const MealEstimate = z.object({
  food: z.string().describe('short Thai name of the dish(es)'),
  kcal: z.number().int().describe('estimated energy of the portion eaten'),
  score: z.number().int().describe('0-10, how healthy this meal is for this person'),
  veg: z.number().describe('vegetable servings; 1 = one ladle cooked or one cup raw; halves allowed'),
  fruit: z.number().describe('fruit servings'),
  fatty: z.boolean().describe('fried, coconut-milk curry, or fatty meat or skin'),
  sugary: z.boolean().describe('a sweet drink or dessert'),
  processed: z.boolean().describe('sausage, ham, meatballs, bacon or similar'),
  redmeat: z.boolean(),
  fish: z.boolean(),
  wholegrain: z.boolean().describe('brown rice or another whole grain is the main starch'),
  alcohol: z.boolean(),
  good: z.string().describe('one short friendly Thai sentence on what is good'),
  improve: z.string().describe('one short Thai sentence with one concrete swap using Thai food'),
  notfood: z.boolean().describe('true only if there is no food or drink'),
});

let client;
const anthropic = () => (client ??= new Anthropic()); // reads ANTHROPIC_API_KEY

function buildContext(ctx) {
  if (!ctx || typeof ctx !== 'object') return '';
  const age = Number(ctx.age), bmi = Number(ctx.bmi);
  return [
    ctx.sex === 'm' ? 'man' : ctx.sex === 'f' ? 'woman' : '',
    Number.isFinite(age) && age >= 10 && age <= 120 ? 'age ' + Math.round(age) : '',
    Number.isFinite(bmi) && bmi > 10 && bmi < 80 ? 'BMI ' + bmi.toFixed(1) + ' (Asian cut-offs: 23 overweight, 25 obese)' : '',
    ...(Array.isArray(ctx.conds) ? ctx.conds.filter(c => CONDS.includes(c)).map(c => COND_EN[c]) : []),
    ctx.mtx === true ? 'takes methotrexate' : '',
  ].filter(Boolean).join(', ');
}

function buildPrompt(meal, note, hasImage, ctx) {
  const m = MEAL_EN[meal];
  return `You help adults with psoriasis in Thailand log what they eat. ${hasImage ? 'The image is a photo of' : 'The person describes'} their ${m}.${note ? ' The person says: "' + note.replace(/"/g, "'") + '"' : ''}
Person: ${ctx || 'no profile details'}.
Identify the food and drinks, estimate the portion actually eaten, and estimate total energy. Then rate how healthy this ${m} is for this person from 0 to 10, using evidence-based psoriasis diet guidance: weight control (losing 5-10% helps psoriasis when overweight), a Mediterranean-style anti-inflammatory pattern (vegetables, fruit, whole grains, legumes, nuts, fish, unsaturated oils), and few fried or coconut-milk dishes, fatty or processed meat, refined starch, sugary drinks or desserts, and alcohol. Weigh sugar for diabetes, salt for hypertension, and saturated fat for high cholesterol or fatty liver when the person has them. A snack should be small.
Write the Thai sentences in plain words, without markdown. Set notfood to true only if there is no food or drink${hasImage ? ' in the photo' : ' in the description'}.`;
}

export default async function handler(req, res) {
  if (cors(req, res, 'POST')) return;
  if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed');
  if (!process.env.ANTHROPIC_API_KEY) return fail(res, 503, 'not_configured', 'ANTHROPIC_API_KEY is not set on the backend');
  const auth = await authenticate(req, res);
  if (!auth) return;
  const { sb, user } = auth;

  const body = readBody(req);
  const meal = body?.meal;
  if (!MEAL_EN[meal]) return fail(res, 400, 'bad_request', 'meal must be b, l, d or s');
  const note = typeof body.note === 'string' ? body.note.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  const image = typeof body.image === 'string' && body.image ? body.image : null;
  if (image && (image.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(image))) return fail(res, 400, 'image_rejected');
  if (!image && !note) return fail(res, 400, 'bad_request', 'image or note required');

  // daily limit per user
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count, error: cErr } = await sb.from('ai_usage').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if (cErr) { console.error('usage count', cErr.message); return fail(res, 500, 'db_error'); }
  if ((count || 0) >= DAILY_LIMIT) return fail(res, 429, 'daily_limit', `Limit of ${DAILY_LIMIT} analyses per 24 hours reached`);
  const { error: iErr } = await sb.from('ai_usage').insert({ user_id: user.id });
  if (iErr) { console.error('usage insert', iErr.message); return fail(res, 500, 'db_error'); }

  const content = [];
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } });
  content.push({ type: 'text', text: buildPrompt(meal, note, !!image, buildContext(body.ctx)) });

  try {
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if the model declines, the API retries on a fallback model in the same call
      output_config: { effort: 'low', format: betaZodOutputFormat(MealEstimate) },
      messages: [{ role: 'user', content }],
    });
    if (response.stop_reason === 'refusal') return fail(res, 422, 'refused');
    const r = response.parsed_output;
    if (!r) return fail(res, 502, 'bad_output', 'Could not read the analysis');
    return send(res, 200, r);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(res, 429, 'rate_limited');
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('anthropic auth', e.message);
      return fail(res, 503, 'not_configured', 'Anthropic API key rejected');
    }
    if (e instanceof Anthropic.BadRequestError) {
      console.error('anthropic bad request', e.message);
      return fail(res, 400, image ? 'image_rejected' : 'bad_request');
    }
    if (e instanceof Anthropic.APIError) {
      console.error('anthropic api', e.status, e.message);
      return fail(res, 502, 'upstream_error');
    }
    console.error('analyze error', e?.message || e);
    return fail(res, 500, 'server_error');
  }
}
