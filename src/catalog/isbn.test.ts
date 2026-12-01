import { describe, expect, it } from "vitest";
import { isValidIsbn, normalizeIsbn } from "./isbn";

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
