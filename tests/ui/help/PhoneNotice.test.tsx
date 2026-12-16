import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";
import { PHONE_NOTICE_KEY } from "../../../src/ui/help/PhoneNotice";
import { PHONE_NOTICE_SEEN } from "../../../src/ui/help/PhoneNotice";
import { PhoneNotice } from "../../../src/ui/help/PhoneNotice";
import { mediaQuery } from "../../support/mediaQuery";
import { required } from "../../support/queries";

const TEXT =
  "Most features work on a phone, but the molding designer works best on a laptop, desktop computer or tablet.";

afterEach(() => {
  vi.restoreAllMocks();
});

function notice(): HTMLDialogElement {
  return required(screen.getByRole("dialog", { name: TEXT }), HTMLDialogElement);
}

function shown(): boolean {
  return screen.queryByRole("dialog") !== null;
}

function stored(): string | null {
  return window.localStorage.getItem(PHONE_NOTICE_KEY);
}

describe("PhoneNotice", () => {
  it("never shows on a wider screen", () => {
    render(<PhoneNotice />);
    expect(shown()).toBe(false);
    expect(stored()).toBeNull();
  });

  it("opens over the designer on a phone's first visit, and OK closes it for good", () => {
    mediaQuery(PHONE_SCREEN, true);
    const { unmount } = render(<PhoneNotice />);
    expect(notice().open).toBe(true);
    expect(notice().textContent).toContain(TEXT);
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(shown()).toBe(false);
    expect(stored()).toBe(PHONE_NOTICE_SEEN);
    unmount();
    render(<PhoneNotice />);
    expect(shown()).toBe(false);
  });

  it("closes with Escape and remembers it", () => {
    mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    expect(fireEvent(notice(), new Event("cancel", { cancelable: true }))).toBe(false);
    expect(shown()).toBe(false);
    expect(stored()).toBe(PHONE_NOTICE_SEEN);
  });

  it("closes with a press outside it, but not with one on its text", () => {
    mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    fireEvent.click(screen.getByText(TEXT));
    expect(shown()).toBe(true);
    fireEvent.click(notice());
    expect(shown()).toBe(false);
    expect(stored()).toBe(PHONE_NOTICE_SEEN);
  });

  it("stays closed once closed on an earlier visit", () => {
    window.localStorage.setItem(PHONE_NOTICE_KEY, PHONE_NOTICE_SEEN);
    mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    expect(shown()).toBe(false);
  });

  it("shows when the stored value is anything other than its own", () => {
    window.localStorage.setItem(PHONE_NOTICE_KEY, "yes");
    mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    expect(shown()).toBe(true);
  });

  it("goes when the screen widens before it is closed, without remembering it", () => {
    const phone = mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    expect(shown()).toBe(true);
    act(() => {
      phone.change(false);
    });
    expect(shown()).toBe(false);
    expect(stored()).toBeNull();
    act(() => {
      phone.change(true);
    });
    expect(shown()).toBe(true);
  });

  it("shows and closes for this visit when storage is blocked", () => {
    const refused = new DOMException("The operation is insecure.", "SecurityError");
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw refused;
    });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw refused;
    });
    mediaQuery(PHONE_SCREEN, true);
    render(<PhoneNotice />);
    expect(shown()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(shown()).toBe(false);
  });

  it("lets through a storage failure that isn't a refusal", () => {
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("Disk broke.");
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mediaQuery(PHONE_SCREEN, true);
    expect(() => render(<PhoneNotice />)).toThrow(/Disk broke/);
  });
});
