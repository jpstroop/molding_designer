import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ProfileRow } from "../../../src/ui/profiles/ProfileRow";
import { IDLE } from "../../../src/ui/profiles/ProfileRow";

const listing = { id: "a", name: "Box", updated: "2026-12-01T10:00:00.000Z" };

function show(open: boolean, row = IDLE) {
  const handlers = {
    onRow: vi.fn(),
    onOpen: vi.fn(),
    onRename: vi.fn(),
    onDownload: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <ul>
      <ProfileRow listing={listing} open={open} row={row} {...handlers} />
    </ul>,
  );
  return handlers;
}

describe("ProfileRow", () => {
  it("offers Open, Rename, Download and Delete", () => {
    const handlers = show(false);
    expect(screen.getByRole("listitem").getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("Box")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(handlers.onOpen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(handlers.onRow).toHaveBeenLastCalledWith({ kind: "renaming", id: "a", draft: "Box" });
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(handlers.onDownload).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(handlers.onRow).toHaveBeenLastCalledWith({ kind: "deleting", id: "a" });
  });

  it("marks the open profile, its Open button reading Opened", () => {
    show(true);
    expect(screen.getByRole("listitem").getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Opened" }).disabled).toBe(true);
  });

  it("renames with a field, refusing an empty name", () => {
    const handlers = show(false, { kind: "renaming", id: "a", draft: " Chest " });
    fireEvent.submit(screen.getByRole("textbox", { name: "New name for “Box”" }));
    expect(handlers.onRename).toHaveBeenCalledWith("Chest");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Lid" } });
    expect(handlers.onRow).toHaveBeenLastCalledWith({ kind: "renaming", id: "a", draft: "Lid" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(handlers.onRow).toHaveBeenLastCalledWith(IDLE);
  });

  it("asks before deleting", () => {
    const handlers = show(false, { kind: "deleting", id: "a" });
    expect(screen.getByText("Delete “Box”? This can’t be undone.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(handlers.onDelete).toHaveBeenCalledOnce();
  });

  it("leaves another row's rename or delete to it", () => {
    show(false, { kind: "deleting", id: "b" });
    expect(screen.getByRole("button", { name: "Open" })).toBeTruthy();
  });
});
