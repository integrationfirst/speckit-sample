/** Attribution shown once per view that shows Open Library data (research R-09). */
export function OpenLibraryCredit() {
  return (
    <p className="mt-4 text-sm text-slate-600">
      <a
        href="https://openlibrary.org/"
        className="text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        Data from Open Library
      </a>
    </p>
  );
}
