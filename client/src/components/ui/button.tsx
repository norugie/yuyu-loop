import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// A high-contrast theme takes the fill away and gives the clear border a color.
const filled = "border border-transparent";

const buttonVariants = cva(
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 font-medium select-none aria-disabled:cursor-default [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: `${filled} bg-primary text-primary-foreground hover:bg-primary-hover`,
        secondary: `${filled} bg-secondary text-secondary-foreground hover:bg-secondary-hover`,
        icon: "w-11 px-0 text-muted-foreground hover:bg-secondary hover:text-secondary-foreground",
        ghost:
          "text-foreground underline decoration-input underline-offset-4 hover:bg-secondary hover:text-secondary-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Button({
  className,
  variant,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    />
  );
}

export { Button };
