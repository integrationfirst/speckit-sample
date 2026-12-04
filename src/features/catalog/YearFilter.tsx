import { useId } from "react";
import type { YearRange } from "../../catalog/types";

interface YearFilterProps {
  /** Ascending, non-empty; the parent does not render YearFilter when empty. */
  options: readonly number[];
  /** Already normalised against `options`. */
  value: YearRange;
  onChange: (next: YearRange) => void;
}

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

const selectClass = `mt-1 block rounded-md border border-slate-500 bg-white px-3 py-2 text-base text-slate-900 ${focusRing}`;

/** Select value → year: "" is Any (research R-07). */
function parseYear(value: string): number | null {
  return value === "" ? null : Number(value);
}

export function YearFilter({ options, value, onChange }: YearFilterProps) {
  const fromId = useId();
  const toId = useId();
  const unknownId = useId();

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm font-medium text-slate-900">Year</legend>
      <div className="mt-1 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={fromId} className="block text-sm text-slate-900">
            From
          </label>
          <select
            id={fromId}
            value={value.from ?? ""}
            onChange={(event) => {
              onChange({ ...value, from: parseYear(event.target.value) });
            }}
            className={selectClass}
          >
            <option value="">Any</option>
            {options.map((year) => (
              <option
                key={year}
                value={year}
                disabled={value.to !== null && year > value.to}
              >
                {year}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={toId} className="block text-sm text-slate-900">
            To
          </label>
          <select
            id={toId}
            value={value.to ?? ""}
            onChange={(event) => {
              onChange({ ...value, to: parseYear(event.target.value) });
            }}
            className={selectClass}
          >
            <option value="">Any</option>
            {options.map((year) => (
              <option
                key={year}
                value={year}
                disabled={value.from !== null && year < value.from}
              >
                {year}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 py-2">
          <input
            id={unknownId}
            type="checkbox"
            checked={value.includeUnknown}
            onChange={(event) => {
              onChange({ ...value, includeUnknown: event.target.checked });
            }}
            className={`size-4 rounded border-slate-500 accent-blue-700 ${focusRing}`}
          />
          <label htmlFor={unknownId} className="text-sm text-slate-900">
            Include books with unknown year
          </label>
        </div>
      </div>
    </fieldset>
  );
}
