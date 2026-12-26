import { useState } from "react";
import { chooseLine, type Subject } from "./choose-line";
import { yuyuLines } from "./lines";

/**
 * Yuyu as a sticker, with her line in a speech bubble. The picture keeps a 4:5
 * frame, so Youmu's artwork can replace the placeholder without moving the
 * layout. It needs a transparent background: the outline follows its shape.
 * Nothing in here takes focus. Without a subject, she is
 * quiet, and an empty space of the same size keeps the page from moving. The
 * lowest height is the one that her longest line needs on a phone.
 */
export function YuyuPanel({ about }: { about?: Subject | undefined }) {
  const [imageMissing, setImageMissing] = useState(false);
  const line = about && chooseLine(yuyuLines, about);
  const [lastLine, setLastLine] = useState(line);
  if (line && line !== lastLine) setLastLine(line);
  const frame = "h-25 w-20 shrink-0 lg:h-45 lg:w-36";

  return (
    <section
      aria-label="Yuyu"
      className="flex min-h-30 items-center gap-6 py-2 pl-1.5 max-[23.4rem]:min-h-36 lg:gap-8 lg:pl-2"
    >
      {imageMissing ? (
        <div
          className={`${frame} grid place-items-center rounded-lg border-2 border-input border-dashed font-bold`}
        >
          Yuyu
        </div>
      ) : (
        // Tilted inside the outline, so the outline itself is drawn smoothly.
        <div className="sticker shrink-0">
          <img
            src="/characters/yuyu-placeholder.svg"
            alt="Yuyu, smiling with her eyes closed and a brush through her hair. A stand-in drawing."
            width={160}
            height={200}
            className={`${frame} -rotate-3`}
            onError={() => setImageMissing(true)}
          />
        </div>
      )}
      {/* The tail is a turned square that covers the bubble's own border, so the outline has no seam. */}
      {lastLine && (
        <div
          className={`${line ? "" : "invisible"} relative min-w-0 rounded-2xl border-2 border-input bg-card px-4 py-3 text-card-foreground before:absolute before:top-1/2 before:-left-[9px] before:size-4 before:-translate-y-1/2 before:rotate-45 before:border-b-2 before:border-l-2 before:border-input before:bg-card`}
        >
          <p
            aria-live="polite"
            className="relative text-pretty font-medium italic leading-snug wrap-anywhere lg:text-xl lg:leading-snug"
          >
            {lastLine}
          </p>
        </div>
      )}
    </section>
  );
}
