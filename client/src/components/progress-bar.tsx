interface Props {
  /** What is being counted, for screen readers */
  label: string;
  value: number;
  max: number;
  /** Lets a dumpling ride along at the end of the bar */
  dumpling?: boolean;
}

export function ProgressBar({ label, value, max, dumpling }: Props) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const text = `${value} of ${max}`;
  return (
    <div className="flex items-end gap-4">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        className={`flex-1 pb-1.5 ${dumpling ? "px-5 pt-6" : ""}`}
      >
        <div className="relative h-3 rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${percent}%` }}
          />
          {dumpling && (
            <Dumpling
              className="absolute bottom-1.5 w-11 -translate-x-1/2 motion-safe:transition-[left] motion-safe:duration-300"
              style={{ left: `${percent}%` }}
            />
          )}
        </div>
      </div>
      <span aria-hidden="true" className="leading-6 font-bold">
        {text}
      </span>
    </div>
  );
}

// Pale with a dark outline in both modes, so one of the two always stands out.
function Dumpling(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 44 28"
      aria-hidden="true"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <g className="stroke-dumpling-outline">
        <path
          className="fill-dumpling"
          d="M2 21C3 12 8 8 12 7c1-3 4-3 5-1 2-3 5-3 6 0 2-3 5-2 6 0 2-2 4-1 4 2 5 2 8 6 9 13 0 4-6 6-20 6S2 25 2 21Z"
        />
        <path d="M12 7c1 2 1 4 0 6M17 6c1 3 1 5 1 7M23 6c0 3 0 5-1 7M29 6c0 3-1 5-2 7M33 8c0 2-1 4-2 5" />
      </g>
    </svg>
  );
}
