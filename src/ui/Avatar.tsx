const COLORS = ["bg-rose-500", "bg-orange-500", "bg-amber-500", "bg-emerald-600", "bg-teal-600", "bg-sky-600", "bg-indigo-500", "bg-fuchsia-600"];

function colorFor(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

type AvatarProps = { name: string; image: string | null; size?: "sm" | "md" | "lg" | "xl"; className?: string };

const SIZES = { sm: "size-6 text-[11px]", md: "size-8 text-sm", lg: "size-10 text-base", xl: "size-20 text-3xl" };

/** A person's photo in a circle, or their initial on a colour picked from their name. */
export function Avatar({ name, image, size = "md", className = "" }: AvatarProps) {
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${SIZES[size]} ${className}`;
  if (image)
    // eslint-disable-next-line @next/next/no-img-element -- small avatars from Blob or data URLs; no resizing needed
    return <img src={image} alt="" className={`${base} bg-stone-200 object-cover`} />;
  return (
    <span aria-hidden className={`${base} font-semibold text-white ${colorFor(name || "?")}`}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}
