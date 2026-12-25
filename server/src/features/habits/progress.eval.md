# E1: are the streak and completion rules right?

The answers in this table were worked out by hand from the rules in `PRD.md` (F3), before the code was written. `npm run eval` runs every row through the real code. The target is a 100% match.

**When a row fails, never change its answer to match the code.** Work it out again from the rules, and fix whichever is wrong.

## How to read a row
**Days** has one mark for each day, from the habit's first day up to today. A space starts a new week, on Sunday.

| Mark | Means |
|---|---|
| `x` | done |
| `-` | skipped |
| `.` | open: nothing was filled in, although the habit was due |
| `~` | nothing was filled in, and the habit wasn't due or was archived |
| `x*30` | 30 of the same mark in a row |

- **Streak** and **Longest** are in days.
- **Last 30 days** is how many days were done, of the ones that count. It is "none" when no day counts.

To add an example, add a row. The dates carry their weekday, and the eval checks that it's right, that the marks end today, and that each space comes before a Sunday.

## Examples
| Example | Schedule | Days | Today | Streak | Longest | Last 30 days | Why |
|---|---|---|---|---|---|---|---|
| Added today, still open | every day from Mon 2026-05-04 | `.` | Mon 2026-05-04 | 0 | 0 | none | Today is left out while it is open |
| First day done | every day from Mon 2026-05-04 | `x` | Mon 2026-05-04 | 1 | 1 | 1 of 1 | Today counts as soon as it is done |
| First day skipped | every day from Mon 2026-05-04 | `-` | Mon 2026-05-04 | 0 | 0 | none | A skip adds nothing and doesn't count |
| Never done | every day from Mon 2026-05-04 | `.....` | Fri 2026-05-08 | 0 | 0 | 0 of 4 | Four missed days, and today is still open |
| Every day done | every day from Mon 2026-05-04 | `xxxxx` | Fri 2026-05-08 | 5 | 5 | 5 of 5 | Five in a row |
| Today still open after a run | every day from Mon 2026-05-04 | `xxxx.` | Fri 2026-05-08 | 4 | 4 | 4 of 4 | Today can still be done, so it breaks nothing |
| Today skipped after a run | every day from Mon 2026-05-04 | `xxxx-` | Fri 2026-05-08 | 4 | 4 | 4 of 4 | A skip neither adds nor breaks |
| Skipped yesterday, today open | every day from Mon 2026-05-04 | `xxx-.` | Fri 2026-05-08 | 3 | 3 | 3 of 3 | Neither yesterday nor today breaks the run of 3 |
| Missed, then skipped, today open | every day from Mon 2026-05-04 | `xx.-.` | Fri 2026-05-08 | 0 | 2 | 2 of 3 | Wednesday's miss ended the streak, and nothing was done since |
| Missed in the middle | every day from Mon 2026-05-04 | `xxxx.x x` | Sun 2026-05-10 | 2 | 4 | 6 of 7 | The miss on Friday ends the run of 4, and Saturday starts a new one |
| Missed yesterday, today open | every day from Mon 2026-05-04 | `xxx..` | Fri 2026-05-08 | 0 | 3 | 3 of 4 | Yesterday's miss ends the streak, today doesn't matter yet |
| Missed yesterday, today done | every day from Mon 2026-05-04 | `xxx.x` | Fri 2026-05-08 | 1 | 3 | 4 of 5 | Today starts again at 1 |
| Skipped in the middle | every day from Mon 2026-05-04 | `xx-xx` | Fri 2026-05-08 | 4 | 4 | 4 of 4 | The run goes on over the skip, which isn't counted itself |
| Skipped right after a miss | every day from Mon 2026-05-04 | `xx.-x` | Fri 2026-05-08 | 1 | 2 | 3 of 4 | The skip doesn't repair the miss before it |
| Only skips | every day from Mon 2026-05-04 | `-----` | Fri 2026-05-08 | 0 | 0 | none | Nothing is left to count, so there is no rate, not even 0 |
| Weekdays, over a weekend | Mon Tue Wed Thu Fri from Mon 2026-05-04 | `xxxxx~ ~x` | Mon 2026-05-11 | 6 | 6 | 6 of 6 | Saturday and Sunday weren't due |
| Weekdays, on a Sunday | Mon Tue Wed Thu Fri from Mon 2026-05-04 | `xxxxx~ ~` | Sun 2026-05-10 | 5 | 5 | 5 of 5 | Today isn't due either, so the streak just stays |
| Chosen days with a miss | Mon Wed Fri from Mon 2026-05-04 | `x~.~x~ ~x` | Mon 2026-05-11 | 2 | 2 | 3 of 4 | Wednesday was due and missed. Friday and Monday are in a row |
| Fewer days from Friday on | every day from Mon 2026-05-04, Mon Fri from Fri 2026-05-08 | `xxxxx~ ~x~` | Tue 2026-05-12 | 6 | 6 | 6 of 6 | The weekend wasn't due under the new schedule |
| Not due any more from today on | every day from Mon 2026-05-04, Mon from Fri 2026-05-08 | `xxxx~` | Fri 2026-05-08 | 4 | 4 | 4 of 4 | The new schedule already counts today, so today isn't due |
| A miss from before the change | every day from Mon 2026-05-04, Mon Fri from Fri 2026-05-08 | `xx.xx~ ~x` | Mon 2026-05-11 | 3 | 3 | 5 of 6 | Wednesday was due under the old schedule, so it stays a miss |
| More days from Wednesday on | Mon from Mon 2026-05-04, every day from Wed 2026-05-13 | `x~~~~~ ~x~xx` | Thu 2026-05-14 | 4 | 4 | 4 of 4 | The days between the two Mondays weren't due yet |
| Archived, then restored | every day from Mon 2026-05-04, archived from Thu 2026-05-07, every day from Mon 2026-05-11 | `xxx~~~ ~xx` | Tue 2026-05-12 | 5 | 5 | 5 of 5 | Archived days don't count, so the streak goes on after them |
| Restored for other days | every day from Mon 2026-05-04, archived from Thu 2026-05-07, Mon Fri from Mon 2026-05-11 | `xxx~~~ ~x~~~.` | Fri 2026-05-15 | 4 | 4 | 4 of 4 | Three days before the archive and Monday after it. Friday is still open |
| Archived for part of the 30 days | every day from Fri 2026-05-01, archived from Mon 2026-05-11, every day from Thu 2026-05-21 | `.x*9~*10x*10` | Sat 2026-05-30 | 19 | 19 | 19 of 20 | 1 May was missed, then 9 and 10 days done with 10 archived days between them |
| Missed before it was archived | every day from Mon 2026-05-04, archived from Thu 2026-05-07, every day from Mon 2026-05-11 | `x.x~~~ ~.` | Mon 2026-05-11 | 1 | 1 | 2 of 3 | Tuesday's miss ended the first run, Wednesday is the streak |
| Ticked, then archived that day | every day from Mon 2026-05-04, archived from Thu 2026-05-07 | `xxxx~` | Fri 2026-05-08 | 3 | 3 | 3 of 3 | Thursday is an archived day, so its tick doesn't count |
| Before filling in Wednesday | every day from Mon 2026-05-04 | `xx.xxx` | Sat 2026-05-09 | 3 | 3 | 5 of 6 | Thursday to Saturday |
| After filling in Wednesday | every day from Mon 2026-05-04 | `xxxxxx` | Sat 2026-05-09 | 6 | 6 | 6 of 6 | The two runs become one |
| After undoing Friday | every day from Mon 2026-05-04 | `xxxx.x` | Sat 2026-05-09 | 1 | 4 | 5 of 6 | One run becomes two |
| Ticked on a day that is no longer due | every day from Mon 2026-05-04, Mon from Fri 2026-05-08 | `xxxxx~ ~x` | Mon 2026-05-11 | 6 | 6 | 6 of 6 | Friday was ticked before the days changed, and a check-in always counts |
| Skipped on a day that is no longer due | every day from Mon 2026-05-04, Mon from Fri 2026-05-08 | `xxxx-~ ~x` | Mon 2026-05-11 | 5 | 5 | 5 of 5 | Friday's skip is left out, like any other skip |
| From one week to the next | every day from Fri 2026-05-08 | `xx xx` | Mon 2026-05-11 | 4 | 4 | 4 of 4 | Sunday starts a new week, not a new streak |
| From one month to the next | every day from Wed 2026-04-29 | `xxxx` | Sat 2026-05-02 | 4 | 4 | 4 of 4 | April has 30 days |
| From one year to the next | every day from Wed 2026-12-30 | `xxxx` | Sat 2027-01-02 | 4 | 4 | 4 of 4 | 30 and 31 December, 1 and 2 January |
| Missed on 29 February | every day from Sun 2028-02-27 | `xx.x` | Wed 2028-03-01 | 1 | 2 | 3 of 4 | 2028 has a 29 February, and it was missed |
| February without a 29th | every day from Sat 2027-02-27 | `x xx` | Mon 2027-03-01 | 3 | 3 | 3 of 3 | 1 March comes right after 28 February |
| Clocks go forward in Vancouver | every day from Fri 2026-03-06 | `xx xx` | Mon 2026-03-09 | 4 | 4 | 4 of 4 | Sunday 8 March had 23 hours, and is still one day |
| Clocks go back in Vancouver | every day from Fri 2025-10-31 | `xx xx` | Mon 2025-11-03 | 4 | 4 | 4 of 4 | Sunday 2 November had 25 hours, and is still one day |
| The first of 30 days was missed | every day from Fri 2026-05-01 | `.x*29` | Sat 2026-05-30 | 29 | 29 | 29 of 30 | 1 May is the 30th day back, counting today, so it still counts |
| The first of 31 days was missed | every day from Thu 2026-04-30 | `.x*30` | Sat 2026-05-30 | 30 | 30 | 30 of 30 | 30 April is one day too old for the rate |
| 30 days with today still open | every day from Thu 2026-04-30 | `x.x*28.` | Sat 2026-05-30 | 28 | 28 | 28 of 29 | The 30 days still end today. The miss on 1 May counts, and 30 April doesn't |
| Skips in the last 30 days | every day from Fri 2026-05-01 | `-*10x*15.*4x` | Sat 2026-05-30 | 1 | 15 | 16 of 20 | The 10 skips are left out: 16 done and 4 missed |
| Once a week for a month | Mon from Mon 2026-05-04 | `x~*6x~*6.~*6x~*5` | Sat 2026-05-30 | 1 | 2 | 3 of 4 | Four Mondays, the third one missed |
| Archived for months | every day from Mon 2026-01-05, archived from Thu 2026-01-08 | `xxx~*143` | Sat 2026-05-30 | 3 | 3 | none | Nothing broke the streak, but no day of the last 30 counts |
| Two years | every day from Wed 2025-01-01 | `x*400.x*200-x*128` | Thu 2026-12-31 | 328 | 400 | 30 of 30 | 200 and 128 with a skip between them. The 400 before the miss stay the longest |
