import { useState } from "react";
import { coverUrl } from "../../catalog/openLibrary";

type CoverSize = "small" | "medium";

interface BookCoverProps {
  coverId: number | undefined;
  title: string;
  size: CoverSize;
  /** The image only decorates text that already names the book (005 research R-09): `alt=""`. */
  decorative?: boolean | undefined;
}

/** Fixed boxes so a loading or failing cover never shifts the layout (research R-07). */
const SIZES = {
  small: { width: 48, height: 72, letter: "S", box: "h-[72px] w-12" },
  medium: { width: 128, height: 192, letter: "M", box: "h-48 w-32" },
} as const;

/** Neutral, decorative stand-in, hidden from assistive technology (FR-005). */
function Placeholder({ size }: { size: CoverSize }) {
  return (
    <div
      aria-hidden="true"
      className={`${SIZES[size].box} flex shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-1/2">
        <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
        <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />
      </svg>
    </div>
  );
}

function CoverImage({
  coverId,
  title,
  size,
  decorative,
}: {
  coverId: number;
  title: string;
  size: CoverSize;
  decorative: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const { width, height, letter, box } = SIZES[size];

  if (failed) {
    return <Placeholder size={size} />;
  }
  return (
    <img
      src={coverUrl(coverId, letter)}
      alt={decorative ? "" : `Cover of ${title}`}
      width={width}
      height={height}
      loading={size === "small" ? "lazy" : undefined}
      decoding="async"
      className={`${box} shrink-0 rounded bg-slate-100 object-contain`}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}

/** A book's cover, or the placeholder when it has none or the image fails to load. */
export function BookCover({ coverId, title, size, decorative = false }: BookCoverProps) {
  if (coverId === undefined) {
    return <Placeholder size={size} />;
  }
  // Keyed on the id so a new cover gets a fresh attempt after an earlier failure.
  return (
    <CoverImage
      key={coverId}
      coverId={coverId}
      title={title}
      size={size}
      decorative={decorative}
    />
  );
}
