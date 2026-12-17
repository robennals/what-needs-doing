import type { ExternalAnalysis } from "@/src/graph/queries";

type AnalysisLinkProps = { analysis: ExternalAnalysis };

/**
 * One line linking to someone else's analysis of a problem: its title, which
 * opens their site in a new tab, then who published it. What it covers shows
 * on hover, so the line stays short.
 */
export function AnalysisLink({ analysis }: AnalysisLinkProps) {
  const isSuggested = analysis.status !== "official";
  return (
    <li className="truncate">
      <a
        href={analysis.url}
        target="_blank"
        rel="noreferrer"
        title={analysis.note}
        data-testid="analysis"
        className={`font-medium underline decoration-stone-300 underline-offset-2 hover:decoration-stone-600 ${isSuggested ? "text-stone-500" : "text-stone-900"}`}
      >
        {analysis.title}
        <span aria-hidden className="ml-1 text-stone-400">↗</span>
      </a>
      <span className="text-stone-500"> · {analysis.publisher}</span>
      {isSuggested && <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-600">suggested</span>}
    </li>
  );
}
