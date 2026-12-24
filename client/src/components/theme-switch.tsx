import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { chooseTheme, currentTheme, themeChoices } from "@/lib/theme";

const options = {
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
  device: { label: "Device", Icon: Monitor },
};

export function ThemeSwitch() {
  const [choice, setChoice] = useState(currentTheme);

  return (
    <fieldset className="flex rounded-lg border border-input bg-card p-1">
      <legend className="sr-only">Color mode</legend>
      {themeChoices.map((value) => {
        const { label, Icon } = options[value];
        return (
          <label
            key={value}
            className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-base text-card-foreground hover:underline has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={choice === value}
              onChange={() => {
                chooseTheme(value);
                setChoice(value);
              }}
            />
            <Icon aria-hidden="true" className="size-5 sm:size-4" />
            <span className="max-sm:sr-only">{label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
