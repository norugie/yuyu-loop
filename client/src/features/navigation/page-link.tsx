import type { ComponentProps, MouseEvent } from "react";
import { goToPage, type Page, pages } from "./address";

interface Props extends Omit<ComponentProps<"a">, "href" | "onClick"> {
  to: Page;
}

/** A real link, so it can also be opened in a new tab */
export function PageLink({ to, ...props }: Props) {
  function open(event: MouseEvent) {
    const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
    if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return;
    event.preventDefault();
    goToPage(to);
  }
  return <a {...props} href={pages[to].path} onClick={open} />;
}
