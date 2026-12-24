# TASKS — YuyuLoop

Status: **draft** · Last updated: 2026-12-23

How to use this file:
- Work on **one task at a time**, top to bottom, following the loop in `CLAUDE.md`.
- Each task names the PRD criteria (AC) or evals (E) it covers and **how it's verified**. A task is done only when its "Verify" step has been run and shown.
- Tick the box when done, and note it in `PROGRESS.md`.
- New ideas go to the "Later" list at the bottom, not into the current task.
- 🧑‍🎓 marks tasks where Claude asks whether Youmu wants to write it (skeleton + description) or wants the full implementation.

---

## Phase 0 — Environment
Youmu runs these by hand on the PC. Everything here is free.

- [ ] 0.1 Install Node.js 26 LTS from https://nodejs.org. npm comes with it.
  - **Verify:** `node --version` prints `v26` and `npm --version` prints a number.
- [ ] 0.2 Install PostgreSQL 18 from https://www.postgresql.org/download/windows/. The installer includes pgAdmin, a visual database tool. Keep the password you set; it goes in `.env` later.
  - **Verify:** pgAdmin opens and connects to the local server.
- [ ] 0.3 In pgAdmin, create two databases: `yuyuloop_dev` and `yuyuloop_test`.
  - **Verify:** both appear in pgAdmin's database list.
- [ ] 0.4 Install the GitHub CLI from https://cli.github.com, open a new terminal, and run `gh auth login`.
  - **Verify:** `gh auth status` shows the `norugie` account.
- [ ] 0.5 Install the Taste Skill in this repo with `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"`. It includes scripts and a hook, so look through them first.
  - **Verify:** Claude Code lists `design-taste-frontend` in a new session here.

React, Vite, Tailwind CSS, shadcn/ui, Express, Drizzle and the rest are project packages. Tasks 2.1 to 2.4 add them.

## Phase 1 — Project docs
- [ ] 1.1 `CLAUDE.md` approved
- [ ] 1.2 `PRD.md` approved, with Q1 to Q6 answered or put off
- [ ] 1.3 `ARCHITECTURE.md` approved, including the rows marked *(proposed)*
- [ ] 1.4 `DESIGN.md` approved
- [ ] 1.5 `TASKS.md` approved (this file)
- [x] 1.6 `PROGRESS.md` created
- [ ] 1.7 Youmu says the docs are approved (they were the repo's first commit, so there is no docs PR to merge)

## Phase 2 — Skeleton and first working slice
### 2.1 Project skeleton with checks
- [ ] Two npm workspaces, `client/` and `server/`: a Vite page, an Express `GET /api/health` route, and environment variables checked at startup. Add one real test, `npm run check`, and a GitHub Actions workflow that runs it plus a secret scan and a vulnerable-package scan on every PR.
- **Verify:** `npm run check` passes locally. On GitHub, a deliberately broken test turns the PR red, and fixing it turns it green.

### 2.2 Protect the default branch (Youmu does this on GitHub)
- [ ] Require a PR and the passing checks from 2.1 before merging. Turn on Dependabot alerts, secret scanning and push protection.
- **Verify:** GitHub blocks merging a PR whose checks fail.

### 2.3 Database and first migration
- [ ] Drizzle schema for `habits` and `check_ins`, the first migration, and a test database for the integration tests, locally and on GitHub.
- Covers: AC2.5 (the unique rule in the database)
- **Verify:** the migration runs on an empty database, and a test shows that a duplicate check-in is refused.

### 2.4 Design foundation
- [ ] shadcn/ui set up, two or three solid-color directions to choose from, and the chosen tokens written into `DESIGN.md`.
- **Verify:** Youmu picks a direction. The sample page shows light and/or dark mode (D2) with no gradients or glass, and passes AA contrast.

### 2.5 First slice: add a daily habit and tick it off
- [ ] Add a daily habit, see it on the dashboard, mark it done, undo it, and see a line from the Yuyu placeholder.
- Covers: AC1.1, AC2.1, AC2.2, AC2.4, AC2.8, and the "every day" part of AC1.2, AC1.3 and AC4.1
- **Verify:** `npm run check` passes. In the real app, add a habit, mark it done, reload, and it is still done.

### 2.6 Phase review
- [ ] Remove duplicate and dead code, fix docs that no longer match, shorten `CLAUDE.md`, and turn repeated mistakes into checks. End every later phase with this task too.
- **Verify:** `npm run check` passes and behaviour is unchanged.

## Phase 3 — Rest of the first version
Each one is split further, if needed, when it's next.

- [ ] 3.1 All three schedules, editing and archiving. Covers: AC1.2 to AC1.6. **Verify:** integration tests, then try each one in the app.
- [ ] 3.2 Skipping and filling in past days. Covers: AC2.3, AC2.6, AC2.7. **Verify:** integration tests, then try each one in the app.
- [ ] 3.3 🧑‍🎓 Streak and completion rules, with the E1 table written first. Covers: AC3.1 to AC3.6, E1. **Verify:** E1 matches 100%.
- [ ] 3.4 Habit details with the month calendar. Covers: AC3.7. **Verify:** compare one month with the database by hand, and check it in grayscale.
- [ ] 3.5 🧑‍🎓 Yuyu's lines and reactions. Covers: AC4.1 to AC4.4, E4. **Verify:** unit tests with a second made-up character, then Youmu rates the lines.
- [ ] 3.6 Finished dashboard: empty, loading and error states, phone width, keyboard. Covers: AC5.1 to AC5.4. **Verify:** stop the server and try a check-in, then use the app at 360 px and with only a keyboard.
- [ ] 3.7 🧑‍🎓 Speed evals. Covers: E2, E3. **Verify:** the results are recorded in `PROGRESS.md`.
- [ ] 3.8 Phase review, same as 2.6.

---

## Later (not scheduled)
- F6 login, F7 backups, HTTPS and VPS deployment, together as the "go online" phase
- F8 yearly goals (moves up if Q1 says so)
- F9 to F14 in `PRD.md`
- Final Yuyu artwork (Youmu)
