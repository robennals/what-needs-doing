const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Plain-text comment: line breaks kept, web addresses made into links. */
export function CommentBody({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(URL_PATTERN);
  return (
    <div className={`break-words whitespace-pre-wrap ${className}`}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noreferrer nofollow ugc" className="text-stone-900 underline decoration-stone-300 underline-offset-2 hover:decoration-stone-600">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </div>
  );
}
