# WorkRadar

**Live demo:** https://workradar-one.vercel.app

An AI-powered command center for engineering managers. One screen answers:

- **Top work for today**: one ranked list across Jira, GitHub, Slack and Email
- **What happened today**: a cross-tool timeline
- **What needs immediate attention**: an explainable 0–100 priority score
- **Who is blocked**: and who can unblock them

Without opening four tools.

## CI/CD

```
push / PR ──► GitHub Actions CI ──► lint ─► unit tests ─► build ─► e2e (Playwright)
   │
   └──────► Vercel ──► preview deploy (branches) / production deploy (main)
                           │
                           └──► post-deploy: wait for the new build-sha, then e2e on the live URL
```

| Piece | File | What it does |
|---|---|---|
| CI | `.github/workflows/ci.yml` | On every push (any branch) and fork PRs: ESLint, 21 Vitest unit tests (scoring, buckets, linked-item grouping, search operators, live events), production and single-file builds (uploaded as an artifact), then 7 Playwright tests against `vite preview` |
| CD | Vercel Git integration + `vercel.json` | Every branch gets a preview URL; merging to `main` deploys to production |
| Post-deploy | `.github/workflows/post-deploy.yml` | On each push to `main`, waits until production serves that commit (the build writes it into `<meta name="build-sha">`), then runs the Playwright suite against https://workradar-one.vercel.app. Previews are tested too if Vercel sends GitHub deployment events and the `VERCEL_AUTOMATION_BYPASS_SECRET` repo secret is set |
| Updates | `.github/dependabot.yml` | Weekly npm and monthly Actions update PRs; `react` + `react-dom` always move together, minor/patch updates are grouped, each major upgrade gets its own PR (CI must pass before merging) |

To make CI a merge gate, turn on branch protection for `main` and require the **Lint, unit tests, build** and **End-to-end (Playwright)** checks.

Run the same checks locally: `npm run ci` (lint + unit + build) and `npm run test:e2e`.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173. Other commands:

| Command | Output |
|---|---|
| `npm run build` | Static site in `dist/` |
| `npm run build:single` | One self-contained `dist-single/index.html` (easy to share) |
| `npm run lint` / `npm test` / `npm run test:e2e` | ESLint / Vitest unit tests / Playwright e2e |
| `node scripts/build-docs.cjs` | Re-renders the PDFs in `docs/` from `docs/src/*.html` |

## Features (MVP)

| Screen | What's there |
|---|---|
| Dashboard | KPI tiles, **AI daily brief**, top work (linked items grouped), who's blocked, what happened today |
| Priority feed | Now / Today / Later / Snoozed / Done, filters, reasons per item, keyboard triage (`j` `k` `Enter` `e` `s`) |
| Item detail | AI summary, suggested next step, "why it's ranked" breakdown, cross-tool activity, linked items |
| Search | Full text + operators: `p0` `@name` `from:slack` `blocked` `unassigned` `due:today` `is:done` `mine` |
| Team | Blocked people and bottlenecks |
| Actions | **Assign**, **Mark done**, **Snooze** (3h / tomorrow / next Monday), all with **Undo** |
| Live updates | Simulated real-time stream: new events arrive every ~14s, re-rank the feed, flash the changed rows, show in a ticker, bell and toast. Pause from the **Live** pill |
| Polish | Light and dark themes, ⌘K / Ctrl+K command palette, animated radar hero, score rings, count-up KPIs, hourly activity chart (with table view), reduced-motion support |
| States | Empty, no results, source sync error, full outage, not found |

Press `/` anywhere to search. Settings → *Demo controls* triggers the error and empty states.

## Where AI is used

- **Local engine** (`src/ai/engine.js`, always on): explainable rule-based scoring, linked-item grouping, templated daily brief, search query parsing. Works offline.
- **Claude** (`src/ai/claude.js`, optional): add an API key in Settings and the daily brief is written by `claude-opus-5-5` from a JSON snapshot, with a JSON schema for the output. Any error falls back to the local brief.
  - Demo only: the key is stored in the browser. In production the call runs server-side.
- Item summaries and next steps in `src/data/mock.js` were AI-generated as if computed at ingest time.

All data is mock data (`src/data/mock.js`), with times relative to now.

## Docs

| File | Contents |
|---|---|
| `docs/00_WorkRadar_Report.pdf` | Project report: framework, prompts, research, what was built, testing |
| `docs/01_WorkRadar_PRD.pdf` | PRD + high-fidelity UI screens + real-time architecture |
| `docs/02_WorkRadar_AI_Workflow.pdf` | AI tools, prompts, what AI generated, what was modified, trade-offs |
| `docs/03_WorkRadar_Interview_Pitch.pdf` | 60-second pitch, 5-minute demo script, real-time design, Q&A, roadmap |

## Structure

```
src/
  ai/engine.js      scoring, brief, search (local AI engine)
  ai/claude.js      Claude daily brief (optional)
  data/mock.js      mock team + 24 work items
  data/liveEvents.js scripted real-time events
  store.js          state, actions, undo, persistence
  pages/            Dashboard, Feed, Detail, Search, Team, Settings
  components/       UI kit, ItemRow, Live (ticker, chart, palette)
tests/unit/         Vitest
tests/e2e/          Playwright
.github/workflows/  CI and post-deploy
docs/               PDFs, HTML sources, screenshots
```
