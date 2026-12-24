import { cn } from "cn";
import type * as React from "react";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: whoever uses it passes htmlFor
    <label
      data-slot="label"
      className={cn("font-medium", className)}
      {...props}
    />
  );
}

export { Label };
