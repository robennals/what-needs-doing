import type { OrganizationKind } from "@/src/db/schema";
import type { OrganizationWork } from "@/src/graph/queries";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "./morph";
import { organizationKey } from "./morphKeys";

/** "Abdul Latif Jameel Poverty Action Lab" → "AL": a stand-in logo. */
function initials(name: string): string {
  const words = name.split(/[\s-]+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !["of", "for", "the", "and", "to"].includes(w.toLowerCase()));
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

const kindLabels: Record<OrganizationKind, string> = {
  nonprofit: "Non-profit",
  for_profit: "For-profit",
  funder: "Funder",
  government: "Government",
};

/** "Non-profit", "For-profit", "Funder" or "Government". */
export const kindLabel = (kind: OrganizationKind) => kindLabels[kind];

type OrganizationBadgeProps = { name: string; className: string };

/** A square badge with the organization's initials: a stand-in logo, distinct from anything a problem shows. */
export function OrganizationBadge({ name, className }: OrganizationBadgeProps) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-lg bg-stone-800 font-semibold text-white ${className}`}>
      {initials(name)}
    </span>
  );
}

/**
 * `sourceId` must be unique on the page. An organization can appear more than
 * once (under two sub-problems), so only one card should be `isDefault`.
 */
type OrganizationCardProps = { org: OrganizationWork; sourceId: string; isDefault: boolean };

/**
 * An organization working on a problem. Deliberately unlike a problem card:
 * a grey tile with an initials badge, since it's a group of people rather
 * than something to solve. Opens the organization's page on this site.
 */
export function OrganizationCard({ org, sourceId, isDefault }: OrganizationCardProps) {
  const key = organizationKey(org.slug);
  const official = org.status === "official";
  return (
    <MorphSource id={sourceId} morphKey={key} isDefault={isDefault}>
      <li>
        <MorphLink
          href={`/o/${org.slug}`}
          data-testid="organization"
          className="group relative flex h-full gap-3 p-3 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
        >
          <MorphBox
            morphKey={key}
            className={`rounded-xl transition group-hover:shadow-sm ${official ? "bg-stone-100 group-hover:bg-stone-200/70" : "border-2 border-dashed border-stone-300"}`}
          />
          <OrganizationBadge name={org.name} className="vt-arrive relative size-10 text-sm" />
          <span className="relative min-w-0">
            <span className={`flex flex-wrap items-center gap-x-2 font-medium ${official ? "text-stone-900" : "text-stone-600"}`}>
              <MorphTitle morphKey={key}>{org.name}</MorphTitle>
              <span data-testid="organization-kind" className="vt-arrive ml-2 inline-block rounded-full bg-white px-2 py-0.5 align-[0.1em] text-xs font-normal text-stone-600 ring-1 ring-stone-200">
                {kindLabel(org.kind)}
              </span>
              {!official && <span className="vt-arrive rounded-full bg-stone-200 px-2 py-0.5 text-xs font-normal text-stone-700">suggested</span>}
            </span>
            <span className="vt-arrive block text-sm text-stone-600">{org.note}</span>
          </span>
        </MorphLink>
      </li>
    </MorphSource>
  );
}
