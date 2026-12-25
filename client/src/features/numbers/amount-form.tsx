import {
  type FocusEvent,
  type FormEvent,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { useAfterClick } from "@/use-after-click";
import { amountChange, type Measure } from "../../../../shared/numbers";
import { fromFields, names, toFields } from "./amounts";
import { NumberFields } from "./number-fields";

interface Props {
  kind: Measure;
  /** Nothing while it isn't known */
  amount: number | undefined;
  /** After the fields, such as "of 10,000 steps" */
  unit: string;
  onAmount: (to: number) => void;
  /** Takes the focus when the button goes away */
  focusAfter: RefObject<HTMLElement | null>;
}

/** A day's total to type in. Enter, the button or leaving it saves, Esc doesn't. */
export function AmountForm({ kind, amount, unit, ...props }: Props) {
  const [typed, setTyped] = useState<string[]>();
  const [problem, setProblem] = useState<string>();
  const problemId = useId();
  const afterClick = useAfterClick();
  const known = amount !== undefined;

  const type = (values?: string[]) => {
    setTyped(values);
    setProblem(undefined);
  };

  function save() {
    if (!typed) return;
    const { data, error } = amountChange(kind).safeParse({
      amount: fromFields(kind, typed),
    });
    if (error) {
      setProblem(error.issues[0]?.message);
      return;
    }
    type(undefined);
    props.onAmount(data.amount);
  }

  // The card goes away when another day is shown, for example at midnight.
  const saveNow = useRef(save);
  useLayoutEffect(() => {
    saveNow.current = save;
  });
  useLayoutEffect(() => () => saveNow.current(), []);

  function leave({ currentTarget: form, relatedTarget }: FocusEvent) {
    if (relatedTarget instanceof Node && form.contains(relatedTarget)) return;
    afterClick(() => {
      // It has the focus again, or only the window lost it.
      if (!form.contains(document.activeElement)) saveNow.current();
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save();
      }}
      onBlur={leave}
      onKeyDown={(event) => event.key === "Escape" && type(undefined)}
    >
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <NumberFields
          kind={kind}
          about="this day"
          values={typed ?? (known ? toFields(kind, amount) : [])}
          invalid={problem !== undefined}
          describedBy={problemId}
          readOnly={!known}
          onType={type}
        />
        <span>{unit}</span>
        {typed && (
          <TemporaryButton
            type="submit"
            focusAfter={props.focusAfter}
            aria-label={`Save: ${names[kind]}`}
            className="ml-auto px-3"
          >
            Save
          </TemporaryButton>
        )}
      </div>
      <p
        id={problemId}
        role="alert"
        className="text-base font-medium text-destructive"
      >
        {problem}
      </p>
    </form>
  );
}
