# Deploying to production (Vercel + Neon)

Production is a **tagged release** running on Vercel, backed by a Postgres database on Neon.
**Staging** is `main`: every merge gets a Vercel preview deployment on a stable URL, migrated
automatically against a separate staging database. Pull request previews run against the same
staging database but never migrate it.

```
PR              -> Vercel preview   (staging DB, no migrations)
merge to main   -> Vercel preview   (staging DB, migrated)          = staging
merge release PR-> tag vX.Y.Z -> deploy.yml -> Vercel production    (production DB, migrated)
```

## What it costs

Both have free tiers that are enough to launch. Check the current limits before relying on
them.

- **Vercel Hobby** is free but is for **personal, non-commercial use** only. If the app earns
  money or becomes a business, move to Pro.
- **Neon Free** is a small Postgres that suspends when idle, so the first request after a quiet
  spell is slower. Its point-in-time-restore window is short on the free plan, so treat the
  database as needing its own backups (see _Backups_).

## 1. Neon (database)

1. Create a project at [neon.com](https://neon.com). Pick the region closest to your Vercel
   functions (Vercel's default function region is Washington, D.C.; you can change it in the
   project settings).
2. Production and staging need **separate data**. Create a second branch (or a second project)
   for staging while the database is still empty. **Never branch staging from production once
   it has user data**: that copies real people's data into staging.
3. For each, copy two connection strings from the dashboard (Connect):
   - the **pooled** one (host contains `-pooler`) → `DATABASE_URL`
   - the **direct** one → `DATABASE_URL_UNPOOLED` (migrations run over this)

   Both include `sslmode=require`; keep it.

The schema is created for you: the first deploy runs `npm run db:deploy`.

## 2. Vercel (hosting)

1. **Import the GitHub repository** as a new project (framework: Next.js, detected). The build
   command comes from `vercel.json` (`scripts/vercel-build.mjs`); leave it.
2. **Make `main` staging instead of production.** Vercel needs a real branch for production
   that you never push to:
   - create it once: `git push origin origin/main:refs/heads/production`
   - then **Project → Settings → Environments → Production → Branch Tracking** (older
     dashboards: Settings → Git → Production Branch) and set it to `production`.

   Now `main` is an ordinary preview branch, i.e. staging, and production only changes when a
   release is deployed. Do this **before** merging anything to `main`, or Vercel will try to
   deploy `main` to production.
3. **Environment variables** (Settings → Environment Variables). Set each for the scope shown:

   | Variable | Production | Preview | Notes |
   | --- | --- | --- | --- |
   | `DATABASE_URL` | production pooled URL | staging pooled URL | |
   | `DATABASE_URL_UNPOOLED` | production direct URL | staging direct URL | used by migrations |
   | `AUTH_SECRET` | random | a different random | `openssl rand -base64 32` |
   | `AUTH_URL` | `https://your-domain` | leave unset | previews derive it from the request |
   | `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | prod OAuth client | staging OAuth client | |
   | `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | prod OAuth app | staging OAuth app | optional |
   | `CONTACT_EMAIL` | your address | same | shown on the privacy policy and terms |
   | `ADMIN_EMAILS` | your sign-in email | your sign-in email | who can read and answer feedback at `/admin/feedback` |

   Mark secrets as **Sensitive**. Don't reuse the production `AUTH_SECRET` or OAuth clients for
   previews.
4. **Domain:** add your domain under Settings → Domains and set `AUTH_URL` to it.
5. **Deployment protection:** keep Vercel Authentication on for Preview so staging isn't public.

## 3. Sign-in (OAuth)

Create one OAuth client per environment (production, and one for staging).

**Google** ([console](https://console.cloud.google.com/apis/credentials))

- Authorised redirect URI: `https://your-domain/api/auth/callback/google`. For staging use
  your stable `main` preview URL (Vercel → Deployments → the `main` branch URL, ending
  `-git-main-…vercel.app`). Pull request preview URLs change every time, so signing in on a
  PR preview isn't supported; test sign-in on staging.
- **OAuth consent screen → Publish app** (move from _Testing_ to _In production_). The app
  only requests `openid`, `email` and `profile`, which need no Google verification review.
  Fill in the app name, support email, your domain, and the **privacy policy**
  (`https://your-domain/privacy`) and **terms** (`https://your-domain/terms`) links.

**GitHub** (Settings → Developer settings → OAuth Apps)

- Callback URL: `https://your-domain/api/auth/callback/github`.

## 4. Deploy credentials for GitHub Actions

Releases deploy themselves via `.github/workflows/deploy.yml`. In the GitHub repo
(Settings → Secrets and variables → Actions) add:

| Kind | Name | Where to get it |
| --- | --- | --- |
| Secret | `VERCEL_TOKEN` | Vercel → Account Settings → Tokens |
| Secret | `VERCEL_ORG_ID` | Vercel → team Settings → _Team ID_ (for a personal account, your user id from `.vercel/project.json` after `npx vercel link`) |
| Secret | `VERCEL_PROJECT_ID` | Vercel → project Settings → _Project ID_ |
| Variable | `PRODUCTION_URL` | your public origin, e.g. `https://prepareloop.example.com` |

To make each release wait for your approval, put the deploy job behind a GitHub Environment
with required reviewers (available for private repositories on paid GitHub plans).

Without the secrets, releases are still tagged and the Docker image is still published, but the
deploy job is skipped with a notice.

## 5. Shipping

1. Merge pull requests with conventional titles (`fix:`, `feat:`, `feat!:`).
2. release-please keeps a **"chore(main): release X.Y.Z"** pull request open. When you want to
   ship, merge it.
3. That creates the tag `vX.Y.Z` and GitHub Release, publishes the Docker image, and runs the
   deploy: Vercel builds the tag, migrates the production database, then promotes it. The job
   finishes once `/api/health` reports `X.Y.Z`.
4. For the launch, set the version with `Release-As: 1.0.0` (see the README's _Releases_).

If the migration or build fails, the previous deployment keeps serving and the job goes red.

## Rolling back

- **Fastest:** Vercel → Deployments → pick the previous production deployment → _Instant
  Rollback_. No rebuild, no database change.
- **Or** run **Actions → Deploy → Run workflow** with an older tag (this rebuilds that version).

The database only moves forward. That's safe because every migration is written to work with the
previous release too (add first, remove in a later release; see the README's _Migrations_).
If a migration was destructive, restore from a backup instead.

## Backups

The app lets each person export their own data (Settings → Backup), but that isn't a database
backup. Use Neon's point-in-time restore (check the window your plan gives) and, for anything
longer, a scheduled `pg_dump` of the production database to storage you control.

## Checking it works

- `https://your-domain/api/health` → `{"status":"ok","version":"X.Y.Z",…}`
- Sign in with a fresh Google account, complete onboarding, add a problem.
- Settings → Delete account removes that account.
- `https://your-domain/privacy` and `/terms` load while signed out.
- Vercel → Logs: unhandled errors appear as one JSON line each (`"level":"error"`).

## Self-hosting instead

The same image runs anywhere Docker does: `docker run -p 3000:3000 -v prepare-loop:/data
--env-file .env ghcr.io/<owner>/prepare-loop:latest`. With the default SQLite database it
migrates itself on start; with Postgres, the container's start command runs the release
step first (`npm run db:deploy`). See the README for configuration.
