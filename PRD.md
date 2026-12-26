# PRD — YuyuLoop

Status: **approved** (PR 1, 2026-12-23) · Owner: Youmu

Features F1 to F5 are a proposal based on the research in section 8. F8 (goals) was asked for by Youmu; its details are a proposal. Youmu approved them by merging PR 1. F15 was added after that. F16 to F18 are Youmu's dashboard plan of 2026-12-25; the details marked "proposal" are Claude's.

## 1. Problem
Youmu wants to stay on top of the things they want to achieve next year and in the years after. YuyuLoop puts the daily steps in one place, shows whether they are happening, and has a character who makes it feel good to keep going.

## 2. Users
| User | Need |
|---|---|
| Youmu (the only user for now) | See what to do today, tick it off quickly, see progress over time, and feel encouraged |

## 3. Goals
- G1. Checking in on today's habits takes seconds.
- G2. Progress on habits and goals is visible over weeks, months and years.
- G3. Yuyu encourages and never scolds, including after a missed day.
- G4. Another character can be added later without rewriting the app.
- G5. Learning: every feature has testable acceptance criteria, and quality is measured with evals.
- G6. Learning: Youmu can see what the running app is doing, and can find the cause of a problem from its logs, metrics and traces.

## 4. Non-goals
- No LLM. Yuyu's lines are written in advance.
- No paid tools or services, apart from the VPS.
- No social features, sharing or multiple users.
- No native mobile app.
- Not in the first version: final Yuyu artwork (a placeholder is used) and a character picker.

## 5. Features
Only the first version gets full acceptance criteria. Later features stay one line each until they're next.

Each acceptance criterion (AC) has an id and says how it's checked: **[unit]** automated test, **[int]** integration test, **[eval]** measured by an eval, **[manual]** checked by hand.

**Terms**
- **Today**: the current date in the configured time zone, not the server's.
- **Schedule**: the weekdays a habit is for. Every day means all seven.
- **Due**: a habit is due on the weekdays in its schedule, from the day it starts until it is archived.
- **Week**: Sunday to Saturday.
- **Counted day**: a day the habit was due by the schedule in force then, or has a check-in. Days spent archived never count, not even with a check-in, and the day of archiving is the first of them. Days before the habit started don't count either.

### F1. Manage habits (MVP)
- **AC1.1** WHEN Youmu submits a habit with a name and a schedule, THE app SHALL save it and show it on the days it is due. When that isn't today, it says which day comes first. [int]
- **AC1.2** THE app SHALL support two schedules: every day and chosen weekdays. [unit]
- **AC1.3** WHEN a new or changed habit is submitted with an empty name or no weekday chosen, THE app SHALL reject it, save nothing, and say which field is wrong. [int]
- **AC1.4** WHEN Youmu edits a habit's name, THE app SHALL keep all its past check-ins. [int]
- **AC1.5** WHEN Youmu archives a habit, THE app SHALL remove it from today's list and keep its history. [int]
- **AC1.6** WHEN Youmu restores an archived habit, THE app SHALL show it again with its history. [int]
- **AC1.7** WHEN Youmu clicks a habit's name, THE app SHALL let them edit the name right there. Enter or leaving the field saves it, and Esc keeps the old name. [int]
- **AC1.8** WHEN Youmu changes a habit's schedule, THE app SHALL use the new one from that day on, and keep the old one for the days before. [int]
- **AC1.9** WHEN the same new habit is sent twice, for example because the first answer got lost, THE app SHALL save it once. [int]
- **AC1.10** THE Habits page SHALL list every habit, also those that aren't due today, with the archived ones apart. Each can be changed or restored there. [int]
- **AC1.11** WHEN a schedule change, archiving or restoring comes from a page that still shows an earlier day, THE app SHALL leave that day as it is, and count the change from today. [int]
- **AC1.12** WHEN Youmu goes to another day while a habit's form is open, THE app SHALL keep the form and what was typed, and show it again when they come back to today. The same goes for looking at another page. [int]

### F2. Check in (MVP)
- **AC2.1** WHEN the dashboard opens, THE app SHALL list the habits due today with their status: open, done or skipped. [int]
- **AC2.2** WHEN Youmu marks a habit done, THE app SHALL save it for that date and still show it as done after a reload. [int]
- **AC2.3** WHEN Youmu marks a habit skipped, THE app SHALL save it as skipped, separate from done and missed. [int]
- **AC2.4** WHEN Youmu undoes a check-in, THE app SHALL return that day to open. [int]
- **AC2.5** WHEN the same habit and date are submitted twice, THE app SHALL keep one check-in. [int]
- **AC2.6** WHEN Youmu fills in a past date, THE app SHALL save it and update the streak and completion rate. [int]
- **AC2.7** WHEN a check-in is for a future date, THE app SHALL reject it. [int]
- **AC2.8** WHEN the server and the configured time zone are on different dates, THE app SHALL use the configured time zone's date as today. [unit]
- **AC2.9** WHEN a check-in is for a day the habit isn't due, THE app SHALL reject it, but still allow undoing one that exists. [int]
- **AC2.10** WHEN Youmu goes back or forward a day, THE app SHALL show the habits that were due on that day, by the schedule in force then, with their status. The days go from the first habit's first day up to today. [int]
- **AC2.11** WHILE a past day is shown, THE app SHALL let Youmu tick, skip and undo on that day only, and offer no adding, renaming, editing, archiving or restoring. [int]
- **AC2.12** WHEN a check-in comes from a page that still shows the day before, for example just after midnight, THE app SHALL save it on the day the page showed, and then show the new day. [int]

### F3. Streaks and progress (MVP)
- **AC3.1** THE app SHALL count a habit's streak in counted days done in a row. The longest streak is the longest one in the whole history, including the current one. [eval]
- **AC3.2** Dropped on 2026-12-24, together with times-per-week schedules.
- **AC3.3** WHEN a counted day is skipped, THE app SHALL neither add to the streak nor break it. [eval]
- **AC3.4** WHILE today is open, THE app SHALL leave it out: it doesn't break the streak or lower the completion rate. [eval]
- **AC3.5** WHEN a counted day before today has no check-in, THE app SHALL end the current streak and keep the longest streak. The longest streak is shown under the habit's form, such as "16 days". [eval] [int]
- **AC3.6** THE app SHALL show each habit's completion rate under its form, such as "20 of 23": how many of the counted days were done in the 30 days that end today, leaving out skipped days. When no day is left, there is no rate. [eval] [int]
- **AC3.7** Dropped on 2026-12-25. Youmu tried the month calendar under each habit and it didn't make sense there. The two numbers stay (AC3.5 and AC3.6).
- **AC3.8** THE app SHALL show each habit's current streak beside its name on today's list, such as "6 days". It shows nothing at 0 or on a past day, and never points out a streak that ended. [int]
- **AC3.9** Dropped on 2026-12-25 with the calendar (AC3.7).
- **AC3.10** Dropped on 2026-12-25 with the calendar (AC3.7).

### F4. Yuyu (MVP)
- **AC4.1** WHEN the dashboard opens, THE app SHALL show Yuyu's placeholder image and a line that fits today's progress: nothing done, some done, all done, or nothing due. [unit]
- **AC4.2** WHEN Youmu marks a habit done, THE app SHALL show a cheer from Yuyu without blocking the next check-in. [manual]
- **AC4.3** WHEN Youmu returns after a missed day, THE app SHALL show a welcoming line that doesn't mention failure or a lost streak. [unit]
- **AC4.4** WHEN a second character is added, THE app SHALL need only a new character data file and its images, with no change to the code that picks lines. [unit]

### F5. Dashboard (MVP)
- **AC5.1** WHEN the app opens, THE dashboard SHALL show today's habits, today's progress and Yuyu. [manual]
- **AC5.2** WHEN there are no habits, THE dashboard SHALL show how to add the first one. [manual]
- **AC5.3** WHEN the server can't be reached, THE dashboard SHALL say so in one place, keep what was typed, and not show a failed change as saved. One retry loads everything again and sends the ticks, numbers and targets that weren't saved. When only a part can't be loaded, the message names it. [int]
- **AC5.4** THE dashboard SHALL be usable at phone width (360 px) and with a keyboard only. [manual]
- **AC5.5** THE app SHALL have a light and a dark mode, follow the device's setting at first, and remember a choice made in the app. [manual]
- **AC5.6** WHILE the dashboard is loading, it SHALL keep the space of what is still to come, so nothing moves when it arrives. [manual]

### F8. Goals (later)
Youmu wants to plan the Goals page separately, so these criteria wait for that.

A goal has an end, such as "read 24 books". A habit repeats, such as "read every day". Youmu adds both in the app; none are built in.

- **AC8.1** WHEN Youmu submits a goal with a title, THE app SHALL save it and show it in the goal list. A target number with a unit, and a target date, are optional. [int]
- **AC8.2** WHEN a goal is submitted with an empty title or a target number of zero or less, THE app SHALL reject it, save nothing, and say which field is wrong. [int]
- **AC8.3** WHEN Youmu updates the current number of a goal with a target, THE app SHALL save it and show progress such as "5 of 24". The unit is shown only when the goal's title doesn't include it. [int]
- **AC8.4** WHEN Youmu marks a goal achieved, THE app SHALL save the date, move it out of the active goals, and allow undoing it. [int]
- **AC8.5** WHEN Youmu links a habit to a goal, THE app SHALL show that habit on the goal. A habit belongs to one goal or none. [int]
- **AC8.6** WHEN Youmu edits a goal, THE app SHALL keep its progress and linked habits. [int]
- **AC8.7** WHEN Youmu deletes a goal, THE app SHALL ask first, and keep its habits and their history. [int]
- **AC8.8** WHEN a goal is achieved, THE app SHALL show a cheer from Yuyu made for goals. [manual]

### F15. Monitoring and observability
Monitoring tells you that something is wrong. Observability is being able to work out why, from what the app records about itself.

Built with the first version:
- **AC15.1** WHEN the API answers a request, THE server SHALL write one structured log line with a request id, method, route, status and duration. [int]
- **AC15.2** WHEN an unexpected error happens, THE server SHALL log it with the request id, and send the browser that id without the error's internals. [int]
- **AC15.3** THE logs SHALL NOT contain passwords, request bodies, or habit and goal names. [int]
- **AC15.4** WHEN the health route is called, THE server SHALL answer 200 if the database responds and 503 if it doesn't. [int]

Built in Phase 4:
- **AC15.5** THE server SHALL offer metrics for request count, errors and duration per route, and for memory and database connections. [int]
- **AC15.6** THE monitoring dashboard SHALL show traffic, errors, response time and how full the system is. [manual]
- **AC15.7** WHEN the app is down or errors stay high for 5 minutes, THE monitoring SHALL raise an alert. [manual]
- **AC15.8** WHEN Youmu opens the trace of a check-in, THE trace SHALL show the time spent in the request and in each database query. [manual]

### F16. Pages (dashboard, part 1)
- **AC16.1** THE app SHALL have four pages, Overview, Habits, Goals and Journal, reached from a sidebar, or from a bar at the bottom on a small screen. The current one is marked without relying on color. [int] [manual]
- **AC16.2** THE pages SHALL each have their own address and title, so that the back button, reloading, bookmarks and new tabs work. [int]
- **AC16.3** WHEN an address doesn't exist, THE app SHALL say so and offer the way to the Overview. [int]
- **AC16.4** THE Habits page SHALL show a table of all habits with their days, current streak, longest streak and the percentage done over the last 30 days (AC3.6). [int]
- **AC16.5** WHEN Youmu opens a habit in the table, THE app SHALL show the same form and numbers as on the Overview. An archived habit has its longest streak and its rate in the table. [int]
- **AC16.6** WHEN something changes on one page, THE other pages SHALL show it when they are opened. [int]
- **AC16.7** WHEN a change can't be saved after Youmu went to another page, THE app SHALL say so there, with the way back to it. [int]
- **AC16.8** THE Goals and Journal pages SHALL show a line from Yuyu until they are planned. [int]
- **AC16.9** WHEN Youmu saves a habit's form, THE app SHALL change only what they changed in it, so a form that was still open never undoes a change made on another page. [int]

### F18. Month graph (dashboard, part 2)
Like GitHub's contribution graph, but for one month. It is only for looking at.

- **AC18.1** THE Overview SHALL show one filled block for each day of the month of the day that is shown (proposal), under Yuyu and the progress bar, or after the habits on a smaller screen. The more of that day's due habits were done, the stronger its color. Each week is a row, from Sunday to Saturday, and days to come are very faint. [int]
- **AC18.2** THE graph SHALL leave out skipped habits, and habits that weren't due. [int]
- **AC18.3** WHEN a check-in changes, THE graph SHALL show it. [int]
- **AC18.4** THE blocks SHALL NOT be buttons or links, and have no tick, dash, outline or anything else that looks like a checkbox. [int] [manual]
- **AC18.5** THE graph SHALL have a small scale from "Less" to "More", shades that can be told apart in both modes, and a text version for screen readers. [int] [manual]
- **AC18.6** WHEN the month can't be loaded, THE dashboard's one message SHALL say so (AC5.3), without moving the page or keeping Youmu from the habits. The graph shows no colors until then. [int]

### F17. Daily numbers (dashboard, part 3)
Glasses of water, steps and focused hours, typed in by hand. Only these three, so there is no way to add others. There is no timer; one can come later.

- **AC17.1** THE Overview SHALL show a card each for water, steps and focused time, with the number of the day that is shown. [int]
- **AC17.2** WHEN Youmu adds to a number with a tap or types it in, THE app SHALL save it for the day that is shown, today or a past one. [int]
- **AC17.3** WHEN a number is negative, not a number, or impossibly large, or the day hasn't come yet, THE app SHALL reject it, save nothing, and say what is wrong. [int]
- **AC17.4** THE app SHALL let Youmu set a daily target for each card, change it and remove it. Without one, the card only counts. [int]
- **AC17.5** WHEN a target changes, THE app SHALL use the new one from that day on, and keep the old one for the days before (proposal, the same as for schedules in AC1.8). [int]
- **AC17.6** WHEN a target is reached, THE card SHALL show it without relying on color. A target that isn't reached is never pointed out. [int] [manual]
- **AC17.7** WHEN a day has a target, THE month graph (F18) SHALL count it for that day like a habit: done when it was reached. A card without a target is left out. [int]
- **AC17.8** WHEN Youmu taps quickly, or an answer gets lost, THE app SHALL save each glass exactly once. [int]
- **AC17.9** WHEN a number or a target can't be saved, THE app SHALL say so and offer to try again, also after Youmu went to another day. Numbers that can't be loaded never keep them from the habits. [int]

### Later features
- F6. Login (required before the app goes on the VPS)
- F7. Export and backup of all data
- F9. Reminders
- F10. Measurable habits, such as "20 pages" or "2 litres"
- F11. Notes on a check-in
- F12. Categories or times of day
- F13. Year view and long-term statistics
- F14. Character picker

## 6. Evals
| Id | What | How | Target |
|---|---|---|---|
| E1 | Streak and completion rules are right | [Table of hand-worked histories](server/src/features/habits/progress.eval.md) (missed days, skips, chosen weekdays, schedule changes, time spent archived, week and year edges, clock changes) run through the real functions | 100% match |
| E2 | Checking in is quick | Time from opening the dashboard to one habit marked done, by hand, 5 tries | TODO: suggest under 5 seconds |
| E3 | Dashboard stays fast as history grows | Load time with 20 habits and 3 years of made-up check-ins | TODO: suggest under 1 second locally |
| E4 | Yuyu's lines fit the moment and sound like Yuyu | Youmu rates every line for its situation and against the voice guide in `DESIGN.md`: fits, or doesn't | TODO: suggest 90% fit, none scold |
| E5 | Problems can be found from the outside | Claude breaks the local app without saying how. Youmu finds the cause using only logs, metrics and traces, 3 times | TODO: suggest under 10 minutes each |

## 7. Open questions
- Q6. What should the E2, E3, E4 and E5 targets be?
- Q7. Should checking in on a linked habit move the goal's number? Suggested: not in the first version, because one check-in isn't always one book or one kilometre.

**Answered on 2026-12-24**
- Q4. When a habit's schedule changes, past days keep the old schedule and the new one counts from the day of the change (AC1.8). Habits are for every day or chosen weekdays; times per week isn't needed.

**Answered on 2026-12-23**
- Q1. Both habits and goals are tracked. (F8 was in the first version until 2026-12-25.)
- Q2. Youmu will add the habits and goals in the app later, so none are built in.
- Q3. The week starts on Sunday.
- Q5. Yuyu's personality is in `DESIGN.md`, section 4.

## 8. What habit trackers usually have (checked 2026-12-23)
Sources: [Zapier's comparison of Streaks, HabitNow, Way of Life, Habitify and Habitica](https://zapier.com/blog/best-habit-tracker-app/), [Habitify's store listing](https://apps.apple.com/app/id1111447047), [Loop Habit Tracker's README](https://github.com/iSoron/uhabits), and [INSEAD on broken streaks](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive).

| Feature | Seen in | Here |
|---|---|---|
| Flexible schedules | Most | F1 |
| Streaks and statistics | Most | F3 |
| Calendar history | HabitNow, Habitify | dropped (AC3.7) |
| Skipping without breaking a streak | Way of Life | F2, F3 |
| Reminders | HabitNow, Habitify, Loop | F9, later: a web app needs notification permission and a background job |
| Home screen widgets | Most mobile apps | Not planned: this is a web app |
| Numbers or timers | HabitNow, Habitify (timer) | F10, later |
| Notes | Streaks, Way of Life, Habitify | F11, later |
| Data export | Loop | F7, later |
| Character or game layer | Habitica | F4, as encouragement instead of points |

INSEAD reports that people are less likely to continue after a broken streak, and that the effect shrinks when they can repair it. That is why past days can be filled in (AC2.6), skips don't break streaks (AC3.3), and Yuyu doesn't mention lost streaks (AC4.3).
