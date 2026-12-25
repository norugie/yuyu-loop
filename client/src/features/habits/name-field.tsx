import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { habitName } from "../../../../shared/habits";
import { isComposing } from "./is-composing";

interface Props {
  /** The saved name */
  name: string;
  /** What is typed so far */
  draft: string;
  /** Takes space after the name, so the row stays as high as it was */
  afterName?: ReactNode;
  className: string;
  saving: boolean;
  onDraft: (draft: string) => void;
  onSave: (name: string) => void;
  onClose: () => void;
}

/** Takes the place of a habit's name. Enter or leaving it saves, Esc doesn't. */
export function NameField(props: Props) {
  const { name, draft, className, saving, onDraft, onSave, onClose } = props;
  const [problem, setProblem] = useState<string>();
  const field = useRef<HTMLTextAreaElement>(null);
  const pointerIsDown = useRef(false);

  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    // This also runs when today's list is shown again after a past day.
    if (hadFocus.current) return;
    hadFocus.current = true;
    const element = field.current;
    element?.focus();
    element?.setSelectionRange(element.value.length, element.value.length);
  }, []);

  useEffect(() => {
    const down = () => {
      pointerIsDown.current = true;
    };
    const up = () => {
      pointerIsDown.current = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  function save(ifInvalid: (message: string) => void) {
    const { data, error } = habitName.safeParse(draft);
    if (error) ifInvalid(error.issues[0]?.message ?? "");
    else if (data === name) onClose();
    else onSave(data);
  }

  function leave({ currentTarget: element }: FocusEvent) {
    const finish = () => {
      // The field is gone, has the focus again, or only the window lost it. It
      // isn't gone when the click opened another page: then it is only hidden.
      if (!element.isConnected || element === document.activeElement) return;
      save(onClose);
    };
    // A click elsewhere first has to land. Closing the field while the button
    // is still down could move what is being clicked.
    if (pointerIsDown.current) {
      window.addEventListener("pointerup", () => setTimeout(finish), {
        once: true,
      });
    } else finish();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (isComposing(event) || saving) return;
    if (event.key === "Escape") onClose();
    if (event.key === "Enter") {
      event.preventDefault();
      save(setProblem);
    }
  }

  return (
    <>
      <div className={`relative ${className}`}>
        {/* Gives the field the height of its text, however many lines that is. */}
        <span
          aria-hidden="true"
          className="invisible block whitespace-pre-wrap"
        >
          <span className="mr-1.5">{draft || " "}</span> {props.afterName}
        </span>
        <textarea
          ref={field}
          rows={1}
          aria-label="New name"
          aria-invalid={problem !== undefined}
          value={draft}
          readOnly={saving}
          onChange={(event) => {
            setProblem(undefined);
            onDraft(event.target.value.replace(/[\r\n]+/g, " "));
          }}
          onKeyDown={onKeyDown}
          onBlur={leave}
          className="absolute inset-0 resize-none overflow-hidden rounded-sm wrap-anywhere outline-2 outline-input outline-offset-4 read-only:text-muted-foreground focus-visible:outline-ring aria-invalid:outline-destructive"
          style={{ paddingInline: "inherit" }}
        />
      </div>
      {problem && (
        <p role="alert" className="mt-2 text-base font-medium text-destructive">
          {problem}
        </p>
      )}
    </>
  );
}
