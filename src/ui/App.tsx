import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { useState } from "react";
import { analyze } from "../core/analysis";
import { buildBoard } from "../core/geometry/board";
import { builtRight } from "../core/sides";
import { codeVariants } from "../core/naming/codes";
import { DEFAULT_NAMING_OPTIONS } from "../core/naming/whelan";
import { exportDocument } from "../core/schema/document";
import { serializeDocument } from "../core/schema/document";
import type { DragSource } from "./drag";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ProfileSummary } from "./summary/ProfileSummary";
import { profileTitle } from "./summary/ProfileSummary";
import { SidesSwitch } from "./drawing/SidesSwitch";
import { printTitle } from "./export/download";
import { PrintTemplate } from "./export/PrintTemplate";
import { Palette } from "./palette/Palette";
import { SequencePanel } from "./sequence/SequencePanel";
import { SourcesPanel } from "./sources/SourcesPanel";
import { ProfileTools } from "./tools/ProfileTools";
import { ThemeToggle } from "./theme/ThemeToggle";
import { Help } from "./help/Help";
import type { Theme } from "./theme/theme";
import { loadTheme } from "./theme/theme";
import { saveTheme } from "./theme/theme";
import { designerReducer } from "./state/designer";
import { initialState } from "./state/designer";
import { historyKey } from "./state/historyKeys";
import { typingIn } from "./state/historyKeys";
import { loadProfile } from "./state/profileStorage";
import { saveProfile } from "./state/profileStorage";
import { keepsSelection } from "./state/keepsSelection";

const MESSAGE_MS = 6000;

/** The molding profile designer: every view derives from the state through the core. */
export function App(): JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(window.localStorage));
  const [state, dispatch] = useReducer(designerReducer, window.localStorage, (storage) =>
    initialState(loadProfile(storage)),
  );
  const drag = useRef<DragSource | undefined>(undefined);
  const { els, right, selected, message } = state;

  const twoSided = right.mirror || right.elements.length > 0;
  const analysis = useMemo(() => analyze(els, DEFAULT_NAMING_OPTIONS, twoSided), [els, twoSided]);
  const codes = useMemo(() => codeVariants(els, DEFAULT_NAMING_OPTIONS, analysis), [els, analysis]);
  const rightAnalysis = useMemo(
    () => analyze(right.elements, DEFAULT_NAMING_OPTIONS, true),
    [right.elements],
  );
  const board = useMemo(() => buildBoard(els, builtRight(els, right), right.center), [els, right]);
  const title = useMemo(
    () => profileTitle(els, right, analysis, codes, board),
    [els, right, analysis, codes, board],
  );
  const json = useMemo(
    () => serializeDocument(exportDocument(els, right, title.name, title.codes)),
    [els, right, title],
  );
  useEffect(() => {
    saveProfile(window.localStorage, json);
  }, [json]);

  const code = title.codes.withSteps;
  useEffect(() => {
    const title = document.title;
    const before = (): void => {
      document.title = printTitle(code);
    };
    const after = (): void => {
      document.title = title;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [code]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.target instanceof Element && ev.target.closest("dialog[open]") !== null) return;
      if (ev.key === "Escape" && !typingIn(ev.target)) {
        dispatch({ type: "deselect" });
        return;
      }
      const plain = !ev.metaKey && !ev.ctrlKey && !ev.altKey;
      if ((ev.key === "Delete" || ev.key === "Backspace") && plain && !typingIn(ev.target)) {
        ev.preventDefault();
        dispatch({ type: "removeSelected" });
        return;
      }
      const action = historyKey(ev);
      if (action === undefined || typingIn(ev.target)) return;
      ev.preventDefault();
      dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (message === undefined) return;
    const t = window.setTimeout(() => {
      dispatch({ type: "message", message: undefined });
    }, MESSAGE_MS);
    return () => {
      window.clearTimeout(t);
    };
  }, [message]);

  const rightIndex = right.mirror ? -1 : right.elements.findIndex((e) => e.id === selected);
  const target =
    rightIndex >= 0
      ? { side: "right" as const, els: right.elements, index: rightIndex }
      : { side: "left" as const, els, index: els.findIndex((e) => e.id === selected) };

  return (
    <div
      className="molding-designer"
      data-theme={theme}
      onPointerDown={(ev) => {
        if (ev.button === 0 && !keepsSelection(ev.target)) dispatch({ type: "deselect" });
      }}
    >
      <header className="header">
        <h1>Molding Profile Designer</h1>
        <div className="header-actions">
          <Help />
          <ThemeToggle
            theme={theme}
            onChange={(next) => {
              setTheme(next);
              saveTheme(window.localStorage, next);
            }}
          />
        </div>
      </header>
      <ProfileTools
        canUndo={state.history.past.length > 0}
        canRedo={state.history.future.length > 0}
        dispatch={dispatch}
        json={json}
        code={code}
        empty={els.length === 0}
      />
      <Palette
        drag={drag}
        onAdd={(type) => {
          dispatch({
            type: "insert",
            side: target.side,
            elementType: type,
            index: target.index < 0 ? target.els.length : target.index + 1,
          });
        }}
      />
      <div className="row">
        <main className="main">
          <ProfileDrawing
            els={els}
            analysis={analysis}
            right={right}
            rightAnalysis={rightAnalysis}
            selected={selected}
            ppi={state.ppi}
            dispatch={dispatch}
            drag={drag}
            actions={<SidesSwitch right={right} dispatch={dispatch} />}
            summary={<ProfileSummary title={title} />}
            name={title.name}
          />
          <SourcesPanel />
        </main>
        <aside className="side">
          <SequencePanel
            els={els}
            analysis={analysis}
            right={right}
            rightAnalysis={rightAnalysis}
            selected={selected}
            dispatch={dispatch}
            drag={drag}
          />
        </aside>
      </div>
      <PrintTemplate
        els={els}
        analysis={analysis}
        right={right}
        rightAnalysis={rightAnalysis}
        board={board}
        title={title}
      />
      <p className={`status ${message?.error === true ? "level-err" : "level-ok"}`} role="status">
        {message?.text}
      </p>
    </div>
  );
}
