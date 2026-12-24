import { useState } from "react";

/**
 * The picture keeps a 4:5 frame, so Youmu's artwork can replace the placeholder
 * without moving the layout. Nothing in here takes focus.
 */
export function YuyuPanel({ line }: { line: string }) {
  const [imageMissing, setImageMissing] = useState(false);
  const frame = "h-25 w-20 shrink-0 lg:h-50 lg:w-40";

  return (
    <section
      aria-label="Yuyu"
      className="flex items-center gap-3 rounded-xl bg-highlight p-3 text-highlight-foreground lg:flex-col lg:items-start lg:gap-4 lg:p-6"
    >
      {imageMissing ? (
        <div
          className={`${frame} grid place-items-center rounded-lg border-2 border-current border-dashed font-bold`}
        >
          Yuyu
        </div>
      ) : (
        <img
          src="/characters/yuyu-placeholder.svg"
          alt="Yuyu, smiling with her eyes closed and a brush through her hair. A stand-in drawing."
          width={160}
          height={200}
          className={frame}
          onError={() => setImageMissing(true)}
        />
      )}
      <p
        aria-live="polite"
        className="text-pretty font-medium italic leading-snug lg:text-2xl lg:leading-snug"
      >
        {line}
      </p>
    </section>
  );
}
