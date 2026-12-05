import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { YearRange } from "../../catalog/types";
import { YearFilter } from "./YearFilter";

const OPTIONS = [1994, 2008, 2017, 2018, 2019];
const EMPTY: YearRange = { from: null, to: null, includeUnknown: false };

function renderFilter(value: YearRange = EMPTY) {
  const onChange = vi.fn<(next: YearRange) => void>();
  render(<YearFilter options={OPTIONS} value={value} onChange={onChange} />);
  return onChange;
}

function fromSelect(): HTMLSelectElement {
  return screen.getByLabelText("From", { exact: true });
}

function toSelect(): HTMLSelectElement {
  return screen.getByLabelText("To", { exact: true });
}

function unknownCheckbox(): HTMLInputElement {
  return screen.getByRole("checkbox", { name: "Include books with unknown year" });
}

function optionTexts(select: HTMLSelectElement): string[] {
  return within(select)
    .getAllByRole("option")
    .map((o) => o.textContent);
}

function disabledOptionTexts(select: HTMLSelectElement): string[] {
  return within(select)
    .getAllByRole("option")
    .filter((o) => (o as HTMLOptionElement).disabled)
    .map((o) => o.textContent);
}

describe("YearFilter", () => {
  it("AS1 From and To list Any then each year, with Any selected by default", () => {
    renderFilter();

    expect(screen.getByRole("group", { name: "Year" })).toBeInTheDocument();
    for (const select of [fromSelect(), toSelect()]) {
      expect(optionTexts(select)).toEqual(["Any", "1994", "2008", "2017", "2018", "2019"]);
      expect(select).toHaveValue("");
      expect(disabledOptionTexts(select)).toEqual([]);
    }
    expect(unknownCheckbox()).not.toBeChecked();
  });

  it("shows the selected years and checkbox state from value", () => {
    renderFilter({ from: 2008, to: 2017, includeUnknown: true });

    expect(fromSelect()).toHaveValue("2008");
    expect(toSelect()).toHaveValue("2017");
    expect(unknownCheckbox()).toBeChecked();
  });

  it("AS7 To options before From and From options after To are disabled", () => {
    renderFilter({ from: 2017, to: null, includeUnknown: false });
    expect(disabledOptionTexts(toSelect())).toEqual(["1994", "2008"]);
    expect(disabledOptionTexts(fromSelect())).toEqual([]);
  });

  it("AS7 From options after a set To are disabled, the selected year stays enabled", () => {
    renderFilter({ from: null, to: 2008, includeUnknown: false });
    expect(disabledOptionTexts(fromSelect())).toEqual(["2017", "2018", "2019"]);
    expect(disabledOptionTexts(toSelect())).toEqual([]);
  });

  it("choosing a From year calls onChange once with the whole range and a number", () => {
    const onChange = renderFilter({ from: null, to: 2018, includeUnknown: true });

    fireEvent.change(fromSelect(), { target: { value: "2008" } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ from: 2008, to: 2018, includeUnknown: true });
  });

  it("choosing a To year calls onChange once with the whole range and a number", () => {
    const onChange = renderFilter({ from: 2008, to: null, includeUnknown: false });

    fireEvent.change(toSelect(), { target: { value: "2017" } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ from: 2008, to: 2017, includeUnknown: false });
  });

  it("choosing Any clears that end", () => {
    const onChange = renderFilter({ from: 2008, to: 2017, includeUnknown: false });

    fireEvent.change(fromSelect(), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ from: null, to: 2017, includeUnknown: false });

    fireEvent.change(toSelect(), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ from: 2008, to: null, includeUnknown: false });
  });

  it("clicking the checkbox flips includeUnknown", () => {
    const onChange = renderFilter({ from: 2008, to: null, includeUnknown: false });

    fireEvent.click(unknownCheckbox());

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ from: 2008, to: null, includeUnknown: true });
  });

  it("AS13 controls are labelled and ordered From, To, checkbox", () => {
    renderFilter();
    const group = screen.getByRole("group", { name: "Year" });

    expect(within(group).getByText("From")).toBeVisible();
    expect(within(group).getByText("To")).toBeVisible();
    expect(within(group).getByText("Include books with unknown year")).toBeVisible();
    const controls = Array.from(group.querySelectorAll("select, input"));
    expect(controls).toEqual([fromSelect(), toSelect(), unknownCheckbox()]);
  });
});
