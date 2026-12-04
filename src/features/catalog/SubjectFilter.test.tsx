import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SubjectOption } from "../../catalog/catalog";
import { SubjectFilter } from "./SubjectFilter";

const OPTIONS: SubjectOption[] = [
  { key: "agile software development", label: "Agile software development", count: 1 },
  { key: "programming", label: "Programming", count: 2 },
  { key: "software engineering", label: "Software engineering", count: 3 },
];

function renderFilter(selected: readonly string[] = []) {
  const onChange = vi.fn<(selected: readonly string[]) => void>();
  const view = render(
    <SubjectFilter options={OPTIONS} selected={selected} onChange={onChange} />,
  );
  return { onChange, view };
}

function summary(): HTMLElement {
  const element = document.querySelector("summary");
  if (element === null) {
    throw new Error("no <summary>");
  }
  return element;
}

function details(): HTMLDetailsElement {
  const element = summary().closest("details");
  if (element === null) {
    throw new Error("no <details>");
  }
  return element;
}

describe("SubjectFilter", () => {
  it('AS1 renders one checkbox per option labelled "label (count)"', () => {
    renderFilter();

    const boxes = screen.getAllByRole("checkbox", { hidden: true });
    expect(boxes).toHaveLength(3);
    expect(
      boxes.map((box) => box.closest("label")?.textContent),
    ).toEqual([
      "Agile software development (1)",
      "Programming (2)",
      "Software engineering (3)",
    ]);
    expect(
      screen.getByRole("checkbox", { name: "Programming (2)", hidden: true }),
    ).not.toBeChecked();
  });

  it('the summary is named "Subject" and the panel starts closed, opening on click', () => {
    renderFilter();

    expect(summary()).toHaveTextContent(/^Subject$/);
    expect(details().open).toBe(false);
    fireEvent.click(summary());
    expect(details().open).toBe(true);
  });

  it('groups the checkboxes under the accessible name "Filter by subject"', () => {
    renderFilter();
    details().open = true;

    expect(
      screen.getByRole("group", { name: "Filter by subject" }),
    ).toBeInTheDocument();
  });

  it("checking a subject calls onChange with its key added, in option order", () => {
    const { onChange } = renderFilter(["software engineering"]);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Agile software development (1)", hidden: true }),
    );

    expect(onChange).toHaveBeenCalledWith([
      "agile software development",
      "software engineering",
    ]);
  });

  it("unchecking a subject calls onChange with its key removed", () => {
    const { onChange } = renderFilter(["programming", "software engineering"]);

    const box = screen.getByRole("checkbox", { name: "Programming (2)", hidden: true });
    expect(box).toBeChecked();
    fireEvent.click(box);

    expect(onChange).toHaveBeenCalledWith(["software engineering"]);
  });

  it("shows the selected count in the summary only when something is selected", () => {
    const { view, onChange } = renderFilter();
    expect(summary()).not.toHaveTextContent("selected");

    view.rerender(
      <SubjectFilter
        options={OPTIONS}
        selected={["programming", "software engineering"]}
        onChange={onChange}
      />,
    );

    expect(summary()).toHaveTextContent("Subject · 2 selected");
  });

  it("renders Clear subjects only when something is selected", () => {
    const { view, onChange } = renderFilter();
    expect(
      screen.queryByRole("button", { name: "Clear subjects", hidden: true }),
    ).not.toBeInTheDocument();

    view.rerender(
      <SubjectFilter options={OPTIONS} selected={["programming"]} onChange={onChange} />,
    );

    expect(
      screen.getByRole("button", { name: "Clear subjects", hidden: true }),
    ).toBeInTheDocument();
  });

  it("AS3 Clear subjects empties the selection", () => {
    const { onChange } = renderFilter(["programming"]);

    fireEvent.click(screen.getByRole("button", { name: "Clear subjects", hidden: true }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("AS10 Clear subjects moves focus to the summary", () => {
    const { onChange } = renderFilter(["programming"]);
    details().open = true;

    fireEvent.click(screen.getByRole("button", { name: "Clear subjects" }));

    expect(onChange).toHaveBeenCalledWith([]);
    expect(summary()).toHaveFocus();
  });
});
