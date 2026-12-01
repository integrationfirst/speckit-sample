import { describe, expect, it } from "vitest";
import type { Book, BookFormValues } from "./types";
import { MESSAGES, validateBookInput, validateField } from "./validation";

const CURRENT_YEAR = 2026;

const EXISTING: Book = {
  id: "existing",
  title: "Effective Java",
  author: "Joshua Bloch",
  isbn: "978-0-13-468599-1",
  year: 2017,
  copies: 2,
};

const ISBN10_BOOK: Book = {
  id: "isbn10",
  title: "Some Book",
  author: "Someone",
  isbn: "0-8044-2957-X",
  year: null,
  copies: 1,
};

const VALID: BookFormValues = {
  title: "  Domain-Driven Design ",
  author: " Eric Evans",
  isbn: " 978-0-321-12521-7 ",
  year: "2003",
  copies: "2",
};

function validate(
  overrides: Partial<BookFormValues> = {},
  editingId: string | null = null,
) {
  return validateBookInput(
    { ...VALID, ...overrides },
    { books: [EXISTING, ISBN10_BOOK], editingId, currentYear: CURRENT_YEAR },
  );
}

function errorsOf(result: ReturnType<typeof validate>) {
  return result.ok ? {} : result.errors;
}

describe("validateBookInput", () => {
  it("US2-AS1 returns trimmed and parsed fields for valid input", () => {
    expect(validate()).toEqual({
      ok: true,
      value: {
        title: "Domain-Driven Design",
        author: "Eric Evans",
        isbn: "978-0-321-12521-7",
        year: 2003,
        copies: 2,
      },
    });
  });

  it.each([[""], ["   "]])(
    "US2-AS2 requires a title and an author (%j)",
    (blank) => {
      expect(errorsOf(validate({ title: blank, author: blank }))).toEqual({
        title: MESSAGES.title,
        author: MESSAGES.author,
      });
    },
  );

  it.each([
    ["", "missing"],
    ["9780321125218", "wrong check digit"],
    ["978032112521", "12 digits"],
    ["not an isbn", "text"],
  ])("US2-AS3 rejects an invalid ISBN %j (%s)", (isbn) => {
    expect(errorsOf(validate({ isbn }))).toEqual({ isbn: MESSAGES.isbnInvalid });
  });

  it.each([
    ["9780134685991", "same digits, no hyphens"],
    ["978 0 13 468599 1", "spaces instead of hyphens"],
    ["080442957x", "ISBN-10 with lower-case x"],
  ])(
    "US2-AS4 rejects an ISBN that belongs to another book: %j (%s)",
    (isbn) => {
      expect(errorsOf(validate({ isbn }))).toEqual({
        isbn: MESSAGES.isbnDuplicate,
      });
    },
  );

  it("US2-AS5 accepts the current year and an empty year", () => {
    expect(validate({ year: "2026" }).ok).toBe(true);
    const empty = validate({ year: "  " });
    expect(empty.ok && empty.value.year).toBeNull();
  });

  it.each([["2027"], ["999"], ["0999"], ["20266"], ["20a6"], ["2003.0"]])(
    "US2-AS5 rejects the year %j",
    (year) => {
      expect(errorsOf(validate({ year }))).toEqual({
        year: MESSAGES.year(CURRENT_YEAR),
      });
    },
  );

  it("US2-AS6 accepts 1 copy", () => {
    expect(validate({ copies: "1" }).ok).toBe(true);
  });

  it.each([[""], ["0"], ["-1"], ["1.5"], ["abc"], ["1e2"]])(
    "US2-AS6 rejects copies %j",
    (copies) => {
      expect(errorsOf(validate({ copies }))).toEqual({
        copies: MESSAGES.copies,
      });
    },
  );

  it("US2-AS7 reports every invalid field at once", () => {
    expect(
      errorsOf(
        validate({ title: "", author: "", isbn: "1", year: "3000", copies: "0" }),
      ),
    ).toEqual({
      title: MESSAGES.title,
      author: MESSAGES.author,
      isbn: MESSAGES.isbnInvalid,
      year: MESSAGES.year(CURRENT_YEAR),
      copies: MESSAGES.copies,
    });
  });

  it("US4-AS3 does not report the edited book's own ISBN as a duplicate", () => {
    expect(validate({ isbn: "9780134685991" }, "existing").ok).toBe(true);
  });

  it("US4-AS4 still rejects another book's ISBN while editing", () => {
    expect(errorsOf(validate({ isbn: "080442957X" }, "existing"))).toEqual({
      isbn: MESSAGES.isbnDuplicate,
    });
  });
});

describe("validateField", () => {
  const ctx = { books: [EXISTING], editingId: null, currentYear: CURRENT_YEAR };

  it("returns the message for one invalid field", () => {
    expect(validateField("copies", { ...VALID, copies: "0" }, ctx)).toBe(
      MESSAGES.copies,
    );
  });

  it("returns undefined for a valid field", () => {
    expect(validateField("title", VALID, ctx)).toBeUndefined();
  });
});

describe("MESSAGES", () => {
  it("use the exact copy from research R-07", () => {
    expect(MESSAGES).toMatchObject({
      title: "Enter a title.",
      author: "Enter an author.",
      isbnInvalid: "Enter a valid ISBN-10 or ISBN-13.",
      isbnDuplicate: "A book with this ISBN already exists.",
      copies: "Copies must be a whole number of 1 or more.",
    });
    expect(MESSAGES.year(2026)).toBe(
      "Enter a 4-digit year no later than 2026, or leave it empty.",
    );
  });
});
