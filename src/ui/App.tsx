import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { analyze } from "../core/analysis";
import { exportDocument } from "../core/schema/v2";
import { serializeDocument } from "../core/schema/v2";
import type { DragSource } from "./drag";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ExportButtons } from "./export/ExportButtons";
import { printTitle } from "./export/download";
import { PrintTemplate } from "./export/PrintTemplate";
import { Header } from "./header/Header";
import { JsonPanel } from "./json/JsonPanel";
import { CutCheckBox } from "./kit/CutCheckBox";
import { KitPanel } from "./kit/KitPanel";
import { loadKit } from "./kit/kitStorage";
import { saveKit } from "./kit/kitStorage";
import { NamingOptionsPanel } from "./options/NamingOptionsPanel";
import { Palette } from "./palette/Palette";
import { SequencePanel } from "./sequence/SequencePanel";
import { SourcesPanel } from "./sources/SourcesPanel";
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
    initialState(loadKit(storage), loadProfile(storage)),
  );
  const drag = useRef<DragSource | undefined>(undefined);
  const savedKit = useRef(state.kit);
  const { els, opts, kit, checkOn, selected, message } = state;

  const analysis = useMemo(() => analyze(els, opts, kit), [els, opts, kit]);
  const json = useMemo(
    () => serializeDocument(exportDocument(els, opts, analysis)),
    [els, opts, analysis],
  );
  useEffect(() => {
    if (kit === savedKit.current) return;
    savedKit.current = kit;
    saveKit(window.localStorage, kit);
  }, [kit]);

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
      <Header analysis={analysis} count={els.length} />
      <Palette
        drag={drag}
        onAdd={(type) => {
          dispatch({
            type: "insert",
            elementType: type,
            index: index < 0 ? els.length : index + 1,
          });
        }}
        onSeed={(code) => {
          dispatch({ type: "seed", code });
        }}
        onClear={() => {
          dispatch({ type: "clear" });
        }}
        onUndo={() => {
          dispatch({ type: "undo" });
        }}
        onRedo={() => {
          dispatch({ type: "redo" });
        }}
        canUndo={state.history.past.length > 0}
        canRedo={state.history.future.length > 0}
      />
      <div className="row">
        <main className="main">
          <ProfileDrawing
            els={els}
            analysis={analysis}
            selected={selected}
            opts={opts}
            kit={kit}
            checkOn={checkOn}
            ppi={state.ppi}
            dispatch={dispatch}
            drag={drag}
            actions={
              <ExportButtons
                profile={analysis.profile}
                name={analysis.naming.name}
                code={analysis.naming.code}
                empty={els.length === 0}
              />
            }
          />
        </main>
        <aside className="side">
          <SequencePanel
            els={els}
            analysis={analysis}
            selected={selected}
            checkOn={checkOn}
            dispatch={dispatch}
            drag={drag}
          />
        </aside>
      </div>
      <div className="row">
        <NamingOptionsPanel
          opts={opts}
          onChange={(patch) => {
            dispatch({ type: "options", patch });
          }}
        />
        <KitPanel
          kit={kit}
          onChange={(patch) => {
            dispatch({ type: "kit", patch });
          }}
        >
          <CutCheckBox
            cut={analysis.cut}
            count={els.length}
            checkOn={checkOn}
            dispatch={dispatch}
          />
        </KitPanel>
      </div>
      <JsonPanel
        json={json}
        code={analysis.naming.code}
        onLoad={(text) => {
          dispatch({ type: "load", text });
        }}
        onMessage={(m) => {
          dispatch({ type: "message", message: m });
        }}
      />
      <SourcesPanel />
      <PrintTemplate els={els} analysis={analysis} opts={opts} />
      <p className={`status ${message?.error === true ? "level-err" : "level-ok"}`} role="status">
        {message?.text}
      </p>
    </div>
  );
}
