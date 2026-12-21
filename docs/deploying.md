# Putting MTGPod online

The site runs on Vercel's free Hobby plan, with its database on Neon's free
plan. Both cost nothing and need no card. Vercel's Hobby plan is for personal,
non-commercial projects, which this is.

## How the pieces fit

- **Vercel serves the pages.** It builds the client (`bun run build`) into
  `dist/` and serves those files itself. The settings are in `vercel.json`.
- **One function answers the API.** A routing rule in `vercel.json` sends
  every request under `/api`, at any depth, to `api/index.js`. That file is
  in the repository, because Vercel builds a function only from a file it
  receives with the sources. It loads `.vercel-function/function.js`, which
  `bun run build:function` writes from the function's source,
  `server/vercel.ts`, and every project file it imports, combined into one
  file: Vercel packages a function as separate files, and Node.js cannot
  load their imports without file endings. The app is built once, when the
  function first wakes, and wakes again when needed.
- **The app updates the database itself.** There is no command line on Vercel,
  so when the function wakes there, `server/startup.ts` creates the sign-in
  service's tables where they are missing and applies every migration the
  database has not seen. The migrations travel inside the app as
  `drizzle/migrations.ts`, which `bun run db:export` writes from the migration
  files.
- **Neon holds the database.** Its free plan sleeps the database after five
  minutes without a request and wakes it at the next one.

## What you do, once

### 1. Make the database on Neon

1. Sign up at [neon.com](https://neon.com) (signing in with GitHub is fine).
2. Create a project. Choose the region **AWS Asia Pacific (Singapore)**, which
   is the region the function runs in (`regions` in `vercel.json`), so the two
   sit close together.
3. Open the project's connection details. Copy the **pooled** connection
   string, the one whose host ends in `-pooler`. Keep it private: it holds the
   database's password.

### 2. Make the site on Vercel

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account.
2. Choose **Add New → Project** and import the `vitoabella/MTGPod` repository.
   Vercel reads `vercel.json`, so no settings need changing.
3. Before you deploy, open **Settings → Environment Variables** and add these
   for both Production and Preview:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The pooled connection string from Neon |
   | `BETTER_AUTH_SECRET` | A long random string. Make one with `bun -e "console.log(crypto.getRandomValues(new Uint8Array(32)).reduce((text, byte) => text + byte.toString(16).padStart(2, '0'), ''))"` |
   | `ANTHROPIC_API_KEY` | Optional. The app's model key, as in your `.env`. `AI_BASE_URL` and `AI_MODEL` can be set the same way. |
   | `GOOGLE_CLIENT_ID` | Optional. The client id of a Google OAuth client. Set both Google variables to connect Google sign-in. |
   | `GOOGLE_CLIENT_SECRET` | Optional. The client secret of the same Google OAuth client. |

   Google sign-in stays off until both `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET` are set; until then the sign-in screen keeps its
   preview of Google. To connect it, create an OAuth client for a Web
   application in Google Cloud Console and register
   `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI,
   where `BETTER_AUTH_URL` is the site's address (`https://<project>.vercel.app`
   or your own domain); use the `BETTER_AUTH_URL` from your `.env` for local
   development. Add the two values to Vercel as well, then deploy again.

4. Deploy. Vercel builds the pages and the function. The first request wakes
   the function, which then brings the empty database up to date.
5. Open the site at the address Vercel shows (`<project>.vercel.app`). The
   health check at `/api/health` should say that the database is connected.

### 3. Appoint the first administrator

The live site starts empty. Create your account on it first, then appoint it
from your computer. The command uses the app's database, so give it Neon's
connection string for that one command:

```powershell
$env:DATABASE_URL = "<the pooled connection string from Neon>"
bun run admin:grant <the email you signed up with>
Remove-Item Env:DATABASE_URL
```

## Keeping the site up to date

- **A change to the tables:** run `bun run db:generate`, then
  `bun run db:migrate`, then `bun run db:export`. A test fails if the last
  step is forgotten. Push to `main`, and Vercel deploys it. The new migration
  is applied the next time the function wakes.
- **Any other change:** push to `main`.

## Running it somewhere else

The app can also run as a program that is always on, from the `Dockerfile`, on
any server. There, set `UPDATE_DATABASE_ON_START=1` to get the same start-up
update of the database, and serve the built pages from the program itself, as
`server/index.ts` does.

## Your own address

The site has a free address on `vercel.app`. To use a domain of your own,
add it under **Settings → Domains** in Vercel, then set `BETTER_AUTH_URL` to
`https://<your domain>` for Production and deploy again. Signing in needs
this, because the address is part of how sessions are checked.

## If something does not work

- **The site fails to load or the API answers with an error:** open the
  deployment in Vercel, choose **Functions**, and read the logs.
- **"DATABASE_URL is not set":** the environment variable is missing. Add it
  and deploy again.
- **The database cannot be reached:** check in Neon that the project is not
  suspended and that the connection string is the pooled one. Neon's free plan
  stops a project that uses more than its monthly allowance.
- **Signing in fails after a change of address:** `BETTER_AUTH_URL` does not
  match the address in the browser.

## The free plans' limits

For a hundred visitors a month, both plans have far more room than needed.

- **Neon's free plan** allows 100 compute hours a month, 1 GB of storage and
  5 GB of transfer. Its compute sleeps after five idle minutes, so a short
  visit uses a few minutes of it.
- **Vercel's Hobby plan** is for one developer and personal use. Its limits
  are far above this site's needs, and Vercel shows them under **Usage**.
