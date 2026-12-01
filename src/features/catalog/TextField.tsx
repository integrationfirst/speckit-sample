import { useId, type ReactNode, type Ref } from "react";

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  inputMode?: "numeric" | undefined;
  autoComplete?: string | undefined;
  ref?: Ref<HTMLInputElement> | undefined;
  /** Control shown beside the input, wrapping below it when narrow (research R-09). */
  action?: ReactNode;
}

/** Labelled text input with an accessible error message (research R-08). */
export function TextField({
  label,
  value,
  onChange,
  error,
  inputMode,
  autoComplete = "off",
  ref,
  action,
}: TextFieldProps) {
  const inputId = useId();
  const errorId = useId();
  const invalid = error !== undefined;
  const hasAction = action !== undefined && action !== null;

  const input = (
    <input
        ref={ref}
        id={inputId}
        type="text"
        value={value}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={`${hasAction ? "block min-w-0 flex-1 basis-48" : "mt-1 block w-full"} rounded-md border px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
          invalid ? "border-red-700" : "border-slate-500"
        }`}
      />
  );

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      {hasAction ? (
        <div className="mt-1 flex flex-wrap gap-2">
          {input}
          {action}
        </div>
      ) : (
        input
      )}
      {invalid && (
        <p id={errorId} className="mt-1 text-sm break-words text-red-700">
          <span aria-hidden="true">Error: </span>
          {error}
        </p>
      )}
    </div>
  );
}
