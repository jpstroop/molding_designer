import type { Dispatch } from "react";
import type { JSX } from "react";
import type { ReactNode } from "react";
import type { ElementCheck } from "../../core/cutcheck/assess";
import { snapPatch } from "../../core/cutcheck/snap";
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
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

type NoteLevel = "ok" | "warn" | "err" | "info";

const MARK: Readonly<Record<NoteLevel, string>> = { ok: "✓", warn: "!", err: "✕", info: "i" };
const RANK: Readonly<Record<NoteLevel, number>> = { ok: 0, info: 1, warn: 2, err: 3 };

interface CardNote {
  readonly tag: "Naming" | "Cut";
  readonly level: NoteLevel;
  readonly text: string;
  readonly fix: { readonly label: string; readonly patch: ElementPatch } | undefined;
}

/** Where a card sits in a drag over the list. */
export interface CardDragState {
  readonly over: boolean;
  readonly dragging: boolean;
}

function cardNotes(
  e: Element,
  naming: ReadonlyArray<NamingNote>,
  cut: ElementCheck | undefined,
): ReadonlyArray<CardNote> {
  const out: Array<CardNote> = naming.map((n) => ({
    tag: "Naming",
    level: n.level,
    text: n.text,
    fix: n.fix,
  }));
  for (const n of cut?.notes ?? []) {
    const patch = n.snap === undefined ? undefined : snapPatch(e, n.snap.r);
    out.push({
      tag: "Cut",
      level: n.level,
      text: n.text,
      fix: patch === undefined || n.snap === undefined ? undefined : { label: n.snap.label, patch },
    });
  }
  return out;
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
  stroke: "#16202A",
  strokeWidth: 1.75,
  strokeLinecap: "round",
} as const;

/** One element of the sequence: its notes, sliders and modifiers. */
export function ElementCard({
  e,
  k,
  count,
  label,
  code,
  naming,
  cut,
  selected,
  collapsed,
  onToggle,
  dragState,
  dispatch,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  e: Element;
  k: number;
  count: number;
  label: string;
  code: string;
  naming: ReadonlyArray<NamingNote>;
  cut: ElementCheck | undefined;
  selected: boolean;
  collapsed: boolean;
  onToggle: () => void;
  dragState: CardDragState;
  dispatch: Dispatch<DesignerAction>;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}): JSX.Element {
  const update = (patch: ElementPatch): void => {
    dispatch({ type: "update", id: e.id, patch });
  };
  const notes = cardNotes(e, naming, cut);
  const mods = allowedModifiers(e.type);
  const level = cut?.level ?? "ok";
  const classes = ["card"];
  if (level !== "ok") classes.push(level);
  if (selected) classes.push("selected");
  if (dragState.over) classes.push("over");
  if (dragState.dragging) classes.push("dragging");
  const num = String(k + 1).padStart(2, "0");
  const worst = notes.reduce<NoteLevel>((w, n) => (RANK[n.level] > RANK[w] ? n.level : w), "ok");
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
              16,
              16,
            );
            onDragStart();
          }}
        >
          <svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true">
            <path
              d="M4 4h.01M10 4h.01M4 10h.01M10 10h.01M4 16h.01M10 16h.01"
              fill="none"
              stroke="#7A8596"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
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
        <IconButton
          label="Move toward the inner side"
          disabled={k === 0}
          onClick={() => {
            dispatch({ type: "move", from: k, to: k - 1 });
          }}
        >
          <path d="M3 9l4-4 4 4" {...STROKE} strokeLinejoin="round" />
        </IconButton>
        <IconButton
          label="Move toward the board edge"
          disabled={k === count - 1}
          onClick={() => {
            dispatch({ type: "move", from: k, to: k + 2 });
          }}
        >
          <path d="M3 5l4 4 4-4" {...STROKE} strokeLinejoin="round" />
        </IconButton>
        <IconButton
          label="Duplicate"
          onClick={() => {
            dispatch({ type: "duplicate", index: k });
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
          {cardBrief(e, k === 0)}
          {notes.length > 0 && (
            <span className={`brief-notes level-${worst}`}>
              {" "}
              · {MARK[worst]} {notes.length} note{notes.length === 1 ? "" : "s"}
            </span>
          )}
        </p>
      ) : (
        <div className="body" id={bodyId}>
          {notes.length > 0 && (
            <ul className="notes">
              {notes.map((n) => {
                const fix = n.fix;
                return (
                  <li key={`${n.tag} ${n.text}`} className={`note level-${n.level}`}>
                    <span className="mark" aria-hidden="true">
                      {MARK[n.level]}
                    </span>
                    <span className="tag">{n.tag}</span>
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
          {paramSpecs(e, k === 0).map((s) => {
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
                    checked={e.fi}
                    onChange={(ev) => {
                      update({ fi: ev.target.checked });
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
