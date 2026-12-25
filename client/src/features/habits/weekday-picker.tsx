const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface Props {
  invalid: boolean;
  /** The id of the element with the error message */
  describedBy: string;
  disabled: boolean;
  onChange: () => void;
}

/**
 * Seven checkboxes named "weekdays", from 0 (Sunday) to 6 (Saturday). The form
 * around them reads them, and resetting it turns them all on again.
 */
export function WeekdayPicker({
  invalid,
  describedBy,
  disabled,
  onChange,
}: Props) {
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="sr-only">Days</legend>
      {/* The gap leaves each day at least 44 px wide on a 360 px screen. */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
        {weekdays.map((day, value) => (
          <label
            key={day}
            className="relative grid h-11 min-w-11 cursor-pointer place-items-center rounded-lg border-2 border-input border-dashed text-muted-foreground select-none hover:border-ring has-checked:border-solid has-checked:bg-secondary has-checked:font-bold has-checked:text-secondary-foreground has-focus-visible:z-10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input
              type="checkbox"
              name="weekdays"
              value={value}
              defaultChecked
              disabled={disabled}
              aria-label={day}
              aria-invalid={invalid}
              onChange={onChange}
              className="sr-only"
            />
            <span aria-hidden="true">{day.slice(0, 2)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
