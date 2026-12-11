import type { Dispatch } from "react";
import type { JSX } from "react";
import type { ReactNode } from "react";
import { useState } from "react";
import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { Side } from "../../core/sides";
import type { ShapeModifier } from "../../core/element";
import { allowedModifiers } from "../../core/element";
import { isCitable } from "../../core/element";
import type { NamingNote } from "../../core/naming/whelan";
import { paramSpecs } from "../../core/params";
import type { DesignerAction } from "../state/designer";
import { cardBrief } from "./cardBrief";
import { MODIFIER_LABELS } from "./modifierLabels";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";
import { storedValue } from "./sliderValue";
import { leftElement } from "../drag";
import { GripIcon } from "../GripIcon";
import { plural } from "../plural";

type NoteLevel = NamingNote["level"];

const MARK: Readonly<Record<NoteLevel, string>> = { warn: "!", info: "i" };

/** Where the pointer holds a dragged card, in pixels right of and below its top left corner. */
const DRAG_IMAGE_HOLD = 16;

/** Where a card sits in a drag over the list. */
export interface CardDragState {
  readonly over: boolean;
  readonly dragging: boolean;
}

function isModifier(v: string): v is ShapeModifier {
  return v === "" || v === "back" || v === "lying" || v === "soft";
}

function IconButton({
  label,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}): JSX.Element {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
} as const;

/**
 * One element of the sequence: its notes, sliders and modifiers. Warnings and
 * notes with a fix show in the card; other naming notes sit behind an ⓘ beside the title, shown on
 * hover or when it is clicked. The innermost element's step reads as a depth below the board
 * face, or on a two-sided profile as raised or dropped from the center element.
 */
export function ElementCard({
  e,
  side,
  twoSided,
  k,
  count,
  label,
  code,
  notes,
  selected,
  collapsed,
  onToggle,
  dragState,
  dispatch,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}: {
  e: ProfileElement;
  side: Side;
  twoSided: boolean;
  k: number;
  count: number;
  label: string;
  code: string;
  notes: ReadonlyArray<NamingNote>;
  selected: boolean;
  collapsed: boolean;
  onToggle: () => void;
  dragState: CardDragState;
  dispatch: Dispatch<DesignerAction>;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragLeave: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}): JSX.Element {
  const update = (patch: ElementPatch): void => {
    dispatch({ type: "update", id: e.id, patch });
  };
  const mods = allowedModifiers(e.type);
  const faceBound = k === 0 && !twoSided;
  const classes = ["card"];
  if (selected) classes.push("selected");
  if (dragState.over) classes.push("over");
  if (dragState.dragging) classes.push("dragging");
  const num = String(k + 1).padStart(2, "0");
  const [quietOpen, setQuietOpen] = useState(false);
  const loud = notes.filter((n) => n.level === "warn" || n.fix !== undefined);
  const quiet = notes.filter((n) => !loud.includes(n));
  const listed = quietOpen ? [...loud, ...quiet] : loud;
  const worst: NoteLevel = loud.some((n) => n.level === "warn") ? "warn" : "info";
  const bodyId = `card-body-${e.id}`;

  return (
    <article
      className={classes.join(" ")}
      aria-label={`${num} ${label} ${code}`}
      aria-current={selected ? "true" : undefined}
      onClick={() => {
        dispatch({ type: "select", id: e.id });
      }}
      onFocus={() => {
        dispatch({ type: "select", id: e.id });
      }}
      onDragOver={(ev) => {
        ev.preventDefault();
        onDragOver();
      }}
      onDragLeave={(ev) => {
        if (leftElement(ev)) onDragLeave();
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onDrop();
      }}
      onDragEnd={onDragEnd}
    >
      <div className="head">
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
            onDragStart();
          }}
        >
          <GripIcon />
        </span>
        <span className="num">{num}</span>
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
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d={collapsed ? "M4 2l4 4-4 4" : "M2 4l4 4 4-4"}
                {...STROKE}
                strokeLinejoin="round"
              />
            </svg>
            <span>
              {label} <span className="code">{code}</span>
            </span>
          </button>
        </h3>
        {quiet.length > 0 && (
          <button
            type="button"
            className={quietOpen ? "note-icon on" : "note-icon"}
            aria-expanded={quietOpen}
            aria-label={`${quietOpen ? "Hide" : "Show"} ${plural(quiet.length, "naming note")}`}
            title={quiet.map((n) => n.text).join("\n\n")}
            onClick={(ev) => {
              ev.stopPropagation();
              setQuietOpen(!quietOpen);
            }}
          >
            i
          </button>
        )}
        <IconButton
          label="Move toward the inner side"
          disabled={k === 0}
          onClick={() => {
            dispatch({ type: "move", side, from: k, to: k - 1 });
          }}
        >
          <path d="M3 9l4-4 4 4" {...STROKE} strokeLinejoin="round" />
        </IconButton>
        <IconButton
          label="Move toward the board edge"
          disabled={k === count - 1}
          onClick={() => {
            dispatch({ type: "move", side, from: k, to: k + 2 });
          }}
        >
          <path d="M3 5l4 4 4-4" {...STROKE} strokeLinejoin="round" />
        </IconButton>
        <IconButton
          label="Duplicate"
          onClick={() => {
            dispatch({ type: "duplicate", side, index: k });
          }}
        >
          <path d="M5 5h6v6H5zM3 9V3h6" {...STROKE} strokeWidth={1.5} strokeLinejoin="round" />
        </IconButton>
        <IconButton
          label="Remove"
          onClick={() => {
            dispatch({ type: "remove", id: e.id });
          }}
        >
          <path d="M4 4l6 6M10 4l-6 6" {...STROKE} />
        </IconButton>
      </div>
      {collapsed ? (
        <p className="brief">
          {cardBrief(e, { innermost: faceBound })}
          {loud.length > 0 && (
            <span className={`brief-notes level-${worst}`}>
              {" "}
              · {MARK[worst]} {plural(loud.length, "note")}
            </span>
          )}
        </p>
      ) : (
        <div className="body" id={bodyId}>
          {listed.length > 0 && (
            <ul className="notes">
              {listed.map((n) => {
                const fix = n.fix;
                return (
                  <li key={n.text} className={`note level-${n.level}`}>
                    <span className="mark" aria-hidden="true">
                      {MARK[n.level]}
                    </span>
                    <span className="text">{n.text}</span>
                    {fix !== undefined && (
                      <button
                        type="button"
                        className="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          update(fix.patch);
                        }}
                      >
                        {fix.label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {paramSpecs(e, { innermost: faceBound }).map((s) => {
            const value = sliderValue(s, e[s.key]);
            const id = `p${e.id}${s.key}`;
            return (
              <div key={s.key} className="param">
                <label htmlFor={id}>{s.label}</label>
                <input
                  id={id}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={value}
                  onPointerDown={() => {
                    dispatch({ type: "checkpoint" });
                  }}
                  onChange={(ev) => {
                    update({ [s.key]: storedValue(s, Number(ev.target.value)) });
                  }}
                />
                <output htmlFor={id}>{sliderText(s, value)}</output>
              </div>
            );
          })}
          {(mods.length > 0 || e.type === "astragal" || isCitable(e.type)) && (
            <div className="extras">
              {mods.length > 0 && (
                <label>
                  Modifier
                  <select
                    value={e.mod}
                    onChange={(ev) => {
                      if (isModifier(ev.target.value)) update({ mod: ev.target.value });
                    }}
                  >
                    <option value="">none</option>
                    {mods.map((m) => (
                      <option key={m} value={m}>
                        {MODIFIER_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {e.type === "astragal" && (
                <label>
                  <input
                    type="checkbox"
                    checked={e.innerFillet}
                    onChange={(ev) => {
                      update({ innerFillet: ev.target.checked });
                    }}
                  />
                  Inner fillet
                </label>
              )}
              {isCitable(e.type) && (
                <label>
                  <input
                    type="checkbox"
                    checked={e.cite}
                    onChange={(ev) => {
                      update({ cite: ev.target.checked });
                    }}
                  />
                  Cite in name
                </label>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
