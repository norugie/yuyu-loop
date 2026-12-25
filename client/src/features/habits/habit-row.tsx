import { Pencil, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  type HabitDetails,
  habitName,
  type SavedHabit,
} from "../../../../shared/habits";
import type { HabitChange } from "./habit";
import { HabitForm } from "./habit-form";
import { isComposing } from "./is-composing";
import { NameField } from "./name-field";
import { useRowFocus } from "./use-row-focus";

export interface RowActions {
  /** Says whether the change was saved. */
  onChange: (id: number, change: HabitChange) => Promise<boolean>;
  /** Goes under the form of a habit */
  history: (habit: SavedHabit) => ReactNode;
  /** The row went away while it had the focus. */
  onLeave: () => void;
}

interface Props extends RowActions {
  habit: SavedHabit;
  archived?: boolean;
  /** Without renaming and editing */
  readOnly?: boolean;
  nameStyle?: string;
  /** Lines the name field up with a name that has space around it */
  fieldStyle?: string;
  /** Before the name */
  lead?: ReactNode;
  /** Part of the text of the name. Hidden while renaming, but keeps its space. */
  afterName?: ReactNode;
  /** After that */
  note?: ReactNode;
  /** At the end of the row */
  action?: ReactNode;
}

/** A habit that can be renamed, changed, archived and restored where it stands */
export function HabitRow(props: Props) {
  const { habit, archived = false, readOnly, onChange, onLeave } = props;
  const { id, name, weekdays } = habit;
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
  return (
    <li
      className="border-t py-3"
      {...focus.handlers}
      onKeyDown={(event) => {
        if (!formOpen || event.key !== "Escape") return;
        if (isComposing(event) || busy.current) return;
        toggle.current?.focus();
        edit(undefined);
      }}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        {props.lead}
        <div className="min-w-0 flex-1">
          <div
            data-renaming={open?.is === "name" || undefined}
            className="group relative min-h-11 w-fit max-w-full pt-2 leading-snug wrap-anywhere data-renaming:w-auto"
          >
            {open?.is === "name" ? (
              <NameField
                name={name}
                draft={open.draft}
                afterName={props.afterName}
                className={`text-xl font-medium ${props.fieldStyle ?? ""}`}
                saving={saving}
                onDraft={(draft) => edit({ is: "name", draft })}
                onSave={(to) => attempt({ name: to })}
                onClose={() => edit(undefined)}
              />
            ) : (
              <>
                <span
                  className={`mr-1.5 text-xl font-medium decoration-input decoration-dashed underline-offset-4 group-has-[[data-rename]:hover]:underline ${props.nameStyle ?? ""}`}
                >
                  {name}
                </span>{" "}
                {props.afterName}
              </>
            )}{" "}
            {props.note}
            {!open && !readOnly && (
              // Lies over the name, so the name can wrap like any other text.
              <button
                ref={focus.name}
                type="button"
                data-rename
                aria-label={`Rename: ${name}`}
                onClick={() => edit({ is: "name", draft: name })}
                className="absolute inset-0 cursor-text rounded-lg"
              />
            )}
          </div>
          {failed && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p role="alert" className="text-base font-bold text-destructive">
                Couldn't save
              </p>
              <Button
                variant="secondary"
                aria-label={`Try again to change ${name}`}
                aria-disabled={saving}
                className="px-3"
                onClick={() => attempt(failed)}
              >
                Try again
              </Button>
            </div>
          )}
        </div>
        {props.action}
        {readOnly ? null : archived ? (
          <Button
            variant="secondary"
            aria-label={`Restore: ${name}`}
            aria-disabled={saving}
            onClick={restore}
          >
            Restore
          </Button>
        ) : (
          <Button
            ref={toggle}
            variant="icon"
            aria-label={`Edit: ${name}`}
            aria-expanded={formOpen}
            aria-disabled={saving}
            onClick={() =>
              edit(
                formOpen
                  ? undefined
                  : { is: "form", draft: open?.draft ?? name },
              )
            }
          >
            {formOpen ? (
              <X aria-hidden="true" />
            ) : (
              <Pencil aria-hidden="true" />
            )}
          </Button>
        )}
      </div>
      {formOpen && (
        <HabitForm
          name={open.draft}
          weekdays={weekdays}
          submitLabel="Save"
          locked={saving}
          className="pt-2 pb-3"
          onSave={saveForm}
        >
          <Button
            variant="secondary"
            aria-disabled={saving}
            onClick={() => attempt({ archived: true })}
          >
            Archive
          </Button>
        </HabitForm>
      )}
      {formOpen && props.history(habit)}
    </li>
  );
}
