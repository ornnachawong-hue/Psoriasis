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
* **Auto-deploy:** both Vercel projects and the Supabase project are linked to this GitHub repo. A push to `main` deploys the frontend, the backend and any new database migrations.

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
   * Site URL: your frontend URL (for example `https://psoriasis-frontend.vercel.app`). Fill this in after step 3.
   * Redirect URLs: add the same URL and `http://localhost:5173`.
4. Authentication → **Sign In / Providers** → Email: keep **Confirm email** on. Set the minimum password length to 8.
5. Authentication → **Emails** → **SMTP Settings**: Supabase's built-in email sender only allows a few emails per hour. Before real users sign up, connect your own SMTP service (for example Resend, Brevo or Gmail SMTP). Otherwise confirmation and password-reset emails will stop arriving.
6. Project Settings → **API Keys**: copy the **Project URL** and the **anon / publishable** key. Never use the `service_role` / secret key in this app.

### 2. Anthropic API key

console.anthropic.com → API Keys → Create key. Add credit or a payment method under Billing. You may want a monthly spend limit there as well.

### 3. Vercel: backend project

1. Vercel → **Add New → Project** → import this GitHub repo.
2. **Root Directory:** `backend`. Framework Preset: **Other**. Leave the build settings empty. (`backend/vercel.json` forces these settings anyway, so a project that was created with the Vite preset by mistake still builds.)
3. **Environment Variables** (see `backend/.env.example`):

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | Supabase Project URL |
   | `SUPABASE_ANON_KEY` | Supabase anon / publishable key |
   | `ANTHROPIC_API_KEY` | your Anthropic key |
   | `ALLOWED_ORIGINS` | your frontend URL, e.g. `https://psoriasis-frontend.vercel.app` (comma-separate several). Set it after step 4 if you don't know it yet |
   | `AI_DAILY_LIMIT` | optional, default `30` |
   | `ANTHROPIC_MODEL` | optional, default `claude-opus-5-5` |
   | `ALLOW_VERCEL_PREVIEWS` | optional: the frontend's Vercel project name, so its preview deployments can call the API |

4. Deploy. Then open `https://<backend>.vercel.app/api/health`. It should show `"supabase":true,"anthropic":true`.

### 4. Vercel: frontend project

1. Vercel → **Add New → Project** → import **the same repo again**.
2. **Root Directory:** `frontend`. Vercel detects **Vite** on its own (build `npm run build`, output `dist`).
3. **Environment Variables** (see `frontend/.env.example`):

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Supabase Project URL |
   | `VITE_SUPABASE_ANON_KEY` | Supabase anon / publishable key |
   | `VITE_API_URL` | backend URL, e.g. `https://psoriasis-backend.vercel.app` (no trailing `/`) |

4. Deploy.
5. Put the frontend URL into the backend's `ALLOWED_ORIGINS` and Supabase's Site URL (step 1.3), then redeploy the backend: Deployments → ⋯ → Redeploy.

**Optional:** in each Vercel project → Settings → Git, turn on "Skip deployments when there are no changes to the root directory", so a frontend-only commit doesn't rebuild the backend, and the reverse.

### 5. Try it

Open the frontend URL → สมัครสมาชิก (sign up) → confirm the email → เข้าสู่ระบบ (log in) → fill in the profile → make your first weekly entry.

---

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
