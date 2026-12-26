# PROGRESS — YuyuLoop

Update this at the end of every session so the next one can pick up cleanly. Newest entry on top.

## Current state
- **Phase 3 has started.** The app runs locally with four pages. The Overview has a graph of the month, cards for water, steps and focused time with optional targets, and the habits of a day: add, rename, change, archive, tick, skip and undo, today and on past days. The Habits page has a table of all habits with their numbers, and restores archived ones. Goals and Journal only have a line from Yuyu. A failed save can be tried again, and Yuyu reacts to the day.
- **Next:** 3.8, the speed evals. 3.5, Yuyu's lines, is set aside.
- **Not built yet:** goals, login.
- **Known gaps:** a name or form that is open at midnight closes unsaved if the new day moves its habit to another list. Reloading the page goes back to today, because the day isn't in the address. It also closes what was open or typed. A habit archived on a day doesn't show on that day later, even if it was ticked first. The reason shown for a failed load can be old until "Try again" is pressed.

## Log

<!-- Copy this block for each session:
### YYYY-MM-DD
- **Done:**
- **Broke (and why):**
- **Next:**
-->

### 2026-12-26 (task 3.7, the finished dashboard)
- **Done:** Went through 26 states of the Overview and Habits pages at four sizes in light and dark, and fixed what was unclear, missing or jumping.
- **Fixed:** An outage used to give three messages and two retries. Now there is one message, and its retry loads everything and saves what wasn't. On a phone, the title moved by up to 110 px while loading; now nothing moves. The field for the first habit has a name. Long names no longer touch the next column. The progress bar is visible in high contrast. A tick on a slow server no longer moves the rows below it.
- **Decided:** The message floats at the bottom, because on a phone the top of the page is often out of view. A habit's name or form that wasn't saved stays open and is sent with its own button, not by the retry, because it may still be changed. A failed tick now also shows the message about the server, if that is the reason.
- **Review:** Found six smaller problems, all fixed. The floating message could cover the box that was just ticked. A retry that worked could say "Couldn't load…" for a moment. A retry after midnight stayed on the day before.
- **Verified:** While loading, the layout shift that the browser measures is 0 in every state. Everything was done once with only a keyboard at 360 px, also during an outage.
- **Tests:** A request that is still on its way when a page test ends no longer looks for a real server. That was the "ECONNREFUSED" noise.
- **Next:** Task 3.8.

### 2026-12-25 (task 3.12, water, steps and focused time)
- **Done:** Three cards on the Overview. Water goes up with a tap, steps and focused time are typed in, also for past days. Each can have a daily target, which counts in the month graph like a habit. No new package was needed.
- **Migration:** `0002_daily_numbers` adds two tables and changes nothing else. Run `npm run db:migrate` after updating.
- **Decided:** A changed or removed target counts from today on, and past days keep theirs. The day's total is sent, never "one more", so nothing is counted twice. On a phone, the cards come after the habits and before the graph. The progress bar and Yuyu still count habits only. The graph is now there before the first habit too, because a target can count without one.
- **Verified:** The week of 6 to 12 December in the app matches the one worked out by hand from the test database, with targets that start in the middle of it: 2 of 5, 4 of 6, 2 of 5, 3 of 6, 4 of 4, 6 of 6, 2 of 5. 20 taps in 0.2 seconds all counted. Looked at in light and dark at 360, 390, 1024 and 1440 px.
- **Fixed:** The random "Query read timeout" in the database tests. Emptying the tables with `truncate` makes new files on disk, which sometimes took too long on Windows. They are now emptied with `delete`, which takes 0.2 ms instead of 9.
- **Broke (and why):** Several taps before the page was drawn again counted as one, because each counted from the number on the page. They now count from the newest one. The review found 12 smaller problems, all fixed: a target that couldn't be saved could go unmentioned, the first click after typing could miss its button because the card had just changed height, and at midnight typed steps were lost.
- **Next:** Task 3.5.

### 2026-12-25 (task 3.11, the month graph)
- **Done:** A card with one block for each day of the month, stronger the more was done, under Yuyu and the progress bar. On smaller screens it comes after the habits, so those stay on the first screen. It is only for looking at. No migration or new package was needed.
- **Decided:** The strongest color is only for a day on which everything was done, and the three in between are for each third. A day without anything due looks like a day with nothing done, and its text says "nothing due". If the month can't be loaded again after a change, the colors go away instead of showing an old one.
- **Verified:** The week of 6 to 12 December in the app matches the one worked out by hand from the test database: 1 of 4, 2 of 4, 1 of 3, 2 of 4, 0 of 1, 2 of 3, 1 of 2. It has a change of days, a skip and an archived habit in it. Looked at in light and dark at 360, 390, 1024 and 1440 px, and in grayscale.
- **Broke (and why):** The review found that "Couldn't load this month" stayed for a moment when going to another month, because the failure didn't say which month it was about. Opening the Overview again also loaded the month twice. Both have tests that failed first. In a high-contrast theme, the graph's colors could be the wrong way around.
- **Next:** Task 3.12.

### 2026-12-25 (task 3.10, sidebar and pages)
- **Done:** A sidebar, or a bar at the bottom on a small screen, with Overview, Habits, Goals and Journal. The Habits page has a table of all habits: days, streak, longest streak and the last 30 days in percent. "Other habits" is gone from the Overview. No migration or new package was needed.
- **Decided:** The four addresses are read with a few lines of our own instead of a router package (see `ARCHITECTURE.md`). A page that was opened stays in memory, so nothing typed is lost by looking at another page. A change that fails after Youmu left the page is reported on whatever page is open, with a link back. Going to another page never waits for a save.
- **Changed:** The month graph comes before the cards for water, steps and focused time, and is only for looking at (F18).
- **Verified:** In a real browser on the test database: light and dark at 360, 390, 1024 and 1440 px, keyboard, back button, direct and unknown addresses.
- **Broke (and why):** The review found two ways to lose a change without a word. Opening another page with the mouse while typing a name didn't save it, because the field thought it was gone when it was only hidden. And a form left open on one page put back the old name or days after a change on the other, because it always sent both. It now sends only what was changed in it. Each has tests that failed first.
- **Next:** Task 3.11.

### 2026-12-25 (task 3.4, a habit's numbers)
- **Done:** The pencil opens a habit's form with its longest streak and its last 30 days under it. The numbers come with the day's list, so nothing is loaded for them. An open form, and what was typed in it, is still there after a look at a past day. No migration or new package was needed.
- **Changed:** This task first had a month calendar under the form too, with a request of its own. Youmu tried it and didn't want it: it didn't make sense there. It is gone, with everything that only it used. AC3.7, AC3.9 and AC3.10 are dropped.
- **Verified:** The numbers in the app match the ones worked out by hand from the database. E1 still matches 46 of 46.
- **Broke (and why):** The review found that the keyboard's place could jump into a half-typed name on the way back to today. It has a test that failed first.
- **Next:** Plan the new pages.

### 2026-12-25 (task 3.3, streaks and completion rates)
- **Done:** Today's list shows each habit's streak beside its name. The longest streak and the rate for the last 30 days are calculated too, and will be shown in 3.4. No migration or new package was needed.
- **E1: 46 of 46 match (100%).** The first 40 were committed before the code. The independent review worked them out again and agreed on all 40, and named kinds of history that were missing, so 6 more were added. No answer had to be changed. Then 14 rules were broken on purpose, one at a time, and E1 caught each one. `ARCHITECTURE.md` section 5 explains how it works.
- **Decided:** A day spent archived never counts, not even with a tick from earlier that day. If Youmu restores the habit the same day, the tick counts again. There is no second implementation to compare with on random histories, because every rule broken on purpose was already caught by the table.
- **Speed:** The server works out today's list in about 30 ms with 20 habits and 3 years of check-ins. A past day takes 2 ms.
- **Broke (and why):** The review found that the eval could skip or misread a badly written row, for example with a forgotten comma. It now refuses every line it can't read exactly. An old streak also stayed beside a changed tick when the list couldn't be loaded again; now it shows none.
- **Next:** Task 3.4.

### 2026-12-25 (task 3.2, skipping and past days)
- **Done:** Open habits have a "Skip" button and skipped ones an "Undo". Arrows beside the date go to past days, back to the first habit's first day, to tick, skip or undo there. "Today" goes back. No migration or new package was needed.
- **Changed on purpose:** The server used to refuse a check-in for any day but today, so a tick just after midnight had to be repeated and could only land on the new day. Now it is saved on the day the page showed (AC2.12). The tests that expected the refusal say this now. Future days are still refused.
- **Decided:** A day and its habits arrive together, and the old day stays until then. If something can't be saved, the page stays on that day so the message is seen. Yuyu is quiet on past days, because her lines are about today. The day isn't in the address: moving waits for saves and can be refused, which doesn't fit the browser's back button.
- **Broke (and why):** The review found that a tick could fail without a message if the page moved on at midnight just before, and that a late tick with a lost answer left the page on yesterday. Both came from deciding which day to load without looking at the tick. Each now has a test that failed first. The year 0 gave a server error, and is now refused as a date.
- **Next:** Task 3.3.

### 2026-12-24 (task 3.1b, renaming, editing and archiving)
- **Done:** Clicking a name edits it in place. The pencil opens a form for the name, the days and archiving. "Other habits" holds what isn't due today and what is archived. A change of days, archiving and restoring start a new row in the schedule history today, so past days keep theirs. No migration was needed.
- **Decided:** Leaving the name field saves it, unless the name is wrong: then the old one comes back. A click elsewhere lands first, so the page can't move under it. Each kind of change has its own request that can be repeated. If the day changed meanwhile, the page sends the change again for the new day, because it always means "from today on".
- **Broke (and why):** The review found 7 rare ways to lose a change or show a wrong message, mostly around lost answers, midnight and two actions at once. Each now has a test that failed first.
- **Next:** Task 3.2.

### 2026-12-24 (task 3.1a, schedules)
- **Done:** A habit is for every day or chosen weekdays, and shows on those days. When it isn't due today, the form says when it comes first. Schedules have their own table with a row per change, so a later change won't touch past days. A new habit carries a request id, so a repeat is saved once. Times per week was dropped (Youmu's choice).
- **Database:** migration `0001` moves the schedules to the new table. It runs all or nothing, and stops if it finds a weekly habit. Its test compares a filled database before and after.
- **Broke (and why):** The day buttons could be changed while a habit was being saved, because React reports a checkbox click even when it is cancelled. A test caught it, and they are now disabled while saving.
- **Next:** Task 3.1b.

### 2026-12-24 (task 2.6, phase review)
- **Done:** `CLAUDE.md` is shorter, without what the checks already enforce. Docs match the code again, and "Last updated" lines are gone because git knows the dates. New `README.md` with the setup, tried on a fresh copy. The page now checks the health answer with Zod too. The tests share one logger that records.
- **Broke (and why):** Nothing. No mistake had happened twice without a check already covering it, so there is no new check.
- **Next:** Task 3.1.

### 2026-12-24 (task 2.5, first slice)
- **Done:** Daily habits are real: add, tick, undo, and they are still there after a reload. "Today" follows `APP_TIMEZONE`. A failed save says so and offers "Try again". Yuyu's line follows how much is done. The sample data, goal card and Skip button are gone until Phase 3. The page has its own tests now. No migration was needed.
- **Broke (and why):** The first tests for "today" expected midnight at 08:00 UTC. British Columbia stopped changing its clocks in 2026, so it is 07:00 UTC in winter too. The code was right and the tests were wrong.
- **Known:** If the connection drops right after the server saves a new habit, and the list can't be loaded either, trying again adds it twice. Preventing it needs an extra column. The reason for a failed load is looked up once, so it can be old until "Try again" is pressed.
- **Next:** Task 2.6.

### 2026-12-24 (task 2.4a, code health)
- **Done:** Code moved into feature folders. The health answer has one definition in `shared/`. A habit's status is separate from saving it. `npm run check` now also finds folder rule breaks, import cycles, long files, complex functions, unused code and copied blocks. Each check was tried with a problem added on purpose. Task 2.4 is approved.
- **Broke (and why):** The folder rules were first written in Biome, which compares import paths as text. That took ten near-identical blocks and still limited subfolders. dependency-cruiser follows the import to the real file, so it needs each rule once.
- **Next:** Task 2.5. It puts its request and answer definitions in `shared/`.

### 2026-12-24 (task 2.4, Yuyu as a sticker)
- **Done:** Yuyu stands on the page as a sticker with a white outline, and talks in a speech bubble. The outline follows any picture with a transparent background. AC8.3 now shows a goal's unit only when its title doesn't include it (not built yet, the goal card is a sample).
- **Broke (and why):** Nothing.
- **Next:** Youmu looks at the sample page again. If it's approved, tick 2.4 and start 2.5.

### 2026-12-24 (task 2.4, changes after Youmu's first look)
- **Done:** One button for light and dark, with no "device" option; the page still starts in the device's mode. Labels and descriptions that the layout already explains are gone, and the principle is in `DESIGN.md`. Server status shows only when there's a problem, now under the header. On a phone the first habit is visible without scrolling.
- **Broke (and why):** Nothing.
- **Next:** Youmu looks at the sample page again. If it's approved, tick 2.4 and start 2.5.

### 2026-12-24 (task 2.4, design foundation)
- **Done:** Tailwind and shadcn/ui, the colors from `DESIGN.md`, light and dark mode, the font, and a sample dashboard with made-up data (`client/src/sample-data.ts`). Tests cover the theme logic and the contrast of every color pair.
- **Broke (and why):** Nothing.
- **Next:** Youmu looks at the sample page in both modes. If it's approved, tick 2.4 and start 2.5.

### 2026-12-24 (task 2.3, database)
- **Done:** Tables for goals, habits and check-ins, with the first migration applied to `yuyuloop_dev`. The health route answers 503 when the database doesn't respond. Database errors are logged without the values in them. 55 tests, run against a real PostgreSQL here and on GitHub. Task 2.2 is done too: `main` needs a PR and passing checks.
- **Broke (and why):** Nothing.
- **Known:** Drizzle Kit brings 4 moderate advisories through an old esbuild. They affect development only, and Youmu accepted them.
- **Next:** Task 2.4.

### 2026-12-23 (task 2.1, project skeleton)
- **Done:** Workspaces, Express server with a health route and request logs, a plain page that shows whether the server is reachable, 16 tests, `npm run check`, and three GitHub checks (check, secret scan, package scan).
- **Broke (and why):** Biome 2.6 also formats Markdown and rewrote the docs. They were restored, and `biome.json` now skips Markdown.
- **Next:** Task 2.2 (Youmu, on GitHub), then 2.3. In 2.3, check what a failed Drizzle query puts in its error message: the server logs that message, and it must not contain habit or goal names (AC15.3).

### 2026-12-23 (monitoring and observability)
- **Done:** PR 1 merged, so the docs are approved. Node.js updated and the Taste Skill installed. Monitoring and observability added as a learning goal (G6, F15, E5, Phase 4).
- **Broke (and why):** Nothing.
- **Next:** Task 2.1.

### 2026-12-23 (review answers)
- **Done:** Goals added to the first version (F8). Light and dark color tokens and Yuyu's voice added to `DESIGN.md`. Tasks 0.2, 0.3 and 0.4 done.
- **Broke (and why):** The first commit showed Youmu's personal email, because git on the PC used it. The commit was replaced and git now uses the private GitHub address.
- **Next:** Youmu updates Node.js, installs the Taste Skill and merges the docs PR. Then task 2.1.

### 2026-12-23 (project setup)
- **Done:** Docs drafted with /new-project. Researched common habit tracker features (`PRD.md`, section 8) and checked current package versions (`ARCHITECTURE.md`, Sources).
- **Broke (and why):** Nothing.
- **Next:** Youmu does the Phase 0 installs and reviews the docs (Phase 1).

## Environment notes
- Developed on Windows.
- Node.js: 26.15.1 LTS.
- PostgreSQL: 18.6, running as a Windows service. Databases `yuyuloop_dev` and `yuyuloop_test` created by Youmu.
- GitHub CLI: 2.108.0, signed in as `norugie`.
- Graphify: 0.9.95.
