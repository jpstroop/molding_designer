import type { JSX } from "react";
import type { Side } from "../../core/sides";
import { IconButton } from "../icons/IconButton";
import { useDesigner } from "../state/designerContext";

/**
 * The row of buttons on a card that move element `k` of the `count` on its side inward or outward,
 * duplicate it or remove it: beside the card's head, or at the foot of the card on a narrow screen.
 */
export function CardActions({
  id,
  side,
  k,
  count,
}: {
  readonly id: number;
  readonly side: Side;
  readonly k: number;
  readonly count: number;
}): JSX.Element {
  const { dispatch } = useDesigner();
  return (
    <div className="actions">
      <IconButton
        label="Move toward the inner side"
        icon="up"
        disabled={k === 0}
        onClick={() => {
          dispatch({ type: "move", side, from: k, to: k - 1 });
        }}
      />
      <IconButton
        label="Move toward the board edge"
        icon="down"
        disabled={k === count - 1}
        onClick={() => {
          dispatch({ type: "move", side, from: k, to: k + 2 });
        }}
      />
      <IconButton
        label="Duplicate"
        icon="duplicate"
        onClick={() => {
          dispatch({ type: "duplicate", side, index: k });
        }}
      />
      <IconButton
        label="Remove"
        icon="remove"
        onClick={() => {
          dispatch({ type: "remove", id });
        }}
      />
    </div>
  );
}
