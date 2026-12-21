import { act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ABOUT_SECTIONS } from "../../../src/ui/about/aboutSection";
import type { ViewRoute } from "../../../src/ui/route/viewRoute";
import { DESIGNER } from "../../../src/ui/route/viewRoute";
import { goTo } from "../../../src/ui/route/viewRoute";
import { hashOf } from "../../../src/ui/route/viewRoute";
import { leaveView } from "../../../src/ui/route/viewRoute";
import { routeOf } from "../../../src/ui/route/viewRoute";
import { takeOpener } from "../../../src/ui/route/viewRoute";
import { useViewRoute } from "../../../src/ui/route/viewRoute";

const HELP: ViewRoute = { view: "help" };

describe("routeOf and hashOf", () => {
  it("name Help, the About page's start and each of its sections by a hash of their own", () => {
    expect(hashOf(DESIGNER)).toBe("");
    expect(hashOf(HELP)).toBe("#help");
    expect(hashOf({ view: "about", section: "intro" })).toBe("#about");
    expect(hashOf({ view: "about", section: "wall" })).toBe("#about-wall");
    const routes: ReadonlyArray<ViewRoute> = [
      DESIGNER,
      HELP,
      ...ABOUT_SECTIONS.map((section) => ({ view: "about", section }) as const),
    ];
    for (const route of routes) expect(routeOf(hashOf(route))).toEqual(route);
  });

  it("read the start's own section, and leave any other hash to the designer", () => {
    expect(routeOf("#about-intro")).toEqual({ view: "about", section: "intro" });
    for (const hash of ["", "#", "#naming-note", "#about-nothing", "#helpful", "#About"]) {
      expect(routeOf(hash)).toBe(DESIGNER);
    }
  });
});

describe("goTo and leaveView", () => {
  it("add a history entry from the designer, replace it between views, and go back through it", async () => {
    const start = window.history.length;
    const { result } = renderHook(() => useViewRoute());
    expect(result.current).toEqual(DESIGNER);
    act(() => {
      goTo(HELP);
    });
    expect(result.current).toEqual(HELP);
    expect(window.history.length).toBe(start + 1);
    act(() => {
      goTo({ view: "about", section: "wall" });
    });
    expect(window.location.hash).toBe("#about-wall");
    expect(result.current).toEqual({ view: "about", section: "wall" });
    expect(window.history.length).toBe(start + 1);
    const popped: Array<unknown> = [];
    const onPop = (ev: PopStateEvent): void => {
      popped.push(ev.state);
    };
    window.addEventListener("popstate", onPop);
    act(() => {
      leaveView();
    });
    await waitFor(() => {
      expect(result.current).toEqual(DESIGNER);
    });
    window.removeEventListener("popstate", onPop);
    expect(popped).toEqual([null]);
    expect(window.history.state).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("take the view out of the address for a page loaded on one", () => {
    window.history.replaceState(null, "", "/?x=1#about-sources");
    const start = window.history.length;
    const { result } = renderHook(() => useViewRoute());
    expect(result.current).toEqual({ view: "about", section: "sources" });
    act(() => {
      leaveView();
    });
    expect(result.current).toEqual(DESIGNER);
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe(
      "/?x=1",
    );
    expect(window.history.length).toBe(start);
  });

  it("follow the address when it changes by itself", () => {
    const { result } = renderHook(() => useViewRoute());
    act(() => {
      window.history.replaceState(null, "", "/#help");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(result.current).toEqual(HELP);
  });
});

describe("takeOpener", () => {
  it("gives the control a view was opened from when it is named, over the focused one", () => {
    const named = document.createElement("button");
    document.body.append(named);
    goTo(HELP, named);
    expect(takeOpener()).toBe(named);
    named.remove();
  });

  it("gives the control focused when a view was opened from the designer, once", () => {
    const button = document.createElement("button");
    document.body.append(button);
    button.focus();
    goTo(HELP);
    goTo({ view: "about", section: "intro" });
    expect(takeOpener()).toBe(button);
    expect(takeOpener()).toBeUndefined();
    button.remove();
  });

  it("gives nothing for a control no longer on the page or one that isn't HTML, and the page for nothing focused", () => {
    const button = document.createElement("button");
    document.body.append(button);
    button.focus();
    goTo(HELP);
    button.remove();
    expect(takeOpener()).toBeUndefined();
    window.history.replaceState(null, "", "/");
    button.blur();
    goTo(HELP);
    expect(takeOpener()).toBe(document.body);
    window.history.replaceState(null, "", "/");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("tabindex", "0");
    document.body.append(svg);
    svg.focus();
    expect(document.activeElement).toBe(svg);
    goTo(HELP);
    expect(takeOpener()).toBeUndefined();
    svg.remove();
  });
});
