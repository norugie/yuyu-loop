import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { NameField } from "./name-field";
import type { HabitEdit } from "./use-habit-edit";

export interface NameLook {
  nameStyle?: string;
  /** Lines the name field up with a name that has space around it */
  fieldStyle?: string;
  /** Part of the text of the name. Hidden while renaming, but keeps its space. */
  afterName?: ReactNode;
  /** After that */
  note?: ReactNode;
}

interface Props extends NameLook {
  name: string;
  edit: HabitEdit;
  /** Without renaming */
  readOnly?: boolean | undefined;
}

/** A habit's name, which can be changed where it stands */
export function HabitName({ name, edit, readOnly, ...props }: Props) {
  const { renaming, saving, failed } = edit;
  return (
    <>
      <div
        data-renaming={renaming || undefined}
        className="group relative min-h-11 w-fit max-w-full pt-2 leading-snug wrap-anywhere data-renaming:w-auto"
      >
        {renaming ? (
          <NameField
            name={name}
            draft={edit.draft ?? name}
            afterName={props.afterName}
            className={`text-xl font-medium ${props.fieldStyle ?? ""}`}
            saving={saving}
            onDraft={edit.rename}
            onSave={(to) => edit.attempt({ name: to })}
            onClose={edit.close}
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
        {!renaming && !edit.formOpen && !readOnly && (
          // Lies over the name, so the name can wrap like any other text.
          <button
            ref={edit.nameButton}
            type="button"
            data-rename
            aria-label={`Rename: ${name}`}
            onClick={() => edit.rename()}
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
            onClick={() => edit.attempt(failed)}
          >
            Try again
          </Button>
        </div>
      )}
    </>
  );
}
