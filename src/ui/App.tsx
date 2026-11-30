import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { analyze } from "../core/analysis";
import { CATALOGUE } from "../core/cutcheck/kit";
import { exportDocument } from "../core/schema/v2";
import { serializeDocument } from "../core/schema/v2";
import type { DragSource } from "./drag";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ExportButtons } from "./export/ExportButtons";
import { printTitle } from "./export/download";
import { PrintTemplate } from "./export/PrintTemplate";
import { Palette } from "./palette/Palette";
import { SequencePanel } from "./sequence/SequencePanel";
import { SourcesPanel } from "./sources/SourcesPanel";
import { ProfileTools } from "./tools/ProfileTools";
import { ThemeToggle } from "./theme/ThemeToggle";
import { designerReducer } from "./state/designer";
import { initialState } from "./state/designer";
import { historyKey } from "./state/historyKeys";
import { typingIn } from "./state/historyKeys";
import { loadProfile } from "./state/profileStorage";
import { saveProfile } from "./state/profileStorage";

const MESSAGE_MS = 6000;

/** The molding profile designer: every view derives from the state through the core. */
export function App(): JSX.Element {
  const [state, dispatch] = useReducer(designerReducer, window.localStorage, (storage) =>
    initialState(loadProfile(storage)),
  );
  const drag = useRef<DragSource | undefined>(undefined);
  const { els, opts, selected, message } = state;

  const analysis = useMemo(() => analyze(els, opts, CATALOGUE), [els, opts]);
  const json = useMemo(
    () => serializeDocument(exportDocument(els, opts, analysis)),
    [els, opts, analysis],
  );
  useEffect(() => {
    saveProfile(window.localStorage, json);
  }, [json]);

  const code = analysis.naming.code;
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
      if (ev.key === "Escape" && !typingIn(ev.target)) {
        dispatch({ type: "deselect" });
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

  const index = els.findIndex((e) => e.id === selected);

  return (
    <div className="app">
      <header className="header">
        <h1>Molding Profile Designer</h1>
        <ThemeToggle />
      </header>
      <ProfileTools
        canUndo={state.history.past.length > 0}
        canRedo={state.history.future.length > 0}
        dispatch={dispatch}
      />
      <Palette
        drag={drag}
        onAdd={(type) => {
          dispatch({
            type: "insert",
            elementType: type,
            index: index < 0 ? els.length : index + 1,
          });
        }}
      />
      <div className="row">
        <main className="main">
          <ProfileDrawing
            els={els}
            analysis={analysis}
            selected={selected}
            opts={opts}
            ppi={state.ppi}
            dispatch={dispatch}
            drag={drag}
            actions={
              <ExportButtons
                opts={opts}
                onOptions={(patch) => {
                  dispatch({ type: "options", patch });
                }}
                json={json}
                code={analysis.naming.code}
                empty={els.length === 0}
              />
            }
          />
          <SourcesPanel />
        </main>
        <aside className="side">
          <SequencePanel
            els={els}
            analysis={analysis}
            selected={selected}
            dispatch={dispatch}
            drag={drag}
          />
        </aside>
      </div>
      <PrintTemplate els={els} analysis={analysis} opts={opts} />
      <p className={`status ${message?.error === true ? "level-err" : "level-ok"}`} role="status">
        {message?.text}
      </p>
    </div>
  );
}
