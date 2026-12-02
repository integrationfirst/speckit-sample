import { afterEach, describe, expect, it, vi } from "vitest";
import cleanCode from "../../tests/fixtures/open-library/clean-code.json";
import fullDetails from "../../tests/fixtures/open-library/full-details.json";
import manyAuthors from "../../tests/fixtures/open-library/many-authors.json";
import notFound from "../../tests/fixtures/open-library/not-found.json";
import sparse from "../../tests/fixtures/open-library/sparse.json";
import textDate from "../../tests/fixtures/open-library/text-date.json";
import {
  COVERS_ORIGIN,
  LOOKUP_TIMEOUT_MS,
  coverUrl,
  fetchJson,
  firstYear,
  lookupIsbn,
  lookupUrl,
  toLookupDetails,
  toOpenLibraryDetails,
  type LookupOutcome,
} from "./openLibrary";
import type { OpenLibraryDetails } from "./types";

/** data-model.md "OpenLibraryDetails" for full-details.json (research R-02). */
const FULL_DETAILS: OpenLibraryDetails = {
  subtitle: "A Handbook of Agile Software Craftsmanship",
  publisher: "Prentice Hall, Pearson Education",
  publishDate: "July 2008",
  pages: 431,
  subjects: [
    "Agile software development",
    "Computer software",
    "Reliability",
    "Software engineering",
    "Quality control",
  ],
  coverId: 8065615,
  url: "https://openlibrary.org/books/OL22853304M",
};

/** What clean-code.json (003) yields: no subjects and no cover. */
const CLEAN_CODE_DETAILS: OpenLibraryDetails = {
  subtitle: "a handbook of agile software craftsmanship",
  publisher: "Prentice Hall",
  publishDate: "2008",
  pages: 431,
  url: "https://openlibrary.org/books/OL22853304M",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function answering(response: Response | (() => Promise<Response>)) {
  return vi.fn<typeof fetch>(() =>
    typeof response === "function" ? response() : Promise.resolve(response),
  );
}

/** A fetch that never settles unless its signal aborts. */
function hanging() {
  return vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("lookupUrl", () => {
  it("builds the Books API URL for a normalised ISBN (R-01)", () => {
    expect(lookupUrl("9780132350884")).toBe(
      "https://openlibrary.org/api/books?bibkeys=ISBN:9780132350884&format=json&jscmd=data",
    );
  });
});

describe("firstYear", () => {
  it.each([
    ["2008", "2008"],
    ["July 2008", "2008"],
    ["c1999, 2001", "1999"],
    ["12345", ""],
    ["", ""],
    ["no year here", ""],
  ])("AS11 %j → %j", (text, year) => {
    expect(firstYear(text)).toBe(year);
  });
});

describe("toLookupDetails", () => {
  it("trims the title, joins author names in order and takes the first year", () => {
    expect(
      toLookupDetails({
        title: "  Clean Code ",
        authors: [{ name: "A" }, { name: "" }, { name: 3 }, "x", null, { name: "B" }],
        publish_date: "July 2008",
      }),
    ).toEqual({ title: "Clean Code", author: "A, B", year: "2008" });
  });

  it("AS10 leaves missing or wrongly typed values empty", () => {
    expect(toLookupDetails({})).toEqual({ title: "", author: "", year: "" });
    expect(
      toLookupDetails({ title: 5, authors: "nobody", publish_date: 2008 }),
    ).toEqual({ title: "", author: "", year: "" });
  });

  it.each([null, "text", 42, ["array"]])("returns null for a non-object entry %j", (entry) => {
    expect(toLookupDetails(entry)).toBeNull();
  });
});

describe("toOpenLibraryDetails", () => {
  const FULL_ENTRY = fullDetails["ISBN:9780132350884"];

  /** The full record with some fields replaced (or removed with `undefined`). */
  function fullWith(override: Record<string, unknown>): Record<string, unknown> {
    const entry: Record<string, unknown> = { ...FULL_ENTRY, ...override };
    return Object.fromEntries(
      Object.entries(entry).filter(([, value]) => value !== undefined),
    );
  }

  it("AS1 maps full-details.json to every extra detail", () => {
    expect(toOpenLibraryDetails(FULL_ENTRY)).toEqual(FULL_DETAILS);
  });

  it("edge case More than five subjects: keeps the first 5 in order", () => {
    expect(FULL_ENTRY.subjects).toHaveLength(7);
    expect(toOpenLibraryDetails(FULL_ENTRY)?.subjects).toEqual(
      FULL_ENTRY.subjects.slice(0, 5).map((s) => s.name),
    );
  });

  it("edge case Missing extra fields: sparse.json yields only the url", () => {
    expect(toOpenLibraryDetails(sparse["ISBN:080442957X"])).toEqual({
      url: "https://openlibrary.org/books/OL0000002M",
    });
  });

  it("trims values and skips blank or wrongly typed names", () => {
    expect(
      toOpenLibraryDetails({
        subtitle: "  Sub  ",
        publishers: [{ name: " A " }, { name: "" }, { name: 3 }, "x", null, { name: "B" }],
        publish_date: "  July 2008 ",
        subjects: [{ name: "  " }, { name: 7 }, { name: " One " }, "two", { name: "Two" }],
      }),
    ).toEqual({
      subtitle: "Sub",
      publisher: "A, B",
      publishDate: "July 2008",
      subjects: ["One", "Two"],
    });
  });

  it.each([
    ["subtitle: 5", { subtitle: 5 }, "subtitle"],
    ["subtitle blank", { subtitle: "   " }, "subtitle"],
    ['number_of_pages: "431"', { number_of_pages: "431" }, "pages"],
    ["number_of_pages: 0", { number_of_pages: 0 }, "pages"],
    ["number_of_pages: 1.5", { number_of_pages: 1.5 }, "pages"],
    ['publishers: "x"', { publishers: "x" }, "publisher"],
    ["publishers with blank names", { publishers: [{ name: " " }, { name: "" }] }, "publisher"],
    ["publish_date: 2008", { publish_date: 2008 }, "publishDate"],
    ["subjects with non-string names", { subjects: [{ name: 1 }, { name: null }] }, "subjects"],
    ["subjects: {}", { subjects: {} }, "subjects"],
  ] as const)(
    "edge case Missing extra fields: %s is left out, never empty or null",
    (_label, override, field) => {
      const details = toOpenLibraryDetails(fullWith(override));

      expect(details).toBeDefined();
      expect(details).not.toHaveProperty(field);
    },
  );

  it("edge case No cover in record: no cover → no coverId", () => {
    expect(toOpenLibraryDetails(fullWith({ cover: undefined }))).not.toHaveProperty(
      "coverId",
    );
  });

  it.each([
    ["another host", "https://example.com/b/id/8065615-M.jpg"],
    ["http:", "http://covers.openlibrary.org/b/id/8065615-M.jpg"],
    ["a non-numeric id", "https://covers.openlibrary.org/b/id/abc-M.jpg"],
    ["an id of 0", "https://covers.openlibrary.org/b/id/0-M.jpg"],
    ["an ISBN cover", "https://covers.openlibrary.org/b/isbn/9780132350884-M.jpg"],
    ["a suffix", "https://covers.openlibrary.org/b/id/8065615-M.jpg?x=1"],
  ])("edge case No cover in record: a cover URL on %s gives no coverId", (_label, url) => {
    expect(
      toOpenLibraryDetails(fullWith({ cover: { small: url, medium: url, large: url } })),
    ).not.toHaveProperty("coverId");
  });

  it("prefers cover.medium over small over large", () => {
    const url = (id: number, size: string) =>
      `https://covers.openlibrary.org/b/id/${String(id)}-${size}.jpg`;

    expect(
      toOpenLibraryDetails({
        cover: { small: url(2, "S"), medium: url(1, "M"), large: url(3, "L") },
      }),
    ).toEqual({ coverId: 1 });
    expect(
      toOpenLibraryDetails({ cover: { small: url(2, "S"), large: url(3, "L") } }),
    ).toEqual({ coverId: 2 });
    expect(toOpenLibraryDetails({ cover: { large: url(3, "L") } })).toEqual({ coverId: 3 });
    expect(
      toOpenLibraryDetails({
        cover: { medium: "https://example.com/x.jpg", large: url(3, "L") },
      }),
    ).toEqual({ coverId: 3 });
  });

  it.each([
    "/works/OL1W",
    "javascript:alert(1)",
    "/books/OL1",
    "/books/OL1M/extra",
    "https://openlibrary.org/books/OL1M",
    "/books/OLxM",
  ])("a key %j that is not /books/OL…M gives no url", (key) => {
    expect(toOpenLibraryDetails(fullWith({ key }))).not.toHaveProperty("url");
  });

  it("returns undefined when the record yields nothing", () => {
    expect(toOpenLibraryDetails({})).toBeUndefined();
    expect(toOpenLibraryDetails({ title: "Only a title", key: 5 })).toBeUndefined();
  });

  it.each([null, "text", 42, ["array"], undefined])(
    "returns undefined for a non-object entry %j and never throws",
    (entry) => {
      expect(toOpenLibraryDetails(entry)).toBeUndefined();
    },
  );
});

describe("coverUrl", () => {
  it("builds the Covers API URL by id with default=false (R-03)", () => {
    expect(coverUrl(123, "S")).toBe(
      "https://covers.openlibrary.org/b/id/123-S.jpg?default=false",
    );
    expect(coverUrl(123, "M")).toBe(
      "https://covers.openlibrary.org/b/id/123-M.jpg?default=false",
    );
    expect(COVERS_ORIGIN).toBe("https://covers.openlibrary.org");
  });
});

describe("lookupIsbn", () => {
  it("AS1 found includes openLibrary for full-details.json, still with one request", async () => {
    const fetchFn = answering(jsonResponse(fullDetails));

    const outcome = await lookupIsbn("9780132350884", { fetchFn });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "Clean Code", author: "Robert C. Martin", year: "2008" },
      openLibrary: FULL_DETAILS,
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("AS1 resolves found for clean-code.json with one request and JSON Accept header", async () => {
    const fetchFn = answering(jsonResponse(cleanCode));

    const outcome = await lookupIsbn("9780132350884", { fetchFn });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "Clean Code", author: "Robert C. Martin", year: "2008" },
      openLibrary: CLEAN_CODE_DETAILS,
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe(lookupUrl("9780132350884"));
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.headers).toEqual({ Accept: "application/json" });
  });

  it("AS9 joins several authors in order", async () => {
    const outcome = await lookupIsbn("9780596007126", {
      fetchFn: answering(jsonResponse(manyAuthors)),
    });

    expect(outcome.kind).toBe("found");
    if (outcome.kind === "found") {
      expect(outcome.details.author).toBe("First Author, Second Author, Third Author");
      expect(outcome.details.title.length).toBeGreaterThanOrEqual(200);
    }
  });

  it("AS10 resolves found with empty author and year for a title-only record", async () => {
    const outcome = await lookupIsbn("080442957X", {
      fetchFn: answering(jsonResponse(sparse)),
    });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "A Record With Only A Title", author: "", year: "" },
      openLibrary: { url: "https://openlibrary.org/books/OL0000002M" },
    });
  });

  it("AS11 takes the year out of a text date", async () => {
    const outcome = await lookupIsbn("9780137081073", {
      fetchFn: answering(jsonResponse(textDate)),
    });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "A Book Dated In Words", author: "Dated Author", year: "2008" },
      openLibrary: {
        publishDate: "July 2008",
        url: "https://openlibrary.org/books/OL0000003M",
      },
    });
  });

  it("AS5 resolves not-found for an empty object", async () => {
    const outcome = await lookupIsbn("9780132350884", {
      fetchFn: answering(jsonResponse(notFound)),
    });

    expect(outcome).toEqual({ kind: "not-found" });
  });

  it("AS6 resolves unreachable when fetch rejects", async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.reject(new TypeError("Failed to fetch")));

    expect(await lookupIsbn("9780132350884", { fetchFn })).toEqual({ kind: "unreachable" });
  });

  it.each([
    ["a 500 response", () => jsonResponse(cleanCode, 500)],
    ["a 404 response", () => jsonResponse({}, 404)],
    ["a non-JSON body", () => new Response("<html>oops</html>")],
    ["a JSON array", () => jsonResponse([cleanCode])],
    ["a JSON null", () => jsonResponse(null)],
    ["a record that is not an object", () => jsonResponse({ "ISBN:9780132350884": "Clean Code" })],
  ])("resolves unreachable for %s (edge case Unexpected answer)", async (_name, make) => {
    const outcome = await lookupIsbn("9780132350884", { fetchFn: answering(make()) });

    expect(outcome).toEqual({ kind: "unreachable" });
  });

  it("AS7 resolves unreachable after the 10 s timeout and clears its timer", async () => {
    vi.useFakeTimers();
    const fetchFn = hanging();

    const pending = lookupIsbn("9780132350884", { fetchFn });
    vi.advanceTimersByTime(LOOKUP_TIMEOUT_MS);

    expect(await pending).toEqual({ kind: "unreachable" });
    expect(LOOKUP_TIMEOUT_MS).toBe(10_000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not time out before 10 s", async () => {
    vi.useFakeTimers();
    let settled = false;
    const pending = lookupIsbn("9780132350884", { fetchFn: hanging() }).then(
      (outcome: LookupOutcome) => {
        settled = true;
        return outcome;
      },
    );

    vi.advanceTimersByTime(LOOKUP_TIMEOUT_MS - 1);
    await Promise.resolve();
    expect(settled).toBe(false);

    vi.advanceTimersByTime(1);
    expect(await pending).toEqual({ kind: "unreachable" });
  });

  it("resolves cancelled when the caller aborts", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fetchFn = hanging();

    const pending = lookupIsbn("9780132350884", { fetchFn, signal: controller.signal });
    controller.abort();

    expect(await pending).toEqual({ kind: "cancelled" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resolves cancelled without fetching when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchFn = hanging();

    const outcome = await lookupIsbn("9780132350884", { fetchFn, signal: controller.signal });

    expect(outcome).toEqual({ kind: "cancelled" });
  });

  it("leaves no pending timer after a found answer", async () => {
    vi.useFakeTimers();

    await lookupIsbn("9780132350884", { fetchFn: answering(jsonResponse(cleanCode)) });

    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["978-0-13-235088-4", "9780132350884"],
    ["978 0 13 235088 4", "9780132350884"],
    ["0 13 235088 2", "0132350882"],
    ["0-8044-2957-x", "080442957X"],
  ])("edge case ISBN formatting: %j is requested as %s", async (raw, normalized) => {
    const fetchFn = answering(jsonResponse({}));

    await lookupIsbn(raw, { fetchFn });

    expect(fetchFn).toHaveBeenCalledWith(lookupUrl(normalized), expect.anything());
  });

  it("reads the record for the normalised key when the input had hyphens", async () => {
    const outcome = await lookupIsbn("978-0-13-235088-4", {
      fetchFn: answering(jsonResponse(cleanCode)),
    });

    expect(outcome.kind).toBe("found");
  });

  it("uses globalThis.fetch by default", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(cleanCode));

    const outcome = await lookupIsbn("9780132350884");

    expect(outcome.kind).toBe("found");
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("fetchJson (research R-02)", () => {
  const URL_ = "https://openlibrary.org/search.json?q=x";
  const TIMEOUT = 50;

  it("resolves ok with the parsed body for a 2xx JSON answer, sending Accept: application/json", async () => {
    const fetchFn = answering(jsonResponse({ docs: [] }));

    const outcome = await fetchJson(URL_, { fetchFn, timeoutMs: TIMEOUT });

    expect(outcome).toEqual({ kind: "ok", body: { docs: [] } });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [input, init] = fetchFn.mock.calls[0] ?? [];
    expect(input).toBe(URL_);
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
  });

  it("AS11 resolves unreachable when fetch rejects", async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.reject(new TypeError("Failed to fetch")));

    expect(await fetchJson(URL_, { fetchFn, timeoutMs: TIMEOUT })).toEqual({
      kind: "unreachable",
    });
  });

  it.each([
    ["a 500 response", () => jsonResponse({ docs: [] }, 500)],
    ["a 404 response", () => jsonResponse({}, 404)],
    ["a non-JSON body", () => new Response("<html>oops</html>")],
  ])("AS11 resolves unreachable for %s", async (_name, make) => {
    const outcome = await fetchJson(URL_, { fetchFn: answering(make()), timeoutMs: TIMEOUT });

    expect(outcome).toEqual({ kind: "unreachable" });
  });

  it("AS12 timeout is reported as timeout and clears its timer", async () => {
    vi.useFakeTimers();

    const pending = fetchJson(URL_, { fetchFn: hanging(), timeoutMs: TIMEOUT });
    vi.advanceTimersByTime(TIMEOUT);

    expect(await pending).toEqual({ kind: "timeout" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("defaults the timeout to LOOKUP_TIMEOUT_MS", async () => {
    vi.useFakeTimers();
    let settled = false;
    const pending = fetchJson(URL_, { fetchFn: hanging() }).then((outcome) => {
      settled = true;
      return outcome;
    });

    vi.advanceTimersByTime(LOOKUP_TIMEOUT_MS - 1);
    await Promise.resolve();
    expect(settled).toBe(false);

    vi.advanceTimersByTime(1);
    expect(await pending).toEqual({ kind: "timeout" });
  });

  it("resolves cancelled when the caller aborts", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();

    const pending = fetchJson(URL_, {
      fetchFn: hanging(),
      signal: controller.signal,
      timeoutMs: TIMEOUT,
    });
    controller.abort();

    expect(await pending).toEqual({ kind: "cancelled" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resolves cancelled without fetching when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchFn = hanging();

    const outcome = await fetchJson(URL_, { fetchFn, signal: controller.signal });

    expect(outcome).toEqual({ kind: "cancelled" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("never rejects, even when reading the body throws", async () => {
    const broken = jsonResponse({});
    vi.spyOn(broken, "json").mockRejectedValue(new Error("stream broke"));

    await expect(
      fetchJson(URL_, { fetchFn: answering(broken), timeoutMs: TIMEOUT }),
    ).resolves.toEqual({ kind: "unreachable" });
  });
});
