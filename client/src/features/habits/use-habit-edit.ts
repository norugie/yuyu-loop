import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import {
  type HabitDetails,
  habitName,
  type SavedHabit,
} from "../../../../shared/habits";
import type { HabitChange } from "./habit";
import { isComposing } from "./is-composing";
import { useRowFocus } from "./use-row-focus";

export interface RowActions {
  /** Says whether the change was saved. */
  onChange: (id: number, change: HabitChange) => Promise<boolean>;
  /** Goes under the form of a habit */
  history: (habit: SavedHabit) => ReactNode;
  /** The row went away while it had the focus. */
  onLeave: () => void;
}

/** What is open in a habit's row, and the changes that are made there */
export function useHabitEdit(
  { id, name }: SavedHabit,
  { onChange, onLeave }: RowActions,
) {
  /** What is open, and the name typed into it so far */
  const [open, setOpen] = useState<{ is: "name" | "form"; draft: string }>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<HabitChange>();
  const toggle = useRef<HTMLButtonElement>(null);
  const focus = useRowFocus(onLeave);
  const busy = useRef(false);

  async function send(change: HabitChange): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    const saved = await onChange(id, change);
    busy.current = false;
    setSaving(false);
    if (saved) setOpen(undefined);
    return saved;
  }

  /** For changes without a form that says that they failed */
  async function attempt(change: HabitChange) {
    if (busy.current) return;
    setFailed((await send(change)) ? undefined : change);
  }

  function saveForm(details: HabitDetails): Promise<boolean> {
    setFailed(undefined);
    return send(details);
  }

  /** The row moves to another list, so a name still being typed goes along. */
  function restore() {
    const typed = open && habitName.safeParse(open.draft).data;
    attempt({ archived: false, ...(typed && { name: typed }) });
  }

  function edit(next: typeof open) {
    if (busy.current) return;
    setFailed(undefined);
    setOpen(next);
  }

  const formOpen = open?.is === "form";
  return {
    draft: open?.draft ?? name,
    renaming: open?.is === "name",
    formOpen,
    saving,
    failed,
    toggle,
    nameButton: focus.name,
    /** For the element around everything that belongs to the habit */
    rowHandlers: {
      ...focus.handlers,
      onKeyDown: (event: KeyboardEvent) => {
        if (!formOpen || event.key !== "Escape") return;
        if (isComposing(event) || busy.current) return;
        toggle.current?.focus();
        edit(undefined);
      },
    },
    attempt,
    saveForm,
    restore,
    rename: (draft: string) => edit({ is: "name", draft }),
    close: () => edit(undefined),
    toggleForm: () =>
      edit(formOpen ? undefined : { is: "form", draft: open?.draft ?? name }),
  };
}
export type HabitEdit = ReturnType<typeof useHabitEdit>;
