import { describe, expect, it } from "vitest";
import { isValidIsbn, isValidIsbn10, isValidIsbn13, normalizeIsbn } from "./isbn";

describe("normalizeIsbn", () => {
  it("removes hyphens and spaces", () => {
    expect(normalizeIsbn("978-0-13-468599-1")).toBe("9780134685991");
    expect(normalizeIsbn("978 0 13 468599 1")).toBe("9780134685991");
  });

  it("uppercases a trailing x", () => {
    expect(normalizeIsbn("0-8044-2957-x")).toBe("080442957X");
  });

  it("treats differently formatted forms of one ISBN as equal", () => {
    expect(normalizeIsbn("978-0-13-468599-1")).toBe(
      normalizeIsbn("9780134685991"),
    );
  });
});

describe("isValidIsbn", () => {
  it.each([
    ["978-0-13-468599-1"],
    ["9780134685991"],
    ["978 0 13 468599 1"],
    ["0-201-63361-2"],
    ["080442957X"],
    ["080442957x"],
  ])("accepts %s", (isbn) => {
    expect(isValidIsbn(isbn)).toBe(true);
  });

  it.each([
    ["9780134685992", "wrong ISBN-13 check digit"],
    ["0201633613", "wrong ISBN-10 check digit"],
    ["123", "too short"],
    ["", "empty"],
    ["   ", "only spaces"],
    ["97801346859910", "14 digits"],
    ["X201633612", "X not in the last position"],
    ["978013468599X", "X in an ISBN-13"],
    ["97801346a5991", "letters"],
  ])("rejects %s (%s)", (isbn) => {
    expect(isValidIsbn(isbn)).toBe(false);
  });
});

describe("isValidIsbn13 (research R-04)", () => {
  it("accepts a normalised ISBN-13 with a correct check digit", () => {
    expect(isValidIsbn13("9780201485677")).toBe(true);
  });

  it.each([
    ["9780201485678", "bad check digit"],
    ["0201485672", "a valid ISBN-10"],
    ["978020148567", "12 digits"],
    ["97802014856770", "14 digits"],
    ["978-0-201-48567-7", "not normalised"],
  ])("rejects %s (%s)", (isbn) => {
    expect(isValidIsbn13(isbn)).toBe(false);
  });
});

describe("isValidIsbn10 (research R-04)", () => {
  it.each([["0201485672"], ["080442957X"]])("accepts %s", (isbn) => {
    expect(isValidIsbn10(isbn)).toBe(true);
  });

  it.each([
    ["0201485673", "bad check digit"],
    ["9780201485677", "a valid ISBN-13"],
    ["020148567", "9 digits"],
    ["02014856722", "11 digits"],
  ])("rejects %s (%s)", (isbn) => {
    expect(isValidIsbn10(isbn)).toBe(false);
  });
});
