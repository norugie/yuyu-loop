# TASKS — YuyuLoop

Status: **approved** (PR 1, 2026-12-23)

How to use this file:
- Work on **one task at a time**, top to bottom, following the loop in `CLAUDE.md`.
- Each task names the PRD criteria (AC) or evals (E) it covers and **how it's verified**. A task is done only when its "Verify" step has been run and shown.
- Tick the box when done, and note it in `PROGRESS.md`.
- New ideas go to the "Later" list at the bottom, not into the current task.
- 🧑‍🎓 marks tasks where Claude asks whether Youmu wants to write it (skeleton + description) or wants the full implementation.

---

## Phase 0 — Environment
Youmu runs these by hand on the PC. Everything here is free.

- [x] 0.1 Update Node.js from 24 to 26 LTS with the installer from https://nodejs.org. npm comes with it.
  - **Verify:** `node --version` prints `v26` and `npm --version` prints a number.
- [x] 0.2 Install PostgreSQL 18 from https://www.postgresql.org/download/windows/. The installer includes pgAdmin, a visual database tool. Keep the password you set; it goes in `.env` later.
  - **Verify:** pgAdmin opens and connects to the local server.
- [x] 0.3 In pgAdmin, create two databases: `yuyuloop_dev` and `yuyuloop_test`.
  - **Verify:** both appear in pgAdmin's database list.
- [x] 0.4 Install the GitHub CLI from https://cli.github.com, open a new terminal, and run `gh auth login`.
  - **Verify:** `gh auth status` shows the `norugie` account.
- [x] 0.5 Install the Taste Skill in this repo with `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"`. It includes scripts and a hook, so look through them first.
  - **Verify:** Claude Code lists `design-taste-frontend` in a new session here.

React, Vite, Tailwind CSS, shadcn/ui, Express, Drizzle and the rest are project packages. Tasks 2.1 to 2.4 add them.

## Phase 1 — Project docs
- [x] 1.1 `CLAUDE.md` approved
- [x] 1.2 `PRD.md` approved, with the open questions answered or put off
- [x] 1.3 `ARCHITECTURE.md` approved, including the rows marked *(proposed)*
- [x] 1.4 `DESIGN.md` approved
- [x] 1.5 `TASKS.md` approved (this file)
- [x] 1.6 `PROGRESS.md` created
- [x] 1.7 Youmu merges the PR that adds the review answers, which approves all the docs

## Phase 2 — Skeleton and first working slice
### 2.1 Project skeleton with checks
- [x] Two npm workspaces, `client/` and `server/`: a Vite page, an Express `GET /api/health` route, environment variables checked at startup, and structured logs with request ids. Add one real test, `npm run check`, and a GitHub Actions workflow that runs it plus a secret scan and a vulnerable-package scan on every PR.
- Covers: AC15.1 to AC15.3
- **Verify:** `npm run check` passes locally. On GitHub, a deliberately broken test turns the PR red, and fixing it turns it green.

### 2.2 Protect the default branch (Youmu does this on GitHub)
- [x] Require a PR and the passing checks from 2.1 before merging. Turn on Dependabot alerts, secret scanning and push protection.
- **Verify:** GitHub blocks merging a PR whose checks fail.

### 2.3 Database and first migration
- [x] Drizzle schema for `goals`, `habits` and `check_ins`, the first migration, and a test database for the integration tests, locally and on GitHub.
- Covers: AC2.5 (the unique rule in the database), AC15.4
- **Verify:** the migration runs on an empty database, a test shows that a duplicate check-in is refused, and the health route answers 503 when the database is stopped.

### 2.4 Design foundation
- [x] shadcn/ui set up with the tokens in `DESIGN.md`, the light and dark switch, and a sample page.
- Covers: AC5.5
- **Verify:** Youmu approves the sample page in both modes. It has no gradients or glass, and passes AA contrast.

### 2.4a Code health
- [x] Feature folders, one shared definition for what the client and server agree on, and types that rule out nonsense. Automatic checks for folder rules, import cycles, long files, complex functions, unused code and copied blocks, and a "Code health" section in `CLAUDE.md`.
- **Verify:** `npm run check` fails for each kind of problem when one is added on purpose. The page looks and behaves the same as before.

### 2.5 First slice: add a daily habit and tick it off
- [x] Add a daily habit, see it on the dashboard, mark it done, undo it, and see a line from the Yuyu placeholder.
- Covers: AC1.1, AC2.1, AC2.2, AC2.4, AC2.8, and the "every day" part of AC1.2, AC1.3 and AC4.1
- **Verify:** `npm run check` passes. In the real app, add a habit, mark it done, reload, and it is still done.

### 2.6 Phase review
- [x] Remove duplicate and dead code, fix docs that no longer match, shorten `CLAUDE.md`, and turn repeated mistakes into checks. End every later phase with this task too.
- **Verify:** `npm run check` passes and behaviour is unchanged.

## Phase 3 — Rest of the first version
Each one is split further, if needed, when it's next. 3.10 to 3.12 are the dashboard Youmu asked for on 2026-12-25, and come before 3.5.

- [x] 3.1a Schedules: every day or chosen weekdays, with a history per habit. Covers: AC1.1 to AC1.3, AC1.9, AC2.9. **Verify:** integration tests, a test that migrates a filled database, then try it in the app.
- [x] 3.1b Editing: rename by clicking the name, and a form for the name, schedule and archiving. A section for habits that aren't due today and archived ones, with restoring. Covers: AC1.4 to AC1.8, AC1.10, AC1.11. **Verify:** integration tests, then try each one in the app.
- [x] 3.2 Skipping and filling in past days. Covers: AC2.3, AC2.7, AC2.10 to AC2.12, and saving in AC2.6 (its streak and rate come with 3.3). **Verify:** integration tests, then try each one in the app.
- [x] 3.3 🧑‍🎓 Streak and completion rules, with the E1 table written first. Covers: AC2.6, AC3.1 to AC3.5, AC3.8, the calculation in AC3.6, E1. **Verify:** E1 matches 100%, then try it in the app.
- [x] 3.4 The longest streak and the completion rate under each habit's form. The month calendar that was here first was dropped (AC3.7). Covers: AC1.12, AC3.5, AC3.6. **Verify:** compare the numbers with the database by hand.
- [x] 3.10 Dashboard, part 1: a sidebar with Overview, Habits, Goals and Journal, and the table on the Habits page. Covers: AC1.10, AC1.12, AC16.1 to AC16.9. **Verify:** page tests, then use every page in the app at 360, 390, 1024 and 1440 px, with only a keyboard, the back button and a direct address.
- [x] 3.11 Dashboard, part 2: the month graph under Yuyu and the progress bar, only for looking at, and for habits only so far. Covers: AC18.1 to AC18.6. **Verify:** work out one week by hand from the database and compare, and check it in grayscale.
- [x] 3.12 Dashboard, part 3: cards for water, steps and focused time, with targets that join the month graph. Covers: AC17.1 to AC17.9. **Verify:** integration tests, then fill in today and a past day in the app.
- [ ] 3.5 🧑‍🎓 Yuyu's lines and reactions. Set aside: Youmu doesn't want lines written for now, so Yuyu keeps the ones she has. Covers: AC4.1 to AC4.4, E4. **Verify:** unit tests with a second made-up character, then Youmu rates the lines.
- [x] 3.7 Finished dashboard: empty, loading and error states, phone width, keyboard. Covers: AC5.1 to AC5.4, AC5.6. **Verify:** stop the server and try a check-in, then use the app at 360 px and with only a keyboard.
- [ ] 3.8 🧑‍🎓 Speed evals. Covers: E2, E3. **Verify:** the results are recorded in `PROGRESS.md`.
- [ ] 3.9 Phase review, same as 2.6.

## Phase 4 — Monitoring and observability
All local and free. It comes before going online, so problems on the VPS can be seen from day one. Each task starts with a short explanation of the idea behind it.

- [ ] 4.1 🧑‍🎓 Metrics: `/metrics` with request, error, duration, memory and database numbers. Covers: AC15.5. **Verify:** make requests and watch the numbers change.
- [ ] 4.2 🧑‍🎓 Prometheus and a Grafana dashboard. Youmu installs both. Covers: AC15.6. **Verify:** send made-up traffic, with some errors, and see it on the dashboard.
- [ ] 4.3 Alerts. Covers: AC15.7. **Verify:** stop the app and see the alert start, then clear after a restart.
- [ ] 4.4 Traces. Covers: AC15.8. **Verify:** slow one query down on purpose and find it in the trace.
- [ ] 4.5 🧑‍🎓 Find the fault. Covers: E5. **Verify:** three hidden faults found, with times recorded in `PROGRESS.md`.
- [ ] 4.6 Phase review, same as 2.6.

---

## Later (not scheduled)
- 3.6 Goals: add, edit, update progress, achieve, delete, and link habits. Covers: AC8.1 to AC8.8. Youmu plans the Goals page first, and the Journal page too.
- F6 login, F7 backups, HTTPS, VPS deployment, monitoring on the VPS and an outside uptime check, together as the "go online" phase
- F9 to F14 in `PRD.md`
- Final Yuyu artwork (Youmu)
