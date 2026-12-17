# WorkRadar

**Live demo:** https://workradar-one.vercel.app

An AI-powered command center for engineering managers. One screen answers:

- **Top work for today**: one ranked list across Jira, GitHub, Slack and Email
- **What happened today**: a cross-tool timeline
- **What needs immediate attention**: an explainable 0–100 priority score
- **Who is blocked**: and who can unblock them

Without opening four tools.

## Deploy

Live at https://workradar-one.vercel.app. Vercel is linked to this repo, so every push to `main` redeploys automatically (`vercel.json` holds the build settings; no environment variables are needed).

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
  store.js          state, actions, undo, persistence
  pages/            Dashboard, Feed, Detail, Search, Team, Settings
  components/       UI kit, ItemRow
docs/               PDFs, HTML sources, screenshots
```
