import { useRef } from "react";
import type { SubjectOption } from "../../catalog/catalog";
import { buttonStyles } from "./buttonStyles";

interface SubjectFilterProps {
  /** Non-empty; the page shows a hint instead when there are no subjects. */
  options: readonly SubjectOption[];
  /** Selected subject keys. */
  selected: readonly string[];
  onChange: (selected: readonly string[]) => void;
}

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

/** Subject disclosure with a checkbox group (research R-01, R-02, R-09). */
export function SubjectFilter({ options, selected, onChange }: SubjectFilterProps) {
  const summaryRef = useRef<HTMLElement>(null);
  const chosen = new Set(selected);

  function toggle(key: string, checked: boolean) {
    // Keep option order so the selection is stable however it was built.
    onChange(
      options
        .map((option) => option.key)
        .filter((k) => (k === key ? checked : chosen.has(k))),
    );
  }

  return (
    <details className="relative sm:shrink-0">
      <summary
        ref={summaryRef}
        className={`cursor-pointer rounded-md border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 ${focusRing}`}
      >
        Subject
        {selected.length > 0 && <span> · {selected.length} selected</span>}
      </summary>
      <div className="mt-2 rounded-md border border-slate-300 bg-white p-3 shadow-lg sm:absolute sm:right-0 sm:z-10 sm:w-80 sm:max-w-[calc(100vw-2rem)]">
        {/* min-w-0: a fieldset defaults to min-content width, which long words would widen. */}
        <fieldset className="min-w-0">
          <legend className="sr-only">Filter by subject</legend>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {options.map((option) => (
              <label
                key={option.key}
                className="flex items-start gap-2 text-sm break-words text-slate-900"
              >
                <input
                  type="checkbox"
                  checked={chosen.has(option.key)}
                  onChange={(event) => {
                    toggle(option.key, event.target.checked);
                  }}
                  className={`mt-0.5 h-4 w-4 shrink-0 ${focusRing}`}
                />
                <span className="min-w-0 break-words">{`${option.label} (${String(option.count)})`}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {selected.length > 0 && (
          <button
            type="button"
            className={`${buttonStyles.secondary} mt-3`}
            onClick={() => {
              onChange([]);
              summaryRef.current?.focus();
            }}
          >
            Clear subjects
          </button>
        )}
      </div>
    </details>
  );
}
