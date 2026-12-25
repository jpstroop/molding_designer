import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { App } from "../../src/ui/App";
import { header } from "../support/app";
import { keep } from "../support/app";
import { name } from "../support/app";
import { profileText } from "../support/app";
import { ready } from "../support/app";
import { SAMPLE_NAME } from "../support/app";
import { tools } from "../support/app";

describe("App reading files", () => {
  async function pick(label: string, file: string, text: string): Promise<void> {
    fireEvent.click(tools().getByRole("button", { name: "Open" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Open profile" }));
    fireEvent.change(dialog.getByLabelText(label), {
      target: { files: [new File([text], file, { type: "application/json" })] },
    });
  }

  async function problem(): Promise<string> {
    const alerts = await screen.findAllByRole("alert");
    return alerts.map((a) => a.textContent).join(" ");
  }

  it("shows a file that isn't JSON as a problem", async () => {
    await ready();
    await pick("Open file…", "bad.json", "{ not json");
    expect(await problem()).toMatch(/Could not open bad\.json: That is not valid JSON/);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("shows a field of the wrong type as a problem", async () => {
    await ready();
    const text = JSON.stringify({
      format: "molding-profile",
      version: 3,
      elements: [{ type: "cove", width: "wide" }],
    });
    await pick("Open file…", "wrong.json", text);
    expect(await problem()).toMatch(/Could not open wrong\.json: Element 1: "width"/);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("shows a backup that isn't an object as a problem", async () => {
    await ready();
    await pick("Restore…", "list.json", "[]");
    expect(await problem()).toMatch(
      /Could not restore list\.json: A backup should be a JSON object/,
    );
  });

  it("starts afresh when the profile open last time can't be read", async () => {
    await keep("Broken", "{");
    await ready();
    expect(name()).toBe(SAMPLE_NAME);
    expect(await within(header()).findByRole("button", { name: "Rename Untitled" })).toBeTruthy();
  });
});

describe("App on the first load of a visit", () => {
  const ASKS = "Open a saved profile?";

  async function savedEarlier(saved: string, text: string): Promise<void> {
    await keep(saved, text);
    window.sessionStorage.clear();
  }

  async function reload(unmount: () => void): Promise<void> {
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
  }

  it("starts with the sample and asks nothing when no profile is saved, nor on reloading", async () => {
    const { unmount } = render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    expect(name()).toBe(SAMPLE_NAME);
    await reload(unmount);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("asks over the sample, not the profile open last time, and opens the one chosen", async () => {
    await savedEarlier("Quirked", profileText(["quirk", "ogee"]));
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    const dialog = within(await screen.findByRole("dialog", { name: ASKS }));
    expect(name()).toBe(SAMPLE_NAME);
    expect(within(header()).getByRole("button", { name: "Rename Untitled" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Open “Quirked”" }));
    expect(await within(header()).findByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    await reload(unmount);
    expect(await within(header()).findByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
  });

  it("keeps the sample when asked, and a reload in the same visit keeps it without asking", async () => {
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    const dialog = within(await screen.findByRole("dialog", { name: ASKS }));
    fireEvent.click(dialog.getByRole("button", { name: "Start with the sample" }));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    await reload(unmount);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    expect(name()).toBe(SAMPLE_NAME);
    expect(within(header()).getByRole("button", { name: "Rename Untitled" })).toBeTruthy();
  });

  it("asks again on a new visit", async () => {
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    await screen.findByRole("dialog", { name: ASKS });
    unmount();
    window.sessionStorage.clear();
    render(<App />);
    expect(await screen.findByRole("dialog", { name: ASKS })).toBeTruthy();
  });
});
