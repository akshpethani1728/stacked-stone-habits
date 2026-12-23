# Stacked Stone

Daily discipline app built as a single-file mobile-first frontend with Supabase Auth/database and Vercel deployment.

Repository: https://github.com/akshpethani1728/stacked-stone-habits

## Current status

- Phase 1 is complete: fresh day-1 state, no demo history, since-aware progress, email sign-in with password setup, cloud sync, and account deletion.
- Phase 2 and Phase 3 features are not started.
- The app runs in local preview mode without Supabase. When Supabase env vars are configured, it switches to email verification and cloud sync automatically.
- GitHub is ready. The Supabase project is active. Vercel deployment is pending.

## Architecture

- `index.html` is the deployed frontend. `Stacked Stone app.html` is the same app kept as the working copy.
- `api/config.js` returns the public Supabase URL and anon key from Vercel environment variables.
- `api/delete-account.js` verifies the caller's Supabase session and deletes their auth user with the server-only service role key. The `user_state` row is removed by cascade.
- `supabase/schema.sql` creates `public.user_state`, row-level security policies, an `updated_at` trigger, and grants for `authenticated`/`service_role`.
- Each signed-in user has one `user_state` row containing the app's JSON state: routines, quick tasks, goals/milestones, settings, streaks, reminder flags, and quote index. `user_id`, `state jsonb`, and `updated_at` are sufficient; no extra category columns are needed.
- On sign-in, the app loads the cloud state if it exists; otherwise it uploads the current local state. This means signing in with the same email on another device restores the same data.
- A local owner key prevents one account's cached state from being uploaded to a different account on a shared browser.
- Changes save locally immediately and sync to Supabase after a 700 ms debounce. If two devices edit offline, the last write wins.
- Signing out clears local state. The cloud row remains until the account is deleted.

## Files

```text
.
├── index.html
├── Stacked Stone app.html
├── api/
│   ├── config.js
│   └── delete-account.js
├── supabase/
│   ├── config.toml
│   ├── schema.sql
│   └── migrations/
│       └── 20261223000000_user_state.sql
├── .env.example
├── .gitignore
├── package.json
├── vercel.json
└── stacked-stone-design-summary.xlsx
```

## 1. Create and configure Supabase

1. Create a project at https://supabase.com/dashboard.
2. Apply the schema. Either open **SQL Editor** and run `supabase/schema.sql`, or run `supabase db push` after linking the project.
3. Open **Project Settings > API** and copy:
   - Project URL -> `SUPABASE_URL`
   - `anon` public key -> `SUPABASE_ANON_KEY`
   - `service_role` secret key -> `SUPABASE_SERVICE_ROLE_KEY`
4. Configure email authentication in Supabase **Authentication > Providers > Email**:
   - Enable the Email provider and keep **Confirm email** enabled.
   - OTP expiry: 600 seconds. OTP length: 6 digits.
   - Password minimum length: 8 characters.
   - The app flow is: enter email -> verify 6-digit code -> create password -> continue. Returning users can also sign in with email + password.
5. Configure email delivery and the OTP template:
   - Supabase's free default email provider sends a sign-in link and does not allow template editing. The app supports clicking that link as a fallback and then prompts for password setup.
   - To send a 6-digit code, add a custom SMTP provider in **Authentication > Emails > SMTP Settings**, then edit the **Magic Link** template to include `{{ .Token }}` instead of only `{{ .ConfirmationURL }}`.
6. In Supabase **Authentication > URL Configuration**:
   - Set **Site URL** to your deployed URL, for example `https://stacked-stone.vercel.app`.
   - Add redirect URLs for `https://stacked-stone.vercel.app/**` and, for local development, `http://localhost:3000/**`.
   - If you use Vercel preview deployments, add those preview origins as redirect URLs too.

## 2. Deploy the frontend on Vercel

### Option A: GitHub + Vercel dashboard

1. Push this folder to the GitHub repository: https://github.com/akshpethani1728/stacked-stone-habits
2. In Vercel, choose **Add New > Project** and import that GitHub repository.
3. Keep the framework preset as **Other**. No build command is required.
4. Add these environment variables in Vercel for Production and Preview:

```text
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

5. Deploy. After the first deployment, add the Vercel domain to the Supabase Site URL and redirect URLs from step 1.

### Option B: Vercel CLI

```bash
vercel login
vercel link
vercel env add SUPABASE_URL
vercel env add SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel --prod
```

If PowerShell blocks the `vercel` script, run `vercel.cmd` instead.

## 3. Local development

```bash
copy .env.example .env
npm run dev
```

`npm run dev` runs `vercel dev`, which serves `index.html` and the `/api` functions together. If you open `index.html` directly from disk, `/api/config` is unavailable and the app stays in local preview mode.

## Security notes

- `SUPABASE_ANON_KEY` is public and safe to serve to the browser. Access is controlled by RLS.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. It is used only by `api/delete-account.js` and must never be exposed in the frontend.
- RLS allows users to select, insert, update, and delete only their own `user_state` row.
- The service role key is required for account deletion. Without it, the app shows an error instead of silently deleting only local data.
