import type { KeyboardEvent } from "react";

/**
 * Whether a key belongs to typing a word in Japanese, for example. Then Enter
 * and Esc aren't for us. Safari only shows it by the key code.
 */
export const isComposing = ({ nativeEvent }: KeyboardEvent): boolean =>
  nativeEvent.isComposing || nativeEvent.keyCode === 229;
