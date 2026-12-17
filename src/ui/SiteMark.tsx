/** The site's logo: a goal at the top branching into the problems beneath it. Same drawing as app/icon.svg. */
export function SiteMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-stone-900" />
      <path d="M16 10.5 9.5 21.5M16 10.5l6.5 11M16 10.5v11" className="stroke-stone-400" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="16" cy="10" r="3.25" className="fill-amber-300" />
      <circle cx="9.5" cy="22" r="2.5" className="fill-white" />
      <circle cx="16" cy="22" r="2.5" className="fill-white" />
      <circle cx="22.5" cy="22" r="2.5" className="fill-white" />
    </svg>
  );
}
