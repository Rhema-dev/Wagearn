# Wagearn

Wagearn is a private earnings challenge app. Create a round, invite friends, record income in your ledger, and follow the results through peer review, a leaderboard, and Financial Wrapped.

## Run the app

Use Node.js 22.12 or newer. On Windows PowerShell, use `npm.cmd` if script execution blocks `npm.ps1`.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The landing page and [interactive demo](http://localhost:3000/demo) run without credentials. Demo users and earnings are fictional.

### Enable the full workspace

1. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and start Docker or a supported container runtime. Run `supabase start` from this folder. It applies the versioned migrations from `supabase/migrations`.
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `supabase status`. Use the local anon key if the CLI supplies legacy keys.
3. Set `SUPABASE_SERVICE_ROLE_KEY` to the local service role key for Storage validation and cleanup. Set `NEXT_PUBLIC_SITE_URL` to the site origin you will actually open in your browser. Keep the service role key server-side.
4. Restart Next.js after changing environment variables. Register at `/signup` and verify the email through the local mail inbox listed by `supabase status`. Complete your profile and create a scheduled challenge so friends have time to join.
5. For Google OAuth, configure the Google provider in your isolated or hosted Supabase project. Register the Supabase-provided callback URI with Google and allow `http://localhost:3000/auth/callback` or your deployed equivalent in Supabase. [Supabase Google OAuth guide](https://supabase.com/docs/guides/auth/social-login/auth-google)

The App Router uses cookie-based `@supabase/ssr` clients and Next.js Proxy refreshes the session. Protected reads and writes still rely on RLS and authorized database functions. [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&package-manager=npm&queryGroups=framework&queryGroups=package-manager)

### Fictional records

`supabase/demo.sql` inserts six fictional profiles, three challenges, 36 ledger entries, submissions, a dispute, rank history, Wrapped reports, and example notifications. It is excluded from normal migrations. To load the fixtures, run `psql "$WAGEARN_TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo.sql` against your disposable local stack. On PowerShell, use `$env:WAGEARN_TEST_DB_URL`. These fixtures contain no sign-in credentials or real payment proofs. The public `/demo` works independently and is the quickest way to explore the interface.

## Verification

```sh
npm run db:types
npm run typecheck
npm run lint
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

- `test:db` loads the same migrations into isolated PostgreSQL with PGlite. It covers ownership and RLS, Realtime topic policy, proof authorization, locked rules, review conflicts, frozen currency conversion, submission corrections, scheduling boundaries, final standings, Wrapped, and rematches.
- `test:db:concurrency` uses independent native PostgreSQL connections to race invitation redemption, approval, and finalization. Run it in a fresh disposable PostgreSQL cluster with `WAGEARN_RACE_DB_URL` pointing to an empty local database named `wagearn_race`. The suite provisions test roles and schemas, so use a dedicated cluster.
- The default browser suite runs against the production build. It tests the public demo, mobile navigation, exports, and session-protected endpoints. An installed Edge browser can be used by setting `WAGEARN_E2E_CHANNEL=msedge`.
- To run the two-account browser test, configure the app for a disposable **localhost Supabase** stack. Set `WAGEARN_E2E_SUPABASE=1`, `WAGEARN_TEST_DB_URL` to its local PostgreSQL connection string, and `WAGEARN_E2E_ORIGIN` if using an already running Next.js server. Rebuild with the local public settings. The test creates synthetic users and advances only its fixture challenge to exercise submission and review deadlines. It checks Auth, invitations, real Storage uploads, verification, scores, disputes, Wrapped, and rematch. The test uses admin email confirmation to avoid dependence on delivery timing.

## Deploy with Supabase and Vercel

1. Create a dedicated Supabase project and copy its project ref from the dashboard URL. From the Wagearn folder, sign in to the Supabase CLI, link that project, and preview the pending migrations before applying them. Use `supabase.cmd` in Windows PowerShell if script execution blocks `supabase.ps1`. [Supabase migration workflow](https://supabase.com/docs/guides/deployment/database-migrations)

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push --linked --dry-run
   supabase db push --linked
   ```

   On a fresh project, the preview starts with `202612080001_schema.sql` and includes `202612220001_earning_days.sql`. If the SQL Editor reports `relation "public.competitions" does not exist`, the earning-days migration was run before the base schema or in a different project. The CLI applies the pending migration files in order and records them in the hosted project's migration history. Verify `wagearn-lifecycle` in the Supabase Cron dashboard. The job runs every minute and records hourly live snapshots. [Supabase Cron](https://supabase.com/docs/guides/cron/install)
2. Configure Supabase Auth Site URL, the `/auth/callback` allowed redirect, a production email sender, and Google OAuth if used. Copy the signup and recovery templates from `supabase/templates` into the corresponding email template settings for server-side confirmation. Set the API schemas to expose the application’s `public` schema and keep the `private` schema outside the API. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
3. Import this project into Vercel as a Next.js app. Set the variables from `.env.example` using the dedicated project and deployed origin. Create a random `CRON_SECRET` for Vercel’s authenticated evidence cleanup job. Configure a separate Supabase project for preview deployments that will use live data. [Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json)
4. After deployment, exercise registration, invitation redemption, proof upload/download with separate users, a private Realtime topic, notification preferences, and a complete short round in staging.

## Implementation notes and limits

- The referenced specification uses EarnLeague. The application uses the requested **Wagearn** name.
- Groups default to 250 participants. Operators can change `private.configuration.group_limit` for newly created or updated competitions. Head-to-head rounds have two participant slots. Links expire after seven days or at the start, whichever comes first. Rematches send at most 39 existing-member invitations in one operation, with additional invitations available from the Participants tab.
- Earnings use integer minor units, exact PostgreSQL conversion rates, and a fixed challenge timezone. Rankings use dense rank. Target competitions compare converted eligible earnings against the same target for each participant. The end and submission deadlines are exclusive. Independent foreign-currency review is required even in trust mode.
- Signed upload tickets support up to five evidence files per transaction and 10 MB per file. Use `WAGEARN_PROOF_MAX_BYTES` to set a lower limit. Images can be redacted before upload. PDFs should be redacted in a document editor first. PNG share cards conceal exact amounts and other participants’ names by default.
- Wrapped uses immutable financial snapshots. Private client and source labels are available in personal analytics. The recap omits those labels because they are absent from submitted snapshots. Historical rank charts depend on the scheduled snapshot history available for the round.
- Reports and account deletion requests use an operator queue in the database. The MVP includes profile-image and cover-image URLs, in-app notifications, and manual moderation. The privacy and terms pages are drafts for legal review.

See [the architecture and route map](docs/architecture.md) and [security and privacy operations](docs/security.md).

## Roadmap

- Add an operator UI for moderation and account deletion processing.
- Add opt-in email updates, structured analytics across longer date ranges, and additional ISO currency coverage.
- Add CI jobs against a disposable Supabase stack for full service integration and load testing.
