import { describe, expect, it, vi } from "vitest";
import searchEmpty from "../../tests/fixtures/open-library/search-empty.json";
import searchRefactoring from "../../tests/fixtures/open-library/search-refactoring.json";
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_LIMIT,
  SEARCH_MIN_LENGTH,
  parseSearchBody,
  pickIsbn,
  searchOpenLibrary,
  searchUrl,
  toSearchResult,
  type SearchResult,
} from "./openLibrarySearch";

const REFACTORING: SearchResult = {
  key: "/works/OL3424926W",
  title: "Refactoring",
  author: "Martin Fowler, Kent Beck",
  firstPublishYear: 1999,
  isbn: "9780201485677",
  coverId: 8091016,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function answering(response: Response) {
  return vi.fn<typeof fetch>(() => Promise.resolve(response));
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

function doc(index: number, extra: Record<string, unknown> = {}) {
  return { key: `/works/OL${String(index + 1)}W`, title: `Book ${String(index)}`, ...extra };
}

describe("constants (data-model.md SearchQuery)", () => {
  it("needs 3 characters, waits 400 ms and asks for 10 results", () => {
    expect(SEARCH_MIN_LENGTH).toBe(3);
    expect(SEARCH_DEBOUNCE_MS).toBe(400);
    expect(SEARCH_LIMIT).toBe(10);
  });
});

describe("searchUrl", () => {
  it("AS2 searchUrl encodes the trimmed text with the fixed fields and limit", () => {
    const url = new URL(searchUrl("refactoring fowler"));

    expect(url.origin).toBe("https://openlibrary.org");
    expect(url.pathname).toBe("/search.json");
    expect([...url.searchParams.keys()]).toEqual(["q", "fields", "limit"]);
    expect(url.searchParams.get("q")).toBe("refactoring fowler");
    expect(url.searchParams.get("fields")).toBe(
      "key,title,author_name,first_publish_year,isbn,cover_i",
    );
    expect(url.searchParams.get("limit")).toBe("10");
  });

  it.each(["tom & jerry", "c# in depth", "c++ primer", "Gödel, Escher, Bach", "100%"])(
    "encodes %j so it reaches the service unchanged",
    (text) => {
      const url = searchUrl(text);

      expect(url).not.toContain("#");
      expect(new URL(url).searchParams.get("q")).toBe(text);
      expect(new URL(url).searchParams.get("limit")).toBe("10");
    },
  );
});

describe("pickIsbn (research R-04)", () => {
  it("AS6 pickIsbn prefers the first valid ISBN-13", () => {
    expect(pickIsbn(["0201485672", "9780201485677"])).toBe("9780201485677");
  });

  it("AS7 pickIsbn falls back to the first valid ISBN-10", () => {
    expect(pickIsbn(["0132350882", "080442957X"])).toBe("0132350882");
  });

  it("normalises hyphenated entries", () => {
    expect(pickIsbn(["978-0-201-48567-7"])).toBe("9780201485677");
    expect(pickIsbn(["0-8044-2957-x"])).toBe("080442957X");
  });

  it("skips invalid entries and keeps Open Library's order", () => {
    expect(pickIsbn(["123", "9780201485678"])).toBeUndefined();
    expect(pickIsbn(["9780201485678", "9780321125217", "9780201485677"])).toBe(
      "9780321125217",
    );
    expect(pickIsbn([42, null, "9780201485677"])).toBe("9780201485677");
  });

  it.each([undefined, null, "9780201485677", 9780201485677, {}, []])(
    "returns undefined for %j",
    (value) => {
      expect(pickIsbn(value)).toBeUndefined();
    },
  );
});

describe("toSearchResult (research R-03)", () => {
  it("maps every field of a full document", () => {
    expect(toSearchResult(searchRefactoring.docs[0], 0)).toEqual(REFACTORING);
  });

  it("trims the title", () => {
    expect(toSearchResult(doc(0, { title: "  Refactoring  " }), 0)?.title).toBe("Refactoring");
  });

  it.each([
    ["missing", { key: "/works/OL1W" }],
    ["empty", { title: "" }],
    ["blank", { title: "   " }],
    ["not a string", { title: 42 }],
  ])("edge case docs without a title are skipped (%s)", (_name, value) => {
    expect(toSearchResult(value, 0)).toBeNull();
  });

  it.each([null, "Refactoring", 42, [], undefined])("returns null for a non-object %j", (value) => {
    expect(toSearchResult(value, 0)).toBeNull();
  });

  it('edge case authors joined ", ", blank names dropped, none → ""', () => {
    expect(
      toSearchResult(doc(0, { author_name: ["Erich Gamma", " Richard Helm ", "Ralph Johnson"] }), 0)
        ?.author,
    ).toBe("Erich Gamma, Richard Helm, Ralph Johnson");
    expect(toSearchResult(doc(0, { author_name: ["", "  ", 7, "Kent Beck"] }), 0)?.author).toBe(
      "Kent Beck",
    );
    expect(toSearchResult(doc(0), 0)?.author).toBe("");
    expect(toSearchResult(doc(0, { author_name: "Kent Beck" }), 0)?.author).toBe("");
  });

  it("keeps a year only for integers 1–9999", () => {
    expect(toSearchResult(doc(0, { first_publish_year: 1999 }), 0)?.firstPublishYear).toBe(1999);
    expect(toSearchResult(doc(0, { first_publish_year: 1 }), 0)?.firstPublishYear).toBe(1);
    expect(toSearchResult(doc(0, { first_publish_year: 9999 }), 0)?.firstPublishYear).toBe(9999);
    for (const year of ["1999", 0, -5, 1999.5, 10000, Number.NaN, null]) {
      expect(toSearchResult(doc(0, { first_publish_year: year }), 0)).not.toHaveProperty(
        "firstPublishYear",
      );
    }
  });

  it("keeps cover_i only for safe integers ≥ 1", () => {
    expect(toSearchResult(doc(0, { cover_i: 8091016 }), 0)?.coverId).toBe(8091016);
    for (const cover of [-1, 0, "8091016", 1.5, Number.MAX_SAFE_INTEGER + 2, null]) {
      expect(toSearchResult(doc(0, { cover_i: cover }), 0)).not.toHaveProperty("coverId");
    }
  });

  it("edge case missing author / year / cover are left out", () => {
    const result = toSearchResult({ key: "/works/OL9W", title: "Bare" }, 3);

    expect(result).toEqual({ key: "/works/OL9W", title: "Bare", author: "" });
    expect(result).not.toHaveProperty("firstPublishYear");
    expect(result).not.toHaveProperty("isbn");
    expect(result).not.toHaveProperty("coverId");
  });

  it("leaves isbn out when none is valid", () => {
    expect(toSearchResult(doc(0, { isbn: ["123", "9780201485678"] }), 0)).not.toHaveProperty(
      "isbn",
    );
  });

  it.each([
    ["missing", undefined],
    ["an edition key", "/books/OL1M"],
    ["an absolute URL", "https://evil.example/works/OL1W"],
    ["a trailing suffix", "/works/OL1W/extra"],
    ["not a string", 42],
  ])("uses result-{index} as the key when the work key is %s", (_name, key) => {
    expect(toSearchResult({ key, title: "Refactoring" }, 4)?.key).toBe("result-4");
  });
});

describe("parseSearchBody (research R-03)", () => {
  it("AS2 parses search-refactoring.json into 10 results", () => {
    const outcome = parseSearchBody(searchRefactoring);

    expect(outcome.kind).toBe("results");
    if (outcome.kind !== "results") {
      return;
    }
    expect(outcome.results).toHaveLength(10);
    expect(outcome.results[0]).toEqual(REFACTORING);
    expect(outcome.results.map((result) => result.isbn)).toEqual([
      "9780201485677",
      "0132350882",
      undefined,
      undefined,
      "9780321127426",
      "9780321125217",
      "9780321278654",
      "9780201633610",
      "9780131177055",
      "9780321146533",
    ]);
  });

  it("edge case more than 10 docs are capped at 10", () => {
    const docs = Array.from({ length: 14 }, (_, i) => doc(i));

    const outcome = parseSearchBody({ docs });

    expect(outcome.kind === "results" ? outcome.results.map((r) => r.title) : []).toEqual(
      Array.from({ length: 10 }, (_, i) => `Book ${String(i)}`),
    );
  });

  it("edge case docs without a title are skipped and do not count toward the cap", () => {
    const docs = [{ key: "/works/OL99W" }, ...Array.from({ length: 11 }, (_, i) => doc(i))];

    const outcome = parseSearchBody({ docs });

    expect(outcome.kind === "results" ? outcome.results : []).toHaveLength(10);
    expect(outcome.kind === "results" ? outcome.results[0]?.title : "").toBe("Book 0");
  });

  it("AS10 empty docs → no-results", () => {
    expect(parseSearchBody(searchEmpty)).toEqual({ kind: "no-results" });
  });

  it("AS10 every doc skipped → no-results", () => {
    expect(parseSearchBody({ docs: [{ title: "" }, null, 42] })).toEqual({ kind: "no-results" });
  });

  it.each([
    ["null", null],
    ["an array", [searchRefactoring]],
    ["a string", "docs"],
    ["an object without docs", { numFound: 3 }],
    ["docs that is not an array", { docs: { 0: { title: "Refactoring" } } }],
  ])("AS11 %s → unreachable", (_name, body) => {
    expect(parseSearchBody(body)).toEqual({ kind: "unreachable" });
  });
});

describe("searchOpenLibrary", () => {
  it("AS2 sends one request to searchUrl(query) and parses the answer", async () => {
    const fetchFn = answering(jsonResponse(searchRefactoring));

    const outcome = await searchOpenLibrary("refactoring fowler", { fetchFn });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0]?.[0]).toBe(searchUrl("refactoring fowler"));
    expect(outcome.kind === "results" ? outcome.results[0] : undefined).toEqual(REFACTORING);
  });

  it("AS10 resolves no-results for search-empty.json", async () => {
    const outcome = await searchOpenLibrary("zzzz", { fetchFn: answering(jsonResponse(searchEmpty)) });

    expect(outcome).toEqual({ kind: "no-results" });
  });

  it("AS11 network error / non-2xx / non-JSON / no docs array → unreachable", async () => {
    const answers = [
      vi.fn<typeof fetch>(() => Promise.reject(new TypeError("Failed to fetch"))),
      answering(jsonResponse(searchRefactoring, 500)),
      answering(new Response("<html>oops</html>")),
      answering(jsonResponse({ numFound: 0 })),
    ];
    for (const fetchFn of answers) {
      expect(await searchOpenLibrary("refactoring", { fetchFn })).toEqual({ kind: "unreachable" });
    }
  });

  it("AS12 no answer within timeoutMs → timeout", async () => {
    vi.useFakeTimers();

    const pending = searchOpenLibrary("refactoring", { fetchFn: hanging(), timeoutMs: 100 });
    vi.advanceTimersByTime(100);

    expect(await pending).toEqual({ kind: "timeout" });
  });

  it("resolves cancelled when the caller aborts", async () => {
    const controller = new AbortController();

    const pending = searchOpenLibrary("refactoring", {
      fetchFn: hanging(),
      signal: controller.signal,
    });
    controller.abort();

    expect(await pending).toEqual({ kind: "cancelled" });
  });

  it("never rejects", async () => {
    const fetchFn = vi.fn<typeof fetch>(() => {
      throw new Error("sync failure");
    });

    await expect(searchOpenLibrary("refactoring", { fetchFn })).resolves.toEqual({
      kind: "unreachable",
    });
  });
});
