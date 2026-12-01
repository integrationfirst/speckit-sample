import { useId } from "react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchField({ value, onChange }: SearchFieldProps) {
  const id = useId();

  return (
    <div className="flex-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        Search by title or author
      </label>
      <input
        id={id}
        type="search"
        value={value}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="mt-1 block w-full rounded-md border border-slate-500 px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      />
    </div>
  );
}
