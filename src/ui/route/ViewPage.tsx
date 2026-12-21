import type { JSX } from "react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { keptFromPage } from "../events/typingIn";
import type { ViewRoute } from "./viewRoute";
import { goTo } from "./viewRoute";
import { leaveView } from "./viewRoute";

/**
 * Moves the focus to the heading with this `id`, if it is shown, scrolled to the top of the page;
 * for a view's title, which stays put at the top, the whole view is scrolled to the top.
 */
export function focusHeading(id: string): void {
  const heading = document.getElementById(id);
  if (heading === null) return;
  heading.focus({ preventScroll: true });
  const title = heading.closest(".view-head") === null ? undefined : heading.closest(".view-page");
  (title ?? heading).scrollIntoView({ block: "start" });
}

/**
 * A view shown in place of the designer's workspace: a header with its `title` and Back, then its
 * content. Back, or Escape anywhere but in an open dialog or while typing, goes back to the
 * designer. The title's heading has the id `titleId`, for the view to move the focus to.
 */
export function ViewPage({
  titleId,
  title,
  className,
  children,
}: {
  readonly titleId: string;
  readonly title: string;
  readonly className: string;
  readonly children: ReactNode;
}): JSX.Element {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key === "Escape" && !keptFromPage(ev.target)) leaveView();
    };
    window.addEventListener("keydown", onKey);
    return (): void => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <section className={`dtaw-panel view-page ${className}`} aria-labelledby={titleId}>
      <header className="view-head">
        <h2 id={titleId} className="view-title" tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          className="dtaw-button"
          aria-label="Back to the designer"
          onClick={leaveView}
        >
          Back
        </button>
      </header>
      {children}
    </section>
  );
}

/**
 * A button named `label` that shows `route` in place of the workspace, calling any `onOpen` first.
 * Coming back moves the focus to the control `returnTo` gives, found before `onOpen`, for a button
 * that `onOpen` takes away; to the button itself without one, or when it gives none.
 */
export function ViewButton({
  route,
  label,
  onOpen,
  returnTo,
}: {
  readonly route: ViewRoute;
  readonly label: string;
  readonly onOpen?: (() => void) | undefined;
  readonly returnTo?: (() => Element | null) | undefined;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dtaw-button"
      onClick={(ev) => {
        const named = returnTo?.();
        const from = named instanceof HTMLElement ? named : ev.currentTarget;
        onOpen?.();
        goTo(route, from);
      }}
    >
      {label}
    </button>
  );
}
