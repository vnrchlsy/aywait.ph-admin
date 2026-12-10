# aywait.ph-admin

Moderator site for AyWait PH: report queue, add from a public post, edit/remove reports, disputes (uphold or reject). Only users whose profile role is `admin` can use it.

## Local development

1. Start the backend first (from `../aywait.ph-backend`): `pnpm db:start`, then `pnpm db:reset` and `pnpm dev:users`. Run `pnpm db:types` there to refresh `src/lib/database.types.ts`.
2. Copy `.env.example` to `.env.local` and fill in the values from `pnpm supabase status -o env` in the backend (`API_URL` -> `NEXT_PUBLIC_SUPABASE_URL`, `ANON_KEY` -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SERVICE_ROLE_KEY` -> `SUPABASE_SERVICE_ROLE_KEY`). Set `NEXT_PUBLIC_DEV_LOGIN=true` to get the email/password dev sign-in.
3. `pnpm install`, then `pnpm dev` (http://localhost:3001; the public site runs on 3000).

Dev users (password: `DEV_USER_PASSWORD` in `../aywait.ph-backend/.env`):

- `admin@aywait.test`: admin, can use this site
- `passenger@aywait.test`: passenger, sees "No access"

Tests: `pnpm test` (vitest), `pnpm test:e2e` (Playwright; resets and reseeds the local backend DB first and also starts the public site from `../aywait.ph-frontend` on port 3000).

## Environment variables

| Variable | Local (`.env.local`) | Production (Vercel) |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `http://127.0.0.1:54321` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | local anon key | the project's anon (public) key |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3001` | `https://admin.aywait.ph` (this site; used for sign-in redirects) |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://aywait.ph` (public site; used for "view on site" links) |
| `NEXT_PUBLIC_DEV_LOGIN` | `true` | **unset** (the dev sign-in is for the local stack only) |
| `SUPABASE_SERVICE_ROLE_KEY` | local service role key (e2e tests only) | **do not set** |
| `SMTP_HOST` / `SMTP_PORT` | `127.0.0.1` / `54325` (local mail catcher, Mailpit UI at `http://127.0.0.1:54324`) | your SMTP provider |
| `SMTP_USER` / `SMTP_PASS` | blank (no auth) | your SMTP credentials |
| `SMTP_FROM` | `AyWait PH <no-reply@aywait.local>` | e.g. `AyWait PH <no-reply@aywait.ph>` |

- The admin site never uses the service role key: every query runs as the signed-in moderator under RLS. Locally only the e2e tests read it from `.env.local`. Don't add it to the admin Vercel project.
- Dispute proof photos are deleted 28 days after a decision, in the background after any admin page loads, with the moderator's own session (admins may delete in the `dispute-proof` bucket). There is no scheduled job: deletion runs only when a moderator uses the admin site, so someone must sign in at least every couple of days to keep the Privacy notice's promise that photos are gone within 30 days of a decision.
- SMTP sends the dispute outcome email (Uphold / Reject, and Remove on a report page, which closes its open dispute as upheld). If a send fails the decision still stands and the screen shows "Email not sent".
- A missing required variable fails with an error naming it. The `NEXT_PUBLIC_*` values must be present at build time.
- Node: the scripts set `NODE_OPTIONS=--experimental-websocket` for Node 20 (supabase-js needs a global `WebSocket`); harmless on Node 22+.

## Deploying

1. Set up the Supabase project first (see "Deploying" in `../aywait.ph-backend/README.md`), including `https://admin.aywait.ph/auth/callback` in the Auth redirect URLs.
2. Create a separate Vercel project for this repo with the production variables above.
3. Make yourself admin: sign in once (on either site) with Google so your profile exists, then in the Supabase SQL editor:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = '<your email>');
   ```

## Notes

- "View screenshot" in the queue opens the evidence in a new tab. HEIC screenshots (common from iPhones) preview only in Safari; other browsers download the file instead, so open it in Safari or an image viewer to check it.
