# Vibe Code Boilerplate

Instructions for AI coding agents working in this repository. OpenCode, Claude Code,
Copilot and other agents read this file automatically.

The project is a React web app with a separate API server and a Postgres database.
`setup.ps1` installs everything it needs.

## Start here

1. If `node_modules` is missing, Postgres is not running, or you are unsure whether
   the project is set up, run the installer. It is safe to run again and resumes
   where it stopped:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup.ps1 -NonInteractive -NoBrowser
   ```

   Add `-Agent opencode` or `-Agent claude` for the agent you are running in, and
   `-SkipGithub` unless the user asked to publish the repository.
2. If the installer ends with **Left for you**, show that list to the user exactly
   as printed and wait. Do not work around a missing key or sign-in.
3. If `PRODUCT.md` does not exist, suggest running `/impeccable init` once.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | API server and web app together |
| `bun run dev:api` / `bun run dev:web` | One of them on its own |
| `bun run typecheck` | Type-checks client and API |
| `bun run test` | Runs the tests (Vitest) |
| `bun run scan` | Trivy and OpenGrep security scans |
| `bun run build` | Builds the client into `dist/` |
| `bunx auth@latest migrate --yes` | Applies Better Auth table changes |
| `bun run db:generate`, then `bun run db:migrate`, then `bun run db:export` | Turns a change to the tables in `server/schema.ts` into a migration file, applies it, then updates `drizzle/migrations.ts`, the copy of the migrations that the app applies itself where it runs as a function (on Vercel). A test fails if that copy is older than the migration files. |
| `.\setup.ps1 -Status` / `.\setup.ps1 -StopDev` | Setup progress / stop dev servers |
| `bun run admin:grant <email>` | Appoints an account as the site's administrator, by the email it signed up with. `admin:revoke <email>` removes one and `admin:list` lists them. The first administrator is appointed this way; the others on the Admin page |
| `/dev/trophies`, `/dev/pixels`, `/dev/board`, `/dev/profile` | Four galleries with sample data: every trophy and its award, every piece of pixel art, the tiered Pods board with its three climbs, and My profile (My Decks, the top of the page and the statistics page). In development they are open to the developer. On the live site they are open to a site administrator only, from the Admin page at `/admin` |

## Stack

| Need | Use | How |
| --- | --- | --- |
| Client | React, TypeScript, Vite | Code lives in `src/`. `@/` maps to `src/`. |
| Styling | Tailwind CSS 4 | Design tokens are CSS variables in `src/index.css`. |
| Components | shadcn/ui | `bunx shadcn@latest add <name>` adds to `src/components/ui`. |
| Blocks and animated components | Watermelon UI | Search it first with the `watermelon` MCP tools, then install with the command they return. |
| Icons | Icons8 | Find icons with the `icons8` MCP tools. `lucide-react` is only for icons inside shadcn components. |
| Spreadsheets | AG Grid (Community) | Register `AllCommunityModule` once and pass `theme={themeQuartz}`. |
| Node diagrams | ReactFlow (`@xyflow/react`) | Import its CSS. Put it inside a `light` container to keep the canvas light. |
| API | Hono on Bun | Routes go in `server/routes` and are mounted in `server/app.ts` through `createApp`. |
| Card data | Scryfall | Only `server/scryfall.ts` calls Scryfall. Follow https://scryfall.com/docs/api: name the app in `User-Agent`, keep to the rate limits, and show card images unaltered. |
| Auth | Better Auth | Server instance in `server/auth.ts`, client in `src/lib/auth-client.ts`. |
| Database | Postgres in Docker, with Drizzle | Tables are defined in `server/schema.ts`; migration files live in `drizzle/`. `server/db.ts` exposes `query()` and the Drizzle handle. Pods have owners, not accounts: whoever holds the pod's owner key owns it. The pod's invite link is the one link its creator sends to the players: whoever opens it can record games and claim a roster name with an account, and nothing more. |
| Model calls | Vercel AI SDK | `getModel()` in `server/ai.ts`. |
| UI design | Impeccable | Use `/impeccable <command> <target>` for UI work. Keep `PRODUCT.md` and `DESIGN.md` current. |
| Security | Trivy, OpenGrep, CodeQL | Run `bun run scan`. Project rules are in `opengrep.yml`. CodeQL runs on GitHub. |
| GitHub | GitHub MCP | Use it for issues and pull requests. |
| Hosting | Vercel | The live site runs on Vercel's free plan: one function, built from `server/vercel.ts`, answers every `/api` request with the app built in `server/live.ts`, and Vercel serves the built pages. `server/startup.ts` brings the database up to date when the function wakes. The settings are in `vercel.json`, and the steps to deploy are in `docs/deploying.md`. |

## Layout

```
src/                 Client: pages, components, hooks
  pages/             One file per page: home, create a pod, pod season page, pod settings, demo
  components/ui/     shadcn and Watermelon components
  lib/api.ts         The only code that calls the API
  lib/owner-key.ts   Stores a pod's owner key and invite key and puts them in request headers
  lib/utils.ts       cn() helper for class names
  lib/auth-client.ts Better Auth client
shared/              What the client and the API agree on: the API contract, seasons and statistics
server/              API
  app.ts             Builds the Hono app from its dependencies
  index.ts           Starts the server (also serves dist/ when it exists)
  schema.ts          The database tables (Drizzle)
  store.ts           Database access for pods, players and games
  site-store.ts      What the whole site shares: administrators, the announcement, the choices offered, fonts, icons, seasons
  scryfall.ts        The only code that calls Scryfall
  routes/            One file per group of routes
  auth.ts, ai.ts     Better Auth and model access
  vercel.ts          The Vercel function's source; `bun run build:function` combines it into .vercel-function/function.js
api/                 The Vercel function on the live site: index.js loads the combined code that `bun run build:function` writes
drizzle/             Migration files. Never edit them by hand; run bun run db:generate.
                     migrations.ts is their exported copy for the live site: run bun run db:export after generating.
docs/                Longer notes, such as docs/achievements.md, the draft trophy list
```

`shared/site.ts` holds the rules the API and the web app share for what the
site offers: the choices that may be switched off, the fonts and icon slots,
the seasons, and how an uploaded file is checked.

## Rules

1. **Secrets** belong in `.env` only. Never commit, print, or hard-code a key.
   OpenGrep blocks hard-coded secrets. A pod's owner key and invite key travel
   only in the header named in `shared/api.ts`, never in a URL path, a query
   string or a response body (each is handed back once when it is made, and
   travels in a link's `#` fragment, which never reaches the server).
2. **Ports** come from `.env` (`PORT`, `WEB_PORT`, `POSTGRES_PORT`). Never hard-code
   a port; another project on the machine may use the default.
3. **Same origin:** the browser calls `/api/...` only. Vite forwards those calls to
   the API server.
4. **TypeScript is strict.** Keep `bun run typecheck` passing.
5. **Before you report a task as done**, run `bun run typecheck` and `bun run test`.
   Run `bun run scan` as well when you add a dependency or touch anything
   security-related.
6. **Use bun** for installing packages and running scripts.
7. `src/App.tsx` holds the page routes (`/`, `/create`, `/:podName`, `/:podName/settings` and
   `/demo`). Add a new page under `src/pages/` and register it there. A pod's name is its
   address: `DisplayName#HashtagName`, unique over the site, with its `#` written `%23` in a
   link (`podPath()` in `src/lib/pod-view.ts`). The rules live in `shared/pod-name.ts`, and the
   API matches a name ignoring case.
8. The web app and the API share `shared/`. To change what the API sends or
   receives, change `shared/` first, then update both sides.

## Settings in `.env`

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL`, `POSTGRES_PORT` | Postgres connection and host port. They must agree. |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Better Auth. The secret is generated by `setup.ps1`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Google sign-in. Set both to connect Google; leave both unset for the preview. Register `<BETTER_AUTH_URL>/api/auth/callback/google` as the Google redirect URI. |
| `ANTHROPIC_API_KEY` | The app's model key. If it is already set in Windows, the app uses that. |
| `AI_BASE_URL`, `AI_MODEL` | Optional. Another Anthropic-compatible endpoint (for example Verda) and the model id. |
| `PORT`, `WEB_PORT` | API and dev server ports. |
