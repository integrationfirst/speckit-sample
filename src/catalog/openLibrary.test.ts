import { afterEach, describe, expect, it, vi } from "vitest";
import cleanCode from "../../tests/fixtures/open-library/clean-code.json";
import manyAuthors from "../../tests/fixtures/open-library/many-authors.json";
import notFound from "../../tests/fixtures/open-library/not-found.json";
import sparse from "../../tests/fixtures/open-library/sparse.json";
import textDate from "../../tests/fixtures/open-library/text-date.json";
import {
  LOOKUP_TIMEOUT_MS,
  firstYear,
  lookupIsbn,
  lookupUrl,
  toLookupDetails,
  type LookupOutcome,
} from "./openLibrary";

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

describe("lookupIsbn", () => {
  it("AS1 resolves found for clean-code.json with one request and JSON Accept header", async () => {
    const fetchFn = answering(jsonResponse(cleanCode));

    const outcome = await lookupIsbn("9780132350884", { fetchFn });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "Clean Code", author: "Robert C. Martin", year: "2008" },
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
    });
  });

  it("AS11 takes the year out of a text date", async () => {
    const outcome = await lookupIsbn("9780137081073", {
      fetchFn: answering(jsonResponse(textDate)),
    });

    expect(outcome).toEqual({
      kind: "found",
      details: { title: "A Book Dated In Words", author: "Dated Author", year: "2008" },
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
