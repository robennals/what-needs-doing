import type { Magnitude } from "@/src/db/schema";

/** `onFill` is for tags on a solid coloured card, where the outline takes the card's text colour instead of grey. */
type MagnitudeTagProps = { magnitude: Magnitude; onFill?: boolean; className?: string };

/** "~600,000 deaths a year": how big a problem is, as a small tag. Cards are links, so the tag itself never links. */
export function MagnitudeTag({ magnitude, onFill = false, className = "" }: MagnitudeTagProps) {
  return (
    <span
      data-testid="magnitude"
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${onFill ? "ring-current/50" : "text-stone-600 ring-stone-300"} ${className}`}
    >
      {magnitude.text}
    </span>
  );
}

/** The tag plus a link to where the figure comes from, for a problem's own page. */
export function MagnitudeWithSource({ magnitude }: { magnitude: Magnitude }) {
  return (
    <p data-testid="magnitude-line" className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <MagnitudeTag magnitude={magnitude} className="text-sm" />
      {magnitude.source && (
        <a href={magnitude.source.url} target="_blank" rel="noreferrer" className="text-stone-500 underline underline-offset-2">
          Source: {magnitude.source.title}
        </a>
      )}
    </p>
  );
}
