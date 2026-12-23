import type { JSX } from "react";
import { useState } from "react";
import type { ProfileElement } from "../../core/element";
import type { ElementType } from "../../core/elementType";
import { TYPE_INFO } from "../../core/elementType";
import { specsBrief } from "../params/cardBrief";
import { centerSpecs } from "../params/sliders";
import { CENTER_ID } from "../../core/sides";
import { CENTER_TYPES } from "../../core/elementType";
import type { CenterPatch } from "../../core/sides";
import { isCenterType } from "../../core/elementType";
import type { CenterSource } from "../../core/sides";
import type { NamingNote } from "../../core/naming/notes";
import { toCenter } from "../../core/sides";
import { centerSource } from "../drag/dragSource";
import type { DragSource } from "../drag/dragSource";
import { useDropZone } from "../drag/dropZone";
import { useDesigner } from "../state/designerContext";
import { useSelect } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { MODIFIER_INFO } from "../../core/modifier";
import { ParamSlider } from "../params/ParamSlider";
import { classNames } from "../style/classNames";
import { NoteCount } from "./NoteList";
import { NoteList } from "./NoteList";

function CenterHead({
  type,
  onSet,
}: {
  readonly type: ElementType;
  readonly onSet: (patch: CenterPatch) => void;
}): JSX.Element {
  return (
    <div className="head">
      <h3 className="title">
        <label htmlFor="center-type">Element</label>
      </h3>
      <select
        id="center-type"
        value={type}
        onChange={(ev) => {
          if (isCenterType(ev.target.value)) onSet({ type: ev.target.value });
        }}
      >
        {CENTER_TYPES.map((t) => (
          <option key={t} value={t}>
            {TYPE_INFO[t].label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Whether a drop of `source` on `profile`'s center line can make it the center element. */
export function centerAccepts({ left, right }: ProfileSides): (source: CenterSource) => boolean {
  return (source) => toCenter(left, right, source) !== undefined;
}

/** The naming notes on `profile`'s center element, none when it has no center element. */
export function centerNotes(profile: ProfileSides): ReadonlyArray<NamingNote> {
  return describeProfile(profile).centerNaming?.notes.flat() ?? [];
}

/** A folded center card's name and one line of its sizes and how many notes it has. */
function CenterBrief({
  c,
  notes,
}: {
  readonly c: ProfileElement;
  readonly notes: ReadonlyArray<NamingNote>;
}): JSX.Element {
  const { label, code } = TYPE_INFO[c.type];
  return (
    <>
      <div className="head">
        <h3 className="title">
          <span>
            {label} <span className="code">{code}</span>
          </span>
        </h3>
      </div>
      <p className="brief">
        <span className="brief-sizes">{specsBrief(c, centerSpecs(c))}</span>
        <NoteCount loud={notes} />
      </p>
    </>
  );
}

/** The center card's settings: its type, one of the symmetric elements, its notes and sliders. */
function CenterSettings({
  c,
  notes,
  onSet,
}: {
  readonly c: ProfileElement;
  readonly notes: ReadonlyArray<NamingNote>;
  readonly onSet: (patch: CenterPatch) => void;
}): JSX.Element {
  const soft = TYPE_INFO[c.type].modifiers.includes("soft");
  return (
    <>
      <CenterHead type={c.type} onSet={onSet} />
      <div className="body">
        {notes.length > 0 && <NoteList notes={notes} onFix={onSet} />}
        {centerSpecs(c).map((s) => (
          <ParamSlider
            key={s.key}
            spec={s}
            id={`center-${s.key}`}
            stored={c[s.key]}
            onSet={onSet}
          />
        ))}
        {soft && (
          <div className="extras">
            <label>
              <input
                type="checkbox"
                checked={c.mod === "soft"}
                onChange={(ev) => {
                  onSet({ mod: ev.target.checked ? "soft" : undefined });
                }}
              />
              {MODIFIER_INFO.soft.label}
            </label>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * The element on the center line of a two-sided profile: its type, one of the symmetric elements,
 * its notes and its sliders, or when `folded`, its name, sizes and how many notes it has. A fillet
 * of no width puts the sides back to back. A card or palette element that `accepts` allows can be
 * dropped on it to become the center element.
 */
export function CenterCard({
  c,
  notes,
  selected,
  folded,
  accepts,
}: {
  readonly c: ProfileElement;
  readonly notes: ReadonlyArray<NamingNote>;
  readonly selected: boolean;
  readonly folded: boolean;
  readonly accepts: (source: CenterSource) => boolean;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const select = useSelect(CENTER_ID);
  const [over, setOver] = useState(false);
  const dropping = (d: DragSource): CenterSource | undefined => {
    const source = centerSource(d);
    return accepts(source) ? source : undefined;
  };
  const dropRef = useDropZone({
    over: (d): void => {
      setOver(dropping(d) !== undefined);
    },
    leave: (): void => {
      setOver(false);
    },
    drop: (d): void => {
      setOver(false);
      const source = dropping(d);
      if (source !== undefined) dispatch({ type: "center", source });
    },
  });
  const update = (patch: CenterPatch): void => {
    dispatch({ type: "updateCenter", patch });
  };
  return (
    <article
      className={classNames(
        "card center",
        folded && "folded",
        selected && "selected",
        over && "over",
      )}
      aria-label={`Center ${TYPE_INFO[c.type].label}`}
      aria-current={selected ? "true" : undefined}
      onClick={select}
      onFocus={select}
      data-drop="center"
      ref={dropRef}
    >
      {folded ? (
        <CenterBrief c={c} notes={notes} />
      ) : (
        <CenterSettings c={c} notes={notes} onSet={update} />
      )}
    </article>
  );
}
