# ARCHITECTURE — YuyuLoop

Status: **draft** · Last updated: 2026-12-23

Rows marked *(proposed)* were not chosen by Youmu yet. Approving this file approves them.

## 1. Stack
| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict`, ES modules | Youmu's choice, for both frontend and backend |
| Runtime | Node.js 26 LTS *(proposed)* | Current LTS line. Vite, Vitest and the Taste skill all support it |
| Packages | npm workspaces *(proposed)* | Comes with Node, so there is nothing extra to install |
| Frontend | React 19 + Vite 8 | Youmu's choice |
| Styling | Tailwind CSS 4 + shadcn/ui | Youmu's choice. shadcn/ui copies component code into the repo, so it can be restyled freely |
| Design help | [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT) | Youmu's choice. It guides Claude and is not part of the app |
| Backend | Express 5 | Youmu's choice |
| Database | PostgreSQL 18 *(version proposed)* | Version 19 came out in November 2026, but the Windows installer page still lists 18 as its newest |
| Database access | Drizzle ORM 0.45 + Drizzle Kit, with the `pg` driver | Drizzle is Youmu's choice. 0.45 is the stable release; 1.0 is still a release candidate |
| Validation | Zod *(proposed)* | Checks request bodies and environment variables, and gives TypeScript types from the same definition |
| Tests | Vitest + Supertest *(proposed)* | Vitest shares Vite's setup. Supertest calls the real Express app |
| Format and lint | Biome *(proposed)* | One free tool for both. `typescript-eslint` doesn't support TypeScript 7 yet |

**Not used, on purpose:** any LLM, paid services, Turborepo (two packages don't need it), Docker (can be reconsidered for the VPS), a global state library.

## 2. Data flow
```
Browser (React)
   | 1. asks for today's habits, or sends a check-in
   v
Express API  -- 2. validates input with Zod
   | 3. works out "today" in APP_TIMEZONE
   v
PostgreSQL   -- 4. reads or saves through Drizzle
   |
   v
Pure functions -- 5. work out due habits, streaks and rates from the check-ins
   |
   v
Browser      -- 6. shows the result, and picks Yuyu's line from the character data
```

In development, Vite forwards `/api` to Express. In production, Express also serves the built frontend. Both keep the browser on one address, so no cross-origin setup is needed.

### Data model (first version)
- `goals`: id, title, target number, unit, current number, target date, achieved on, created at. Target number, unit, target date and achieved on can be empty.
- `habits`: id, goal id (can be empty), name, schedule type, weekdays, weekly target, start date, archived at, created at. Deleting a goal empties the goal id and keeps the habit (AC8.7).
- `check_ins`: id, habit id, date, status (`done` or `skipped`), created at. Habit id and date are unique together, which enforces AC2.5.

"Missed" is worked out, not stored: it is a past due day without a check-in. Check-in dates use PostgreSQL's `date` type, because a habit belongs to a calendar day, not to a moment in time.

## 3. Folder structure
```
yuyu-loop/
  client/                 React app
    src/
      components/         app components
      components/ui/      shadcn/ui components
      characters/         one data file per character, starting with yuyu.ts
      lib/                API calls and small helpers
    public/characters/    character images (placeholder for now)
  server/                 Express app
    src/
      routes/             HTTP only: validate, call, respond
      habits/             pure rules: due days, streaks, rates
      db/                 Drizzle schema and connection
      config.ts           environment variables, checked at startup
    drizzle/              generated migrations, committed
    tests/                integration tests against a real test database
  .github/workflows/      checks on every PR
```
Unit tests sit next to the file they test, as `*.test.ts`. Integration tests are in `server/tests/`.

## 4. Key trade-offs
| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| Streaks | Work out from check-ins on each read | Store a running count | Filling in a past day would make a stored count wrong. One person's data is small enough to recalculate |
| Today's date | One `APP_TIMEZONE` setting | Server time | The VPS may be in another time zone, which would flip the day at the wrong hour |
| Goal progress | A number Youmu updates | Work it out from linked habits | One check-in isn't always one unit of the goal (PRD Q7) |
| Characters | A data file per character | A database table | There is one character and no picker. A file is easy to edit and review |
| Integration tests | Real PostgreSQL test database | Mocked database | Mocks would miss broken constraints and migrations |
| Frontend and backend | One repo, two packages | Two repos | A change to both fits in one PR |
| Login | None while local, required before the VPS | Build it first | There is nothing to protect until the app is reachable, but it must not go online without it |

## 5. Checks
Full check command: `npm run check` (TODO: created in task 2.1)

| Check | Tool | Runs locally | Runs on every PR |
|---|---|---|---|
| Format, lint, types | Biome, `tsc` | yes | yes |
| Tests | Vitest, Supertest, a PostgreSQL test database | yes | yes |
| Secret scan, vulnerable packages | Gitleaks, `npm audit` | optional | yes |

## 6. Security and data
- **Sensitive data and where it lives:** habit names and history are personal and live only in PostgreSQL. The database password lives in `.env`. The repo is public, so neither may be committed.
- **Untrusted input and where it enters:** every request to `/api`. Zod validates it before anything else runs. React escapes text when showing it.
- **Who can do what:** in development the server listens on `localhost` only. Before going online, the app needs a login (F6), HTTPS, and a database user with only the access it needs.
- **Taste Skill:** it includes scripts and a hook that runs when Claude finishes a turn. Read them before installing.

## 7. Things to confirm while building
- shadcn/ui on Radix or Base UI: both are supported, so choose in task 2.4.
- That shadcn/ui's setup works in `client/` of a plain npm workspace. Its own monorepo template adds Turborepo.
- That Drizzle Kit and shadcn/ui work with TypeScript 7. If one doesn't, use the newest TypeScript that does and write it down here.
- How the VPS will run the app: provider, operating system, and process manager.

## Sources (checked 2026-12-23)
- Package versions and supported Node/TypeScript ranges: npm registry (React 19.3.1, Vite 8.4.5, Tailwind CSS 4.3.5, Express 5.3.0, Drizzle ORM 0.45.4, Drizzle Kit 0.31.11, `pg` 8.23.1, TypeScript 7.1.2, Vitest 5.1.2, Zod 4.6.7, Biome 2.6.12, Supertest 7.3.2, `typescript-eslint` 8.77.0, which needs TypeScript below 6.1)
- Node.js releases: https://nodejs.org/dist/index.json (26.15.1 LTS)
- PostgreSQL on Windows: https://www.postgresql.org/download/windows/
- shadcn/ui: https://ui.shadcn.com/docs/installation/vite and https://ui.shadcn.com/docs/monorepo
- Taste Skill 2.6: https://github.com/Leonxlnx/taste-skill
