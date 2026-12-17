import type { Magnitude, Source } from "@/src/db/schema";
import type { Effort } from "@/src/graph/queries";
import type { Theme } from "./colors";
import { CitedMark, effortSummary, isCited } from "./EffortText";

/*
 * A problem's size line: how big it is (its magnitude) next to how much is
 * going into it (its effort). Cards show it on one line, clipping the
 * magnitude; the problem's own page shows it in full, with sources.
 */

/** `onFill` is for tags on a solid coloured card, where the outline takes the card's text colour instead of grey. */
type MagnitudeTagProps = { magnitude: Magnitude; onFill?: boolean; className?: string };

/** "~600,000 deaths a year" as a one-line outline pill, cropped with "…" when it doesn't fit. Cards are links, so the tag itself never links. */
export function MagnitudeTag({ magnitude, onFill = false, className = "" }: MagnitudeTagProps) {
  return (
    <span
      data-testid="magnitude"
      title={magnitude.text}
      className={`inline-block max-w-full min-w-0 truncate rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${onFill ? "ring-current/50" : "text-stone-600 ring-stone-300"} ${className}`}
    >
      {magnitude.text}
    </span>
  );
}

type EffortFiguresProps = { effort: Effort; emphasis: string };

/** "Going in: $130M a year · 1,100 people", with its cited/guess mark. */
function EffortFigures({ effort, emphasis }: EffortFiguresProps) {
  return (
    <span data-testid="effort" data-cited={isCited(effort)} className="inline-flex shrink-0 items-center gap-x-2">
      <span>
        Going in: <span className={emphasis}>{effortSummary(effort)}</span>
      </span>
      <CitedMark effort={effort} />
    </span>
  );
}

type SizeLineProps = { magnitude: Magnitude | null; effort: Effort | null; className: string };

/** The size line on a card: never wraps, and clips the magnitude rather than the figures when it runs out of room. */
export function SizeLine({ magnitude, effort, className }: SizeLineProps) {
  if (!magnitude && !effort) return null;
  return (
    <p data-testid="size-line" className={`flex items-center gap-x-2 text-xs whitespace-nowrap text-stone-600 ${className}`}>
      {magnitude && <MagnitudeTag magnitude={magnitude} />}
      {effort && <EffortFigures effort={effort} emphasis="" />}
    </p>
  );
}

/** Each source as its own link, one per line. */
function SourceLinks({ sources }: { sources: Source[] }) {
  return (
    <ul className="mt-1 space-y-0.5">
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noreferrer" className="text-stone-500 underline underline-offset-2">
            {source.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

type ProblemSizeProps = { magnitude: Magnitude | null; effort: Effort | null; theme: Theme };

/** The size line on a problem's own page; "How we know" opens the full magnitude and each figure's sources. */
export function ProblemSize({ magnitude, effort, theme }: ProblemSizeProps) {
  if (!magnitude && !effort) return null;
  return (
    <details data-testid="problem-size" className="group mt-4 max-w-3xl text-sm text-stone-600">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
        {magnitude && <MagnitudeTag magnitude={magnitude} />}
        {effort && <EffortFigures effort={effort} emphasis={`font-semibold ${theme.text}`} />}
        <span className="text-stone-400 underline underline-offset-2 group-open:hidden">How we know</span>
      </summary>
      {/* The chip may be cropped, so the full magnitude is always here. */}
      {magnitude && (
        <p data-testid="magnitude-source" className="mt-2">
          <span className="font-medium text-stone-700">Size:</span> {magnitude.text}.{" "}
          {magnitude.source ? (
            <a href={magnitude.source.url} target="_blank" rel="noreferrer" className="text-stone-500 underline underline-offset-2">
              {magnitude.source.title}
            </a>
          ) : (
            <span className="text-stone-500">No source yet.</span>
          )}
        </p>
      )}
      {effort && (
        <div data-testid="effort-explanation" className="mt-2">
          <p>
            <span className="font-medium text-stone-700">Going in:</span> {effort.justification}{" "}
            <span className="text-stone-400">Figures for {effort.year}.</span>
          </p>
          {isCited(effort) ? (
            <SourceLinks sources={effort.sources} />
          ) : (
            <p className="mt-1 text-stone-500">No source yet: this is our rough guess.</p>
          )}
        </div>
      )}
    </details>
  );
}
