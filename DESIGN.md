# DESIGN — YuyuLoop

Status: **draft** · Last updated: 2026-12-23

## 1. Principles
- **No gradients and no glass.** Use solid colors. That rules out blurred translucent panels, glows and gradient text too.
- **Today first.** The dashboard opens on what to do now.
- **Yuyu supports the task.** Yuyu is always easy to see and never in the way of a check-in.
- **Encourage, never scold.** Missed days look neutral, not like errors.
- **Works at phone width.**

These rules win if the Taste Skill suggests something else.

## 2. Screens and flows
| Screen | Purpose | Main actions | PRD feature |
|---|---|---|---|
| Dashboard | See and finish today's habits | Mark done, skip, undo, add a habit | F2, F4, F5 |
| Habit form | Add or edit a habit | Save, cancel | F1 |
| Habit details | See the history of one habit | Fill in a past day, edit, archive | F2, F3 |
| Archived habits | Bring back a habit | Restore | F1 |

## 3. Visual language
- Color tokens (light and dark): TODO, chosen by Youmu in task 2.4 from two or three solid-color directions.
- Type scale and fonts: TODO, free fonts only.
- Spacing scale: Tailwind's default.
- Shadows: none or very subtle. Separate areas with space, borders and solid color.
- Yuyu: a plain placeholder at a fixed size, so the final artwork can replace it without moving the layout.

## 4. Components
Start from shadcn/ui, then restyle with the tokens above.

| Component | Variants | States |
|---|---|---|
| Habit row | open, done, skipped | default, hover, focus, saving, failed to save |
| Yuyu panel | nothing done, some done, all done, nothing due, welcome back | default, image missing |
| Today's progress | count and bar | default, nothing due |
| Habit form | add, edit | default, focus, field error, saving, failed to save |
| Month calendar | done, skipped, missed, not due, future | default, hover, focus, loading |
| Dashboard | - | loading, empty, can't reach server |

## 5. Accessibility
- Contrast at least WCAG AA, every control reachable by keyboard, visible focus, labels on inputs.
- Done, skipped and missed differ by icon or text as well as color.
- Yuyu's lines are announced politely to screen readers and don't move focus.
- Animations respect the reduced motion setting.

## 6. Responsive behaviour
- From 360 px: one column, with Yuyu in a compact strip above today's habits.
- From 1024 px: two columns, with habits in the main one and Yuyu and progress beside them.

## 7. Open questions
- D1. Which colors, and which apps or sites have a look Youmu likes?
- D2. Light mode, dark mode, or both in the first version?
- D3. What will Yuyu's final art be: still images per mood, or animation? This sets the placeholder's size and shape.
