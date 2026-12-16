import type { JSX } from "react";
import type { NamingNote } from "../../core/naming/notes";
import type { DragSource } from "../drag/dragSource";
import type { DragSourceEvents } from "../drag/useDragSource";
import { useDragSource } from "../drag/useDragSource";
import { Icon } from "../icons/Icon";
import { classNames } from "../style/classNames";
import { plural } from "../text/plural";

/** The handle a card is dragged by as `source`; the click ending a drag doesn't reach the card. */
function Grip({
  source,
  events,
}: {
  readonly source: DragSource;
  readonly events: DragSourceEvents;
}): JSX.Element {
  const drag = useDragSource(source, "grip", events);
  return (
    <span
      className="grip"
      title="Drag to reorder"
      onPointerDown={drag.onPointerDown}
      onClick={(ev) => {
        if (drag.dragged(ev)) ev.stopPropagation();
      }}
    >
      <Icon name="grip" />
    </span>
  );
}

/** The card's title: a button that shows or hides the card's settings, or with no `onToggle`, text. */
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
  readonly onToggle: (() => void) | undefined;
}): JSX.Element {
  const name = (
    <span>
      {label} <span className="code">{code}</span>
    </span>
  );
  if (onToggle === undefined) return <h3 className="title">{name}</h3>;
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
        {name}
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
 * A card's head: the grip it is dragged by as `source`, telling `drag` when a drag starts and ends,
 * its number, its title, which shows or hides the settings when the card has an `onToggle`, and
 * the ⓘ for its `quiet` notes when it has any.
 */
export function CardHead({
  k,
  label,
  code,
  bodyId,
  collapsed,
  onToggle,
  source,
  drag,
  quiet,
  quietOpen,
  onQuiet,
}: {
  readonly k: number;
  readonly label: string;
  readonly code: string;
  readonly bodyId: string;
  readonly collapsed: boolean;
  readonly onToggle: (() => void) | undefined;
  readonly source: DragSource;
  readonly drag: DragSourceEvents;
  readonly quiet: ReadonlyArray<NamingNote>;
  readonly quietOpen: boolean;
  readonly onQuiet: () => void;
}): JSX.Element {
  return (
    <div className="head">
      <Grip source={source} events={drag} />
      <span className="num">{cardNumber(k)}</span>
      <CardTitle
        label={label}
        code={code}
        bodyId={bodyId}
        collapsed={collapsed}
        onToggle={onToggle}
      />
      {quiet.length > 0 && <QuietNotes quiet={quiet} open={quietOpen} onToggle={onQuiet} />}
    </div>
  );
}

/** Element `k`'s number on its card, two digits from 01. */
export function cardNumber(k: number): string {
  return String(k + 1).padStart(2, "0");
}
