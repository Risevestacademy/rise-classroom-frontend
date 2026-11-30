import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SearchField } from "@/components/ui/search-field";

function Field({ onKeyDown }: { onKeyDown?: React.KeyboardEventHandler }) {
  const [value, setValue] = React.useState("");
  return (
    <SearchField
      value={value}
      onValueChange={setValue}
      placeholder="Search by name or email"
      onKeyDown={onKeyDown}
    />
  );
}

describe("SearchField", () => {
  it("shows its own clear button only once something is typed", async () => {
    const user = userEvent.setup();
    render(<Field />);
    const input = screen.getByRole("searchbox", { name: "Search by name or email" });

    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
    await user.type(input, "ada");
    await user.click(screen.getByRole("button", { name: "Clear search" }));

    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  });

  it("clears on Escape without passing that Escape on", async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => event.defaultPrevented);
    render(<Field onKeyDown={onKeyDown} />);
    const input = screen.getByRole("searchbox");

    await user.type(input, "ada{Escape}");
    expect(input).toHaveValue("");
    expect(onKeyDown).toHaveLastReturnedWith(true);

    await user.keyboard("{Escape}");
    expect(onKeyDown).toHaveLastReturnedWith(false);
  });
});
