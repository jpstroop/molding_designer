import type { JSX } from "react";
import { useRef } from "react";
import { useState } from "react";
import type { StatusMessage } from "../state/designer";
import { downloadName } from "../export/download";
import { downloadText } from "../export/download";

/** JSON export and import. Collapsed by default. */
export function JsonPanel({
  json,
  code,
  onLoad,
  onMessage,
}: {
  json: string;
  code: string;
  onLoad: (text: string) => void;
  onMessage: (message: StatusMessage) => void;
}): JSX.Element {
  const [pasted, setPasted] = useState("");
  const out = useRef<HTMLTextAreaElement>(null);

  const copy = (): void => {
    const fallback = (): void => {
      out.current?.focus();
      out.current?.select();
      onMessage({
        text: "Clipboard blocked here. The JSON is selected; press ⌘C / Ctrl+C.",
        error: false,
      });
    };
    navigator.clipboard.writeText(json).then(() => {
      onMessage({ text: "Copied to clipboard.", error: false });
    }, fallback);
  };

  return (
    <details className="panel wide">
      <summary className="heading">JSON · export and import</summary>
      <div className="json">
        <div className="actions">
          <button
            type="button"
            className="button large primary"
            onClick={() => {
              downloadText(json, downloadName(code, "json"), "application/json");
            }}
          >
            Download .json
          </button>
          <button type="button" className="button large" onClick={copy}>
            Copy
          </button>
          <label className="file">
            Open file
            <input
              type="file"
              accept=".json,application/json"
              onChange={(ev) => {
                const input = ev.currentTarget;
                const file = input.files?.[0];
                input.value = "";
                if (file === undefined) return;
                file.text().then(onLoad, () => {
                  onMessage({ text: "Could not read that file.", error: true });
                });
              }}
            />
          </label>
        </div>
        <div className="areas">
          <div className="area">
            <label htmlFor="json-out">Current profile (read-only)</label>
            <textarea id="json-out" ref={out} readOnly value={json} spellCheck={false} />
          </div>
          <div className="area">
            <label htmlFor="json-in">Paste JSON to re-create a profile (version 1 or 2)</label>
            <textarea
              id="json-in"
              value={pasted}
              spellCheck={false}
              placeholder='{ "format": "molding-profile", … }'
              onChange={(ev) => {
                setPasted(ev.target.value);
              }}
            />
            <button
              type="button"
              className="button large"
              onClick={() => {
                onLoad(pasted);
              }}
            >
              Load pasted JSON
            </button>
          </div>
        </div>
      </div>
    </details>
  );
}
