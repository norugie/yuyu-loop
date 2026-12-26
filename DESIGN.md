# DESIGN — YuyuLoop

Status: **approved** (PR 1, 2026-12-23)

## 1. Principles
- **No gradients and no glass.** Use solid colors. That rules out blurred translucent panels, glows and gradient text too.
- **Today first.** The dashboard opens on what to do now.
- **Yuyu supports the task.** Yuyu is always easy to see and never in the way of a check-in.
- **Encourage, never scold.** Missed days look neutral, not like errors.
- **Works at phone width.**
- **"Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining."** Hidden names for screen readers and error messages stay.

These rules win if the Taste Skill suggests something else.

## 2. Screens and flows
This covers the whole first version, and so does section 5. `TASKS.md` says what is built.

| Screen | Purpose | Main actions | PRD feature |
|---|---|---|---|
| Overview | See and finish today's habits, or those of a past day. Beside them, the month graph. And the daily numbers: water, steps and focused time | Mark done, skip, undo, go to another day, add, rename, edit, archive | F2, F4, F5, F17, F18 |
| Habits | See every habit with its days and numbers | Add, rename, edit, archive, restore | F1, F3, F16 |
| Habit form | Add or edit a habit | Save, cancel, link to a goal | F1, F8 |
| Goals | Empty but for a line from Yuyu, until it is planned | - | F16, F8 |
| Journal | The same | - | F16 |

## 3. Visual language
- Light and dark mode are both in the first version (AC5.5).
- Youmu's four main colors: deep teal `#072a30`, teal `#194b4c`, stone `#c9c1b4`, amber `#e5a657`. The other colors below are supporting shades, approved with the sample page in task 2.4.

| Token | Light | Dark |
|---|---|---|
| Page background | `#f5f2ed` (pale stone) | `#072a30` |
| Card | `#ffffff` | `#0e383d` |
| Text | `#072a30` | `#f5f2ed` |
| Muted text | `#4a5f60` | `#c9c1b4` |
| Main button, and its text | `#194b4c`, `#f5f2ed` | `#e5a657`, `#072a30` |
| Main button, hover | `#0f3a3d` | `#efbd7e` |
| Secondary surface, and its text | `#c9c1b4`, `#072a30` | `#194b4c`, `#f5f2ed` |
| Secondary surface, hover | `#b9b0a1` | `#235a5b` |
| Highlight (done habits), and its text | `#e5a657`, `#072a30` | `#e5a657`, `#072a30` |
| Dumpling, and its outline | `#f5f2ed`, `#072a30` | `#f5f2ed`, `#072a30` |
| Sticker outline | `#ffffff` | `#ffffff` |
| Month graph, from nothing done to everything | `#c9c1b4`, `#949e95`, `#68807b`, `#406563`, `#194b4c` | `#2c6163`, `#64765f`, `#92875c`, `#bc975a`, `#e5a657` |
| Month graph, day to come | `#efebe4` | `#164247` |
| Input border, speech bubble outline and thin sticker edge | `#7d7668` | `#7f9391` |
| Focus ring | `#194b4c` | `#e5a657` |
| Divider (decorative) | `#c9c1b4` | `#194b4c` |
| Error text | `#a3342a` | `#f2a093` |

The app's copy of this table is `client/src/index.css`, the only file that defines interface colors. A test checks the contrast of every pair in it. Text on its page, card, button or surface is at least 4.5:1, and input borders are at least 3:1. Two rules keep it that way:
- In light mode, amber is only a fill behind dark text. As text or a thin icon on the pale background it reaches just 1.9:1.
- In light mode, don't put muted text on the stone surface (3.8:1). Use the normal text color there.

- The month graph's colors go from the secondary surface to the main button's color, in steps of 30, 55, 78 and 100 percent. In dark mode the first one is lighter than the secondary surface, which was too close to the card. The test checks that each step is lighter or darker than the one before, so they also differ in grayscale.
- Font: [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) (SIL Open Font License), served by the app itself. Its strokes come from calligraphy, but it stays easy to read. Regular, medium and bold, and medium italic for Yuyu's words only.
- Type scale: Tailwind's, with 18 px body text because the font runs small. Small text is 16 px, habit names 20 px, and the page title 36 px on a phone and 48 px from 640 px.
- Spacing scale: Tailwind's default.
- Shadows: none or very subtle. Separate areas with space, borders and solid color.
- Yuyu: a die-cut sticker standing directly on the page, with a thick white outline and a thin edge outside it. CSS draws both around the picture's own shape, so **the artwork needs a transparent background** and no outline of its own. PNG, WebP and SVG all work.
- The picture has a fixed 4:5 frame (80 × 100 px, and 144 × 180 px from 1024 px), so the final artwork can replace the placeholder without moving the layout.
- Yuyu's line is in a speech bubble beside her, in the card color, with a tail pointing at her. It grows with the line.
- Small touches of Yuyu: the day's list is "Today's menu", or "Yesterday's menu" and "Monday's menu" for past days, a done habit is painted over with a flat amber brush stroke, and a pale dumpling with a dark outline rides the progress bar.

## 4. Yuyu's voice
Youmu's description:

> Yuyu is very cheerful and friendly. Her playful, good-humoured personality and courtesan-like charm can have a disarming effect. She's a good artist, excelling in wordplay, dance, and calligraphy, so she would often make a lot of remarks that may be related to some poem or food or death or something bizarre. She can sometimes overlook the obvious so people would tend to think she's an airhead or a ditz, but she is actually incredibly smart, cunning and perceptive.

How that turns into lines:
- **Short:** one or two sentences, so a line never slows down a check-in.
- **Mix the subjects:** wordplay, poems, dance, calligraphy, food, death, and the odd bizarre thought.
- **Airy first, sharp second:** she seems to miss the point, then shows she noticed everything.
- **Charming means teasing and elegant,** never explicit.
- **Death is whimsical:** ghosts, falling petals, the afterlife's menu. It is never a threat, never about Youmu coming to harm, and never used in the lines shown after a missed day.
- **Never scolds** (PRD G3), and never mentions a lost streak (AC4.3).
- **Original lines only:** no quotes from existing poems, songs, games or shows.

Example lines, to check the tone:

| Moment | Line |
|---|---|
| Nothing done yet | "The ink is still wet and the page is still blank. How exciting! Shall we ruin it beautifully?" |
| Some done | "Two done already? I only counted one. I was watching the dumplings. ...And you, of course." |
| All done | "All of them! Even the ghosts are clapping. It's very quiet, but it's heartfelt." |
| Welcome back | "Oh, there you are! I kept your seat warm. And ate your snack. Shall we begin?" |
| Goal achieved | "You said you would, and then you did. I wrote it down the first time, you know." |

## 5. Components
Start from shadcn/ui, then restyle with the tokens above.

| Component | Variants | States |
|---|---|---|
| Day switch | arrows for the previous and next day, then the date, then "Today" on past days | default, hover, focus, unavailable at the first day and at today |
| Habit row | open (with "Skip"), done, skipped (with "Undo"); on a past day without renaming and editing | default, hover, focus, saving, failed to save, renaming, form open |
| Name field | in the place of the name, with the same size and lines | focus, wrong name, saving, failed to save |
| Sidebar | the app's name, light or dark, and the four pages with an icon and a name; on a small screen the pages are a bar at the bottom | default, hover, focus, current page (filled, bold and with a heavier icon) |
| Habit table | name, days, streak, longest streak, last 30 days in percent; archived habits in a table of their own with "Restore" | default, renaming, opened (form and numbers under the row), nothing counted (a dash) |
| Yuyu panel | nothing done, some done, all done, nothing due, welcome back, goal achieved | default, image missing, quiet on a past day and while there is no list |
| Today's progress | bar with a short count, such as "2 of 4" | default, nothing due (not shown) |
| Goal card | with target number, without, achieved | default, saving, failed to save |
| Goal form | add, edit | default, focus, field error, saving, failed to save |
| Theme switch | one icon button that turns dark mode on and off; starts in the device's mode | default, hover, focus |
| Server status | server unreachable, database not responding, or what is missing, such as "Couldn't load the month"; under the title while the page is empty, otherwise in a box that floats at the bottom | shown only when something can't be loaded, checking again |
| Habit form | add, edit (under the row, with "Archive") | default, focus, field error, saving, failed to save, first due on another day |
| Name of a new habit | without a visible label, or with "Habit name" above it while there are no habits | the same as the habit form |
| Weekday buttons | Sunday first, all on for a new habit | on (filled, solid border), off (empty, dashed border), hover, focus |
| Month graph (3.11) | the month's name as heading, one row per week from Sunday, with Su to Sa above, as wide as the card. Rounded filled blocks, stronger the more was done, with a small scale from "Less" to "More". Days to come are very faint. Below 1280 px it comes after the habits. For screen readers it is a table, with a text such as "24 December, 3 of 5 done" in each cell | not clickable, no hover. No outlines, ticks or dashes, nothing that looks like a checkbox |
| Number card | water (one tap adds a glass, another takes one back), steps (the day's total), focus (hours and minutes); each with the day's target, if it has one, such as "5 of 8 glasses" | default, loading (empty), typing (with "Save"), wrong number, saving, failed to save, target reached (a tick beside the name), target form open; on a past day without changing the target |
| Habit numbers | longest streak and the last 30 days, under the form of a habit | no numbers yet (not shown) |
| Dashboard | - | loading, empty, can't reach server |

## 6. Accessibility
- Contrast at least WCAG AA, every control reachable by keyboard, visible focus, labels on inputs.
- Done, skipped and missed never rely on color alone. In the habit list, the icon in the box (tick, dash or empty) shows the state, and screen readers get it in words. A missed day is an empty box, as if it were still open: it is never red, crossed out or called a failure. A failed save is always in words.
- A habit's streak is quiet text after its name, such as "6 days". Screen readers hear "6 days in a row". When a streak ends, the text is simply gone: no message and no color.
- A target that is reached has a tick beside the card's name, and screen readers announce "Target reached". One that isn't reached looks like any other number.
- When a button disappears, the keyboard focus moves to a sensible place near it, such as the habit's box or name. When a habit leaves its list, it moves to the page title.
- Going to another page moves the focus to the new page.
- Yuyu's lines are announced politely to screen readers and don't move focus.
- The first link on the page skips the links to the other pages.
- What can't be used now is faded, but its focus ring isn't.
- In a system's high-contrast mode, the progress bar has an outline and buttons have a border.
- Animations respect the reduced motion setting.

## 7. Responsive behaviour
- Nothing moves while a page loads or a change is being saved. A tick that failed uses the space under the name. A number, a target or a new name that failed gets a line of its own, right where it was typed.
- The message about the server floats above the page, so it is in view wherever the page is scrolled. When it would cover what was just used, the page scrolls that into view.
- "Loading…" and "Saving…" only appear after 0.3 seconds.
- Going to another day never moves the arrows, so they can be clicked again and again. Yuyu's bubble and the progress bar keep their space when they have nothing to show.
- Below 1024 px, the pages are a bar at the bottom. It has its own space at the end of the page, stays clear of the phone's bottom edge, and never covers what has the focus.
- On a phone, the habit table shows the days under the name and leaves out the longest streak, which is under the form.
- From 360 px: one column, with Yuyu and her speech bubble above today's habits, then the daily numbers, and the month graph last. The habits stay on the first screen, and what there is to fill in comes before what is only for looking at.
- From 768 px: the daily numbers and the month graph are side by side, until they move beside the habits.
- From 1024 px: the sidebar on the left. From 1280 px, the Overview has two columns, with habits in the main one, and Yuyu, progress, the month graph and the daily numbers beside them.

## 8. Open questions
- D3. What will Yuyu's final art be: still images per mood, or animation? This sets the placeholder's size and shape.

**Answered on 2026-12-23**
- D1. Four main colors, in section 3.
- D2. Both light and dark mode.
- D4. The example lines in section 4 sound enough like Yuyu to set the tone.
