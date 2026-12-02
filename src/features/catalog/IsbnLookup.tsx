import type { Ref } from "react";
import { LOOKUP_MESSAGES, type LookupStatus } from "../../catalog/useIsbnLookup";
import { buttonStyles } from "./buttonStyles";

interface IsbnLookupButtonProps {
  loading: boolean;
  onLookup: () => void;
  ref?: Ref<HTMLButtonElement> | undefined;
}

/**
 * "Look up on Open Library" beside the ISBN input. While loading it is
 * aria-disabled, never `disabled`, so it keeps focus (research R-08).
 */
export function IsbnLookupButton({ loading, onLookup, ref }: IsbnLookupButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-disabled={loading ? true : undefined}
      className={`${buttonStyles.secondary} shrink-0 aria-disabled:cursor-wait aria-disabled:opacity-75`}
      onClick={() => {
        if (loading) {
          return;
        }
        onLookup();
      }}
    >
      Look up on Open Library
    </button>
  );
}

const STATUS_TEXT: Record<LookupStatus, string> = {
  idle: "",
  loading: LOOKUP_MESSAGES.loading,
  filled: LOOKUP_MESSAGES.filled,
  "not-found": LOOKUP_MESSAGES.notFound,
  unreachable: LOOKUP_MESSAGES.unreachable,
};

interface IsbnLookupStatusProps {
  status: LookupStatus;
  onRetry: () => void;
  /** Guidance shown in the same region while no lookup is running (005 research R-07). */
  notice?: string | undefined;
}

/** Always-mounted polite live region plus Try again when unreachable (research R-07). */
export function IsbnLookupStatus({ status, onRetry, notice }: IsbnLookupStatusProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status" className="min-w-0 text-sm break-words text-slate-900">
        {status === "idle" ? (notice ?? "") : STATUS_TEXT[status]}
      </p>
      {status === "unreachable" && (
        <button type="button" className={buttonStyles.secondary} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
