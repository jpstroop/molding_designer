import type { JSX } from "react";
import type { ReactNode } from "react";
import type { RenderResult } from "@testing-library/react";
import { render } from "@testing-library/react";
import type { Mock } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import type { ElementPatch } from "../../src/core/element";
import type { DragChannel } from "../../src/ui/drag/dragChannel";
import { dragChannel } from "../../src/ui/drag/dragChannel";
import type { DesignerAction } from "../../src/ui/state/designer";
import type { FaceStop } from "../../src/ui/state/faceStop";
import type { DesignerControls } from "../../src/ui/state/designerContext";
import { DesignerContext } from "../../src/ui/state/designerContext";

/** Matches a slider's or handle's action asking the element with `id` for `patch`. */
export function adjusting(id: number, patch: ElementPatch): unknown {
  return expect.objectContaining({ type: "adjust", id, patch });
}

/** A designer's controls for a part rendered on its own: a spy for actions and a real channel. */
export interface DesignerHarness {
  readonly dispatch: Mock<(action: DesignerAction) => void>;
  readonly drag: DragChannel;
  readonly rerender: (ui: JSX.Element) => void;
  readonly result: RenderResult;
}

/**
 * Renders a part of the designer inside a {@link DesignerContext} with its own controls, marking
 * `faceStop` as stopped at the board face.
 */
export function renderInDesigner(ui: JSX.Element, faceStop?: FaceStop): DesignerHarness {
  const dispatch = vi.fn<(action: DesignerAction) => void>();
  const drag = dragChannel();
  const controls: DesignerControls = { dispatch, drag, faceStop };
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <DesignerContext value={controls}>{children}</DesignerContext>
  );
  const result = render(ui, { wrapper });
  return { dispatch, drag, rerender: result.rerender, result };
}
