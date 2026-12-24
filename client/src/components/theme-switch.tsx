import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { chooseTheme, currentTheme, deviceIsDark } from "@/lib/theme";

export function ThemeSwitch() {
  const [theme, setTheme] = useState(currentTheme);

  // Until there's a choice, the page follows the device, so the icon must too.
  useEffect(() => {
    const device = matchMedia(deviceIsDark);
    const update = () => setTheme(currentTheme());
    device.addEventListener("change", update);
    return () => device.removeEventListener("change", update);
  }, []);

  const dark = theme === "dark";
  const toggle = () => {
    chooseTheme(dark ? "light" : "dark");
    setTheme(currentTheme());
  };

  return (
    <Button
      variant="ghost"
      aria-label="Dark mode"
      aria-pressed={dark}
      className="w-11 px-0"
      onClick={toggle}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
