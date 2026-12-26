# ARCHITECTURE — YuyuLoop

Status: **approved** (PR 1, 2026-12-23)

## 1. Stack
| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict`, ES modules | Youmu's choice, for both frontend and backend |
| Runtime | Node.js 26 LTS | Current LTS line. Vite, Vitest and the Taste skill all support it |
| Packages | npm workspaces | Comes with Node, so there is nothing extra to install |
| Frontend | React 19 + Vite 8 | Youmu's choice |
| Styling | Tailwind CSS 4 + shadcn/ui on Base UI, with Lucide icons | Youmu's choice. shadcn/ui copies component code into the repo, so it can be restyled freely. Base UI is its default since July 2026 |
| Design help | [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT) | Youmu's choice. It guides Claude and is not part of the app |
| Backend | Express 5 | Youmu's choice |
| Database | PostgreSQL 18 | Version 19 came out in November 2026, but the Windows installer page still lists 18 as its newest |
| Database access | Drizzle ORM 0.45 + Drizzle Kit, with the `pg` driver | Drizzle is Youmu's choice. 0.45 is the stable release; 1.0 is still a release candidate |
| Validation | Zod | Checks request bodies and environment variables, and gives TypeScript types from the same definition |
| Tests | Vitest + Supertest | Vitest shares Vite's setup. Supertest calls the real Express app |
| Page tests | Testing Library + happy-dom | They click and type in the real components without a browser. happy-dom needs fewer packages than jsdom |
| Format and lint | Biome | One free tool for both. `typescript-eslint` doesn't support TypeScript 7 yet |
| Folder rules | dependency-cruiser 18.9 | Follows every import to the real file, so each rule is written once in `.dependency-cruiser.js` |
| Unused code | knip 6.58 | Finds files, exports and packages that nothing uses |
| Copy-paste | jscpd 5.4 | Finds copied blocks of about 50 tokens or more |
| Logs | Pino | Writes one JSON object per line, so logs can be searched by field |
| Metrics and dashboards | Prometheus + Grafana OSS (Phase 4) | Free, widely used, and both run on Windows without Docker |
| Traces | OpenTelemetry (Phase 4) | An open standard, so the code isn't tied to one tool |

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

The client and the server share the definition of each request and answer, in `shared/`. If one side changes, the type check fails on the other. The server checks each request against it, and the page checks each answer.

### Routes
| Route | Does | Answers |
|---|---|---|
| `GET /api/today` | Today's date, the first habit's first day, the habits due with their status, the ones not due, and the archived ones, each with its streak, longest streak and rate | 200 |
| `GET /api/days/:date` | The same for any day up to today, by the schedules in force then, without those numbers. Before the first habit, the lists are empty | 200, 400 or 409 |
| `GET /api/months/:month` | For each day of a month such as `2026-12`, up to today: how many things were done, out of how many that count | 200, 400 or 409 |
| `POST /api/habits` | Adds a habit that starts today, and gives the first day it is due | 201, or 400 with what is wrong |
| `PUT /api/habits/:id/name` | Renames the habit | 204, 400 or 404 |
| `PUT /api/habits/:id/weekdays/:date` | Changes the days from that day on, which must be today | 204, 400, 404 or 409 |
| `PUT /api/habits/:id/archived/:date` | Archives or restores the habit from that day on, which must be today | 204, 400, 404 or 409 |
| `PUT /api/habits/:id/check-ins/:date` | Marks the habit done or skipped on any day up to today | 204, 400, 404 or 409 |
| `DELETE /api/habits/:id/check-ins/:date` | Removes the check-in of any day up to today | 204, 400, 404 or 409 |
| `GET /api/numbers/:date` | Water, steps and focused minutes of any day up to today, with the targets in force then | 200, 400 or 409 |
| `PUT /api/numbers/:measure/amounts/:date` | Saves the day's total of `water`, `steps` or `focus` | 204, 400 or 409 |
| `PUT /api/numbers/:measure/target` | Sets the target from today on, or removes it with `null` | 204 or 400 |
| `GET /api/health` | Says whether the database responds | 200 or 503 |

- **The page sends the date it shows.** A check-in is saved on that day, also just after midnight, and then the page moves on to the new day. Changes to a schedule always count from today: if the date sent is over, the server answers 409, and the page loads the new day and sends the change again.
- **A day and its habits arrive in one answer,** and the page swaps both at once. Until then the old day stays, but can't be clicked. So a habit is never shown, or saved, under another day's date.
- **A failed save keeps the page on its day,** so its message and "Try again" don't disappear.
- **Every change is safe to repeat,** so a double click or a retry does no harm. A new habit carries a request id made by the page, and the same id is saved only once.
- **A daily number is sent as the day's total,** never as "one more". So a retry can't count a glass twice, and after many quick taps only the newest total has to be sent. The price: a page that hasn't loaded the newest number yet, for example because it was changed on another device in the last 5 minutes, replaces it with its own.
- **The daily numbers have their own requests and queue,** so the habits never wait for them. Each unsaved number remembers its day, so it can still be tried again after going to another day.
- **One message for one outage.** The Overview asks its parts what couldn't be loaded, and shows the server status once. Its retry loads the day first, and only sends the unsaved changes once that works.
- **A page is a plain address,** and `features/navigation` reads it with a few lines of our own. Four fixed addresses need no router package. If addresses get parts that vary, such as a day or a goal, use one: wouter 3.13 is the small, maintained choice (checked on npm on 2026-12-25).
- **Each page keeps its own view of the day,** and loads it again when it is opened. That is how a change on one shows on the other. All pages share one queue of requests, so a page that opens waits for what is still being saved. A page that was opened stays in memory, hidden, so nothing typed in it is lost.
- **The page sends one request at a time,** in the order of the clicks. An old answer can't arrive after a newer one and undo it.
- **Today's list stays on the page while a past day is shown,** only hidden, with React's `<Activity>`. So an open form and what was typed in it are still there on the way back.
- **The page loads the list again** after every change, when the tab is opened again, and every 5 minutes while it is visible. That is how it notices a new day, or a change that was saved although its answer got lost.

In development, Vite forwards `/api` to Express. In production, Express will also serve the built frontend, and answer every address that isn't a file or under `/api` with `index.html`, so the pages' addresses work. That comes with going online. Both keep the browser on one address, so no cross-origin setup is needed.

### Data model (first version)
- `goals`: id, title, target number, unit, current number, target date, achieved on, created at. Target number, unit, target date and achieved on can be empty.
- `habits`: id, request id (can be empty), goal id (can be empty), name, created at. Deleting a goal empties the goal id and keeps the habit (AC8.7).
- `habit_schedules`: habit id, start date, weekdays, archived. Habit id and start date are unique together. The row in force on a day is the latest one that starts on or before it, so a change never touches the days before it. The first row is the day the habit starts. Archiving and restoring are rows too, so days spent archived don't count as missed.
- `check_ins`: id, habit id, date, status (`done` or `skipped`), created at. Habit id and date are unique together, which enforces AC2.5.
- `daily_numbers`: measure (`water`, `steps` or `focus`), date, amount. Measure and date are unique together. A day without a row counts as 0. Focus is in minutes.
- `daily_targets`: measure, start date, target. It works like `habit_schedules`: the row in force on a day is the latest one that starts on or before it. An empty target means none from that day on.

The largest amounts are 100 glasses, 200,000 steps and 24 hours. They are written once, in `shared/numbers.ts`, for the page, the server and the database checks. Changing one needs a new migration.

The database also refuses a blank goal title or habit name, a target number of zero or less, and a schedule without weekdays, with one twice, or with one that doesn't exist. Weekdays are numbered from 0 (Sunday) to 6 (Saturday). It can't refuse a habit without any schedule, so a habit and its first row are always saved together. A habit that has check-ins can't be deleted, only archived.

"Missed" is worked out, not stored: it is a past due day without a check-in. Check-in dates use PostgreSQL's `date` type, because a habit belongs to a calendar day, not to a moment in time.

## 3. Folder structure
```
yuyu-loop/
  client/                 React app
    src/
      features/           one folder per feature: habits, month, navigation, numbers, server-status, theme, yuyu
      components/         what several features use, such as the retry button
      components/ui/      shadcn/ui components
      pages/              one thin file per page: puts features together, holds no rules
      dates.ts            the names of days and months
      use-after-click.ts  lets a click land before leaving a field saves it
      use-queue.ts        sends requests one at a time
      App.tsx             puts the pages and the sidebar together
      index.css           the colors and the font
    public/characters/    character images (placeholder for now)
    public/theme-init.js  applies a saved light or dark choice before the page is drawn
  server/                 Express app
    src/
      features/           one folder per feature: habits, health, month, numbers
      db/                 Drizzle schema for all tables, connection, migrating, and safe descriptions of database errors
      app.ts              builds the app without opening a port, so tests can use it
      config.ts           environment variables, checked at startup
      logging.ts          request logs, request ids and error handling
      migrate.ts          run by `npm run db:migrate`
      today.ts            which day it is in APP_TIMEZONE
    drizzle/              generated migrations, committed
    tests/                integration tests against a real test database
  shared/                 definitions both sides use, such as the answer of each route
  .github/workflows/      checks on every PR
```

Rules for the folders. dependency-cruiser checks the first three:
- **A feature is used only through its `index.ts`,** which exports only what others need. Its other files can change freely.
- **Shared code never imports a feature.** Everything outside `features/` counts as shared, except the files that put the app together (`App.tsx`, `pages/`, `main.tsx`, `app.ts`, `index.ts`) and the tests of the whole app.
- **The client and the server never import each other.** What both need goes in `shared/`.
- **A feature owns its types, rules, routes and components.** Routes only validate, call and respond. Rules such as streaks are pure functions in their own file. Character data goes in the yuyu feature.
- **Exception:** all tables stay in `db/schema.ts`, because they refer to each other and share one migration history.

- **The month graph is its own feature,** because more than habits will count in it. On the server it asks the habits feature for its totals, and later adds those of the daily targets. It never decides what counts: `countedOn` in the habits feature does, for the streak, the rate and the month alike.

Unit tests sit next to the file they test, as `*.test.ts`. Integration tests are in `server/tests/`. The `*.test.tsx` files directly in `client/src/` test the whole page against a stand-in for the server.

## 4. Key trade-offs
| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| Streaks | Work out from check-ins on each read | Store a running count | Filling in a past day would make a stored count wrong. One person's data is small enough to recalculate |
| Today's date | One `APP_TIMEZONE` setting | Server time | The VPS may be in another time zone, which would flip the day at the wrong hour |
| Goal progress | A number Youmu updates | Work it out from linked habits | One check-in isn't always one unit of the goal (PRD Q7) |
| Characters | A data file per character | A database table | There is one character and no picker. A file is easy to edit and review |
| Integration tests | Real PostgreSQL test database | Mocked database | Mocks would miss broken constraints and migrations |
| Frontend and backend | One repo, two packages | Two repos | A change to both fits in one PR |
| Light and dark | One CSS table with `light-dark()` | A second set of colors under a `.dark` class | Each color has both values on one line, and the browser follows the device without any script |
| Folders | By feature | By kind (`routes/`, `components/`, `lib/`) | One change to habits stays in one folder on each side, instead of four |
| Login | None while local, required before the VPS | Build it first | There is nothing to protect until the app is reachable, but it must not go online without it |

## 5. Checks
Full check command: `npm run check`. It runs Biome, dependency-cruiser, knip, jscpd, `tsc` for each workspace, then Vitest, and stops at the first failure. The tests empty the database in `TEST_DATABASE_URL`, and refuse to run unless its name ends in `_test`. Biome skips Markdown, because these docs are formatted by hand.

| Check | Tool | Runs locally | Runs on every PR |
|---|---|---|---|
| Format, lint, types | Biome, `tsc` | yes | yes |
| Import cycles, files over 250 lines (not tests), complex functions | Biome | yes | yes |
| Folder rules, imports that can't be found | dependency-cruiser | yes | yes |
| Unused code and packages, copied blocks (not tests) | knip, jscpd | yes | yes |
| Tests | Vitest, Supertest, a PostgreSQL test database | yes | yes |
| Secret scan, vulnerable packages | Gitleaks, `npm audit` | optional | yes |

`README.md` says how to set up a fresh copy.

### How our evals work
A test asks "does this piece do what I meant?" An eval asks "how good is the result, measured against answers we trust?" It gives a score with a target (PRD section 6). Two things make the answers worth trusting: they come from the rules, not from the code, and they exist before the code does. Otherwise it's easy to copy a wrong result into the expected answers, and the eval would then protect the mistake.

**E1, the streak rules.** [`progress.eval.md`](server/src/features/habits/progress.eval.md) is a table of small histories. Each row has the days, the streak, the longest streak and the rate worked out by hand, and one line that says why. `progress.eval.test.ts` reads the table and runs each row through the real code. The commit with the table comes before the commit with the code.

- **Run only E1:** `npm run eval`. It is part of `npm run check` too, because these rules are exact and should never drop below 100%. Evals without exact answers, such as whether Yuyu's lines are funny (E4), are scored by a person instead.
- **Add an example:** work out the answer from the rules in PRD F3, and add a row to the table. No code is needed.
- **When a row fails:** work it out again from the rules. If the code is wrong, fix the code. If the answer was wrong, fix the answer and say why in the commit.
- **Test the eval itself:** break a rule on purpose and see whether a row fails. If none does, an example is missing.

### Changing the database
1. Edit `server/src/db/schema.ts`.
2. `npm run db:generate -- --name what_changed` writes the SQL to `server/drizzle/`. Read it, then commit it.
3. `npm run db:migrate` applies it to the database in `DATABASE_URL`. The server never does this by itself.

## 6. Security and data
- **Sensitive data and where it lives:** habit names and history are personal and live only in PostgreSQL. The database password lives in `.env`. The repo is public, so neither may be committed.
- **Kept out of the logs:** passwords, database addresses, request bodies, URLs, and habit and goal names. Drizzle and PostgreSQL put saved values in their error messages, so a database error is logged with only its type, code, constraint, table and stack frames.
- **Untrusted input and where it enters:** every request to `/api`. Zod validates it before anything else runs. React escapes text when showing it.
- **Who can do what:** in development the server listens on `localhost` only. Before going online, the app needs a login (F6), HTTPS, and a database user with only the access it needs.
- **Taste Skill:** it includes scripts and a hook that runs when Claude finishes a turn. Read them before installing or updating it.

## 7. Observability
| Signal | Question it answers | Example here |
|---|---|---|
| Logs | What happened in this one request? | Check-in failed, request id, status 500, 12 ms |
| Metrics | How is the app doing over time? | Errors per minute, slowest 5% of requests |
| Traces | Where did the time go? | 40 ms in total, 35 ms of it in one query |

```
Express -- log lines ------> terminal (a file or log tool on the VPS)
        -- /metrics -------> Prometheus --> Grafana dashboard and alerts
        -- traces ---------> trace viewer (chosen in task 4.4)
```

- Logs and the health route come first, because they help from the first bug on. Metrics and traces wait until there are real features to watch.
- `/metrics` must never be reachable from the public internet.
- Grafana uses port 3000 by default, so the Express server uses another port.
- On the VPS, one check must run from somewhere else. Monitoring on the same machine goes down with it.

## 8. Things to confirm while building
- Node on the VPS must know the current time zone rules. British Columbia stopped changing its clocks in 2026, and an older Node would start each winter day an hour late. A test in `today.test.ts` fails if Node is too old.
- Which metrics library to use: `prom-client` is simple, but its last release was in June 2024. OpenTelemetry can also produce metrics. Decide in task 4.1.
- How the VPS will run the app: provider, operating system, and process manager.

## Sources (checked 2026-12-23)
- Package versions and supported Node/TypeScript ranges: npm registry (React 19.3.1, Vite 8.4.6, Tailwind CSS 4.3.5, Express 5.3.0, Drizzle ORM 0.45.4, Drizzle Kit 0.31.11, `pg` 8.23.1, TypeScript 7.1.2, Vitest 5.1.2, Zod 4.6.7, Biome 2.6.12, Supertest 7.3.2, `typescript-eslint` 8.77.0, which needs TypeScript below 6.1)
- dependency-cruiser 18.9.1, knip 6.58.0 and jscpd 5.4.4: npm registry, checked 2026-12-24
- zod 4.6.7, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2 and happy-dom 21.0.4: npm registry, checked 2026-12-24
- Time zone rules: https://raw.githubusercontent.com/eggert/tz/main/NEWS, checked 2026-12-24
- Node.js releases: https://nodejs.org/dist/index.json (26.15.1 LTS)
- PostgreSQL on Windows: https://www.postgresql.org/download/windows/
- Pino 10.4.0, `prom-client` 15.1.3 and OpenTelemetry for Node 0.303.0: npm registry
- Grafana on Windows: https://grafana.com/docs/grafana/latest/setup-grafana/installation/windows/
- Prometheus downloads: https://prometheus.io/download/
- shadcn/ui: https://ui.shadcn.com/docs/installation/vite and https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default. To add a component, run `npx shadcn@4.24.1 add <name>` in `client/`, then restyle it with the colors in `index.css`
- Taste Skill 2.6: https://github.com/Leonxlnx/taste-skill
