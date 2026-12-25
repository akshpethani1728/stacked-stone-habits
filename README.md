# Stacked Stone

Daily discipline app built as a single-file mobile-first frontend with Supabase Auth/database and Vercel deployment.

Repository: https://github.com/akshpethani1728/stacked-stone-habits

## Current status

- The app is deployed at https://stacked-stone-habits.vercel.app with cloud sync, account deletion, and an installable offline PWA shell.
- The primary auth flow is link-first: enter email, click the verification button in the email, create a password, and continue. Returning users can sign in with their password or request a new link.
- An optional 6-digit code fallback remains available if the Supabase email template also includes `{{ .Token }}`.
- Supabase's built-in email sender only delivers to organization team members and is capped at 2 emails per hour. Custom SMTP is required before friends or the public can sign in by email.
- The app runs in local preview mode without Supabase. When Supabase env vars are configured, it switches to email verification and cloud sync automatically.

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
   - Link/OTP expiry: 3600 seconds or longer is recommended. If you keep the optional code fallback, OTP length must be 6 digits.
   - Password minimum length: 8 characters.
   - The app flow is: enter email -> click the verification button in the email -> create password -> continue. Returning users can sign in with email + password or request another link.
5. Configure email delivery and templates:
   - Supabase's built-in email sender only delivers to organization team addresses and is limited to 2 emails per hour, so it cannot email friends or the public. Add a custom SMTP provider under **Authentication > Emails > SMTP Settings** (for example Brevo, Resend with a verified domain, SendGrid, or Gmail with an app password).
   - After custom SMTP is enabled, raise **Authentication > Rate Limits > Emails per hour** to a suitable value (for example 30 or more).
   - Keep the email templates link-based using `{{ .ConfirmationURL }}` with a clear clickable button. The app handles the redirect and sends new accounts to password setup; returning accounts are signed in directly.
   - Optional: include `{{ .Token }}` in the template if you want the "Have a 6-digit code instead?" fallback to work. The primary UI does not require a code.
6. In Supabase **Authentication > URL Configuration**:
   - Set **Site URL** to your deployed URL, for example `https://stacked-stone-habits.vercel.app`.
   - Add redirect URLs for `https://stacked-stone-habits.vercel.app/**` and, for local development, `http://localhost:3000/**`.
   - If you use Vercel preview deployments, add those preview origins as redirect URLs too.
   - The app sends `emailRedirectTo` as the current app origin; links expire if they are not opened before the configured expiry.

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
