# Vibe Code Boilerplate

A starting point for web apps built with AI coding agents. It is a React app with
an API server and a Postgres database, plus the instructions and tools an agent
needs to work on it: in OpenCode, Claude Code, or any other agent.

## Quick start

1. Open a terminal in this folder and run the installer:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup.ps1
   ```

2. Follow the prompts. If it ends with **Left for you**, do those items and run the
   same command again. It continues where it stopped.
3. Open this folder in your coding agent and start building. Run `/impeccable init`
   once so UI work follows your product's design notes.

When it finishes, the app is open in your browser at a page that shows each part
of the stack working.

## What the installer does

| Phase | It does this | You may need to |
| --- | --- | --- |
| 1. Tools | Checks for Git, Node, Bun, Docker Desktop, GitHub CLI, Trivy and OpenGrep, and installs anything missing | Allow the installs, or restart if Docker Desktop asks |
| 2. Install | Installs packages, starts Postgres, creates the auth tables | Nothing |
| 3. Settings | Creates `.env` with a generated auth secret and free ports | Paste your model API key |
| 4. GitHub | Signs in, creates a repository, pushes, and turns on code scanning | Sign in once |
| 5. Agent | Installs Impeccable and checks the agent's MCP connections | Sign in to GitHub and Icons8 in your browser |
| 6. Verify | Type-checks, tests, scans for security problems, and starts the app | Nothing |

Other options: `.\setup.ps1 -Status` shows progress, `.\setup.ps1 -StopDev` stops
the dev servers, and `.\setup.ps1 -SkipGithub` leaves GitHub for later.

## Start a new project from this boilerplate

1. Create a repository from this one with GitHub's **Use this template**, or copy
   the folder.
2. Run the installer in the new folder. It creates a new `.env` and a new repository.
3. Rename the project in `package.json`.

## Every day

| Command | What it does |
| --- | --- |
| `bun run dev` | Starts the API and the web app |
| `bun run typecheck` | Type-checks everything |
| `bun run test` | Runs the tests |
| `bun run scan` | Scans dependencies and code for security problems |
| `bun run build` | Builds the client for production |

## What is inside

- **Client:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Watermelon UI,
  AG Grid, ReactFlow
- **API:** Hono on Bun, Better Auth, Vercel AI SDK
- **Database:** Postgres in Docker. No ORM is chosen yet.
- **For agents:** `AGENTS.md` holds the instructions every agent reads. The
  Watermelon, Icons8, Context7 and GitHub MCP servers are configured in
  `opencode.jsonc` (OpenCode) and `.mcp.json` (Claude Code).
- **Security:** Trivy and OpenGrep run locally and on GitHub. CodeQL runs on
  GitHub through code scanning.

`AGENTS.md` describes the stack in more detail and lists the rules agents follow.

## Good to know

- **Ports:** the defaults are 3000 for the API, 5173 for the web app, and 5432 for
  Postgres. If another program uses one, the installer picks the next free port and
  records it in `.env`.
- **Model key:** if `ANTHROPIC_API_KEY` is already set in Windows, the app uses it
  without needing it in `.env`. To use Verda or another provider, set `AI_BASE_URL`
  and `AI_MODEL` in `.env`. The provider must offer an Anthropic-compatible API.
- **Switching agents:** open the same folder in the other agent. It reads the same
  `AGENTS.md`. Run the installer again with `-Agent <name>` to connect the new
  agent's MCP servers and install Impeccable for it.
- **Code scanning** is free on public repositories. Private repositories need
  GitHub Code Security; the installer tells you when it could not turn it on.
