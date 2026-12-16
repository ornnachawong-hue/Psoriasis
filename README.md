# บันทึกสะเก็ดเงิน (Psoriasis Tracker)

A Thai-language weekly self-tracking website for people with psoriasis, built from the Claude artifact of the same name. Users log their skin, weight, waist, lifestyle and mood, and see trends and advice. They can also copy a summary for their doctor, check for obesity, track exercise, and photograph meals for an AI estimate of how healthy each meal is.

```
.
├── frontend/   Website (Vite, plain JavaScript). Vercel project #1
├── backend/    API (Vercel serverless functions, Node). Vercel project #2
└── supabase/   Database schema (migrations) + config. Supabase project
```

## How the pieces fit

```
Browser ──(email + password login)──► Supabase Auth
   │
   │  HTTPS + the user's access token
   ▼
backend (Vercel)
   ├── /api/state         GET / PATCH / DELETE the user's data ──► Supabase Postgres (Row Level Security)
   ├── /api/analyze-meal  meal photo or text ──► Anthropic API (Claude) ──► estimate back to the browser
   └── /api/health        configuration check
```

* **Login:** email and password through Supabase Auth. Each new account confirms its email address first.
* **Privacy:** every table has Row Level Security, so a user can read and write only their own rows. The backend acts as the signed-in user and has no admin key.
* **AI:** the Anthropic API key is stored only on the backend. Each user gets `AI_DAILY_LIMIT` meal analyses per 24 hours (30 by default) to keep costs under control. The default model is `claude-opus-5-5`; set `ANTHROPIC_MODEL` to change it.
* **Auto-deploy:** both Vercel projects and the Supabase project are linked to this GitHub repo. A push to `main` deploys the frontend, the backend and any new database migrations. Here `main` means the repo's default branch (GitHub → Settings → General → Default branch); if yours has another name, use that name wherever this README says `main`, including the Supabase production branch below. Vercel deploys the default branch to production.

---

## One-time setup

You need accounts on **GitHub**, **Supabase**, **Vercel** and the **Anthropic Console** (console.anthropic.com).

### 1. Supabase (database + login)

1. Create a new project at supabase.com. Choose the Singapore region (closest to Thailand) and save the database password.
2. **Link the GitHub repo, so migrations run automatically:**
   Project Settings → **Integrations** → **GitHub** → Authorize → choose this repository.
   * Supabase directory: `supabase`
   * Production branch: `main`
   * Turn on **Deploy to production**.

   From now on, a push to `main` applies any new file in `supabase/migrations/`.
   *If you'd rather not link it:* open **SQL Editor**, paste in all of `supabase/migrations/20261210000000_init.sql`, and click Run once.
3. **Auth settings:** Authentication → **URL Configuration**
   * Site URL: your frontend URL (for example `https://psoriasis-frontend.vercel.app`). Fill this in after step 4.
   * Redirect URLs: add the same URL and `http://localhost:5173`.
4. Authentication → **Sign In / Providers** → Email: keep **Confirm email** on. Set the minimum password length to 8.
5. Authentication → **Emails** → **SMTP Settings**: Supabase's built-in email sender only allows a few emails per hour. Before real users sign up, connect your own SMTP service (for example Resend, Brevo or Gmail SMTP). Otherwise confirmation and password-reset emails will stop arriving.
6. Project Settings → **API Keys**: copy the **Project URL** and the **anon / publishable** key. Never use the `service_role` / secret key in this app.

### 2. Anthropic API key

console.anthropic.com → API Keys → Create key. Add credit or a payment method under Billing. You may want a monthly spend limit there as well.

### 3. Vercel: backend project

1. Vercel → **Add New → Project** → import this GitHub repo.
2. **Root Directory:** `backend`. Framework Preset: **Other**. Leave the build settings empty. (`backend/vercel.json` forces these settings anyway, so a project that was created with the Vite preset by mistake still builds.)
3. Deploy once, even before the variables are set, so you get the backend's URL (for example `https://psoriasis-backend.vercel.app`). You need it for the frontend.

### 4. Vercel: frontend project

1. Vercel → **Add New → Project** → import **the same repo again**.
2. **Root Directory:** `frontend`. Vercel detects **Vite** on its own (build `npm run build`, output `dist`).
3. Deploy once to get the frontend's URL (for example `https://psoriasis-frontend.vercel.app`).

### 5. Environment variables

Set these in each Vercel project → **Settings → Environment Variables**. Tick all three environments (Production, Preview, Development) for each one.

**A variable change only applies after a redeploy:** Deployments → ⋯ on the latest deployment → **Redeploy**.

#### Where each value comes from

| Value | Where to find it |
|---|---|
| Supabase Project URL | Supabase → Project Settings → **Data API** (or **API**) → Project URL, e.g. `https://abcdefghijkl.supabase.co` |
| Supabase anon key | Supabase → Project Settings → **API Keys** → the `anon` key (starts with `eyJ…`) or the **publishable** key (starts with `sb_publishable_…`). Never use the `service_role` / secret key. |
| Anthropic API key | console.anthropic.com → API Keys (starts with `sk-ant-…`) |
| Backend URL | Vercel → backend project → **Domains** on the project page. Use the short production domain, not a deployment link. |
| Frontend URL | Vercel → frontend project → **Domains** on the project page. Use the short production domain, not a deployment link. |
| Frontend project name | Vercel → frontend project → Settings → General → Project Name (e.g. `psoriasis-frontend`) |

#### Backend project (`backend/`)

| Name | Required | What to put | Example |
|---|---|---|---|
| `SUPABASE_URL` | yes | Supabase Project URL | `https://abcdefghijkl.supabase.co` |
| `SUPABASE_ANON_KEY` | yes | Supabase anon / publishable key | `eyJhbGciOi…` |
| `ANTHROPIC_API_KEY` | yes, for meal analysis | Anthropic API key | `sk-ant-…` |
| `ALLOWED_ORIGINS` | yes | Every frontend address that may call the API, comma-separated, each starting with `https://` and with **no trailing `/`** | `https://psoriasis-frontend.vercel.app,http://localhost:5173` |
| `ALLOW_VERCEL_PREVIEWS` | recommended | The frontend's **project name**. Lets every deployment link of the frontend (`https://<project name>-<random>-<team>.vercel.app`) call the API, not just the production domain. | `psoriasis-frontend` |
| `AI_DAILY_LIMIT` | no | Meal analyses per user per 24 hours. Default `30`. | `30` |
| `ANTHROPIC_MODEL` | no | Claude model for meal analysis. Default `claude-opus-5-5`. | `claude-opus-5-5` |

#### Frontend project (`frontend/`)

| Name | Required | What to put | Example |
|---|---|---|---|
| `VITE_SUPABASE_URL` | yes | Same Supabase Project URL as the backend | `https://abcdefghijkl.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | yes | Same anon / publishable key as the backend | `eyJhbGciOi…` |
| `VITE_API_URL` | yes | The backend URL, with **no trailing `/`** and no `/api` | `https://psoriasis-backend.vercel.app` |

The frontend's variables are baked in when it builds, so after changing them you must redeploy the **frontend**. After changing the backend's variables, redeploy the **backend**.

#### Then finish Supabase

Put the frontend URL into Supabase → Authentication → URL Configuration → **Site URL** and **Redirect URLs** (step 1.3), so the confirmation and password-reset emails link back to your site.

#### Check it

* Open `https://<backend URL>/api/health`. It should show `"supabase":true,"anthropic":true` and `"corsOrigins"` of 1 or more.
* Open the frontend's production URL and log in.

**Optional:** in each Vercel project → Settings → Git, turn on "Skip deployments when there are no changes to the root directory", so a frontend-only commit doesn't rebuild the backend, and the reverse.

### 6. Try it

Open the frontend URL → สมัครสมาชิก (sign up) → confirm the email → เข้าสู่ระบบ (log in) → fill in the profile → make your first weekly entry.

---

## Troubleshooting

**"โหลดข้อมูลไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่" right after logging in.** Login worked, but the browser could not reach the backend. Open the browser console (F12 → Console): the app logs the backend URL it tried and the address it was called from. Then check, in order:

1. The address in your browser bar is allowed. A deployment link such as `https://psoriasis-frontend-abc123xyz-myteam.vercel.app` is a different address from the production domain. Either open the production domain, or set the backend's `ALLOW_VERCEL_PREVIEWS` to the frontend's project name, or add that exact address to `ALLOWED_ORIGINS`.
2. You redeployed the backend after changing its variables.
3. The frontend's `VITE_API_URL` is the backend URL with no trailing `/`, and you redeployed the frontend after setting it. Open that URL + `/api/health` to check it works.
4. The backend has no **Deployment Protection** blocking visitors: backend project → Settings → Deployment Protection. If Vercel Authentication is on, the browser gets a Vercel login page instead of the API.

**"เว็บไซต์ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL…"** The frontend was built without its variables. Add them (step 5) and redeploy the frontend.

**Confirmation or password-reset emails link to the wrong site, or don't arrive.** Check Supabase's Site URL and Redirect URLs (step 1.3) and set up your own SMTP (step 1.5).

## Moving data over from the Claude artifact

In the old artifact, go to **ฉัน → คัดลอกข้อมูลทั้งหมด (JSON)**. On the website, go to **ฉัน → นำเข้าข้อมูล**, paste the JSON and press **นำเข้า**. Records that already exist are kept as they are.

## Local development

```bash
cd backend && npm install && cp .env.example .env.local   # fill in values
npx vercel dev --listen 3001
```

```bash
cd frontend && npm install && cp .env.example .env.local  # VITE_API_URL=http://localhost:3001
npm run dev                                               # http://localhost:5173
```

Put `http://localhost:5173` in the backend's `ALLOWED_ORIGINS` for local work.

## Changing the database later

Add a new file in `supabase/migrations/` named `YYYYMMDDHHMMSS_description.sql`. Never edit a migration that has already run. When it is pushed to `main`, the Supabase GitHub integration applies it.

## Medical disclaimer

The app gives general advice only. It does not diagnose or treat. In an emergency call 1669. For mental health support call 1323.
