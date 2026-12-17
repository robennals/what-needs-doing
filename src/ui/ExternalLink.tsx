type ExternalLinkProps = { href: string; className: string; children: React.ReactNode };

/** A link to another site. It opens in a new tab, so it says so to screen readers too. */
export function ExternalLink({ href, className, children }: ExternalLinkProps) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
