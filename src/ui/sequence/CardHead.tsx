import type { JSX } from "react";
import type { ReactNode } from "react";
import type { NamingNote } from "../../core/naming/notes";
import { Icon } from "../icons/Icon";
import { classNames } from "../style/classNames";
import { plural } from "../text/plural";

/** Where the pointer holds a dragged card, in pixels right of and below its top left corner. */
const DRAG_IMAGE_HOLD = 16;

/** The handle a card is dragged by, carrying its index in the list. */
function Grip({ k, onStart }: { readonly k: number; readonly onStart: () => void }): JSX.Element {
  return (
    <span
      className="grip"
      title="Drag to reorder"
      draggable
      onDragStart={(ev) => {
        ev.dataTransfer.setData("text/plain", `sequence:${k}`);
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setDragImage(
          ev.currentTarget.closest("article") ?? ev.currentTarget,
          DRAG_IMAGE_HOLD,
          DRAG_IMAGE_HOLD,
        );
        onStart();
      }}
    >
      <Icon name="grip" />
    </span>
  );
}

/** The card's title, a button that shows or hides the card's settings. */
function CardTitle({
  label,
  code,
  bodyId,
  collapsed,
  onToggle,
}: {
  readonly label: string;
  readonly code: string;
  readonly bodyId: string;
  readonly collapsed: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  return (
    <h3 className="title">
      <button
        type="button"
        className="toggle"
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        title={collapsed ? "Show this element's settings" : "Hide this element's settings"}
        onClick={(ev) => {
          ev.stopPropagation();
          onToggle();
        }}
      >
        <Icon name={collapsed ? "expand" : "collapse"} />
        <span>
          {label} <span className="code">{code}</span>
        </span>
      </button>
    </h3>
  );
}

/** The ⓘ beside the title that shows or hides the quiet notes; their text is its tooltip. */
function QuietNotes({
  quiet,
  open,
  onToggle,
}: {
  readonly quiet: ReadonlyArray<NamingNote>;
  readonly open: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      className={classNames("note-icon", open && "on")}
      aria-expanded={open}
      aria-label={`${open ? "Hide" : "Show"} ${plural(quiet.length, "naming note")}`}
      title={quiet.map((n) => n.text).join("\n\n")}
      onClick={(ev) => {
        ev.stopPropagation();
        onToggle();
      }}
    >
      i
    </button>
  );
}

/**
 * A card's head: the grip it is dragged by, its number, its title, which shows or hides the
 * settings, the ⓘ for its `quiet` notes when it has any, and its `children`, the card's actions.
 */
export function CardHead({
  k,
  label,
  code,
  bodyId,
  collapsed,
  onToggle,
  onDragStart,
  quiet,
  quietOpen,
  onQuiet,
  children,
}: {
  readonly k: number;
  readonly label: string;
  readonly code: string;
  readonly bodyId: string;
  readonly collapsed: boolean;
  readonly onToggle: () => void;
  readonly onDragStart: () => void;
  readonly quiet: ReadonlyArray<NamingNote>;
  readonly quietOpen: boolean;
  readonly onQuiet: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="head">
      <Grip k={k} onStart={onDragStart} />
      <span className="num">{cardNumber(k)}</span>
      <CardTitle
        label={label}
        code={code}
        bodyId={bodyId}
        collapsed={collapsed}
        onToggle={onToggle}
      />
      {quiet.length > 0 && <QuietNotes quiet={quiet} open={quietOpen} onToggle={onQuiet} />}
      {children}
    </div>
  );
}

/** Element `k`'s number on its card, two digits from 01. */
export function cardNumber(k: number): string {
  return String(k + 1).padStart(2, "0");
}
