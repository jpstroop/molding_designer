/** A copy of what is dragged that follows the pointer, held where it was grabbed. */
export interface DragGhost {
  readonly moveTo: (clientX: number, clientY: number) => void;
  readonly remove: () => void;
}

/**
 * A ghost of `of`, grabbed at (`grabX`, `grabY`), placed beside it so it keeps its styles. It is
 * hidden from assistive technology, carries none of the ids of `of`, and isn't hit by the pointer.
 */
export function dragGhost(of: Element, grabX: number, grabY: number): DragGhost {
  const box = of.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.width = `${box.width}px`;
  ghost.append(of.cloneNode(true));
  for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id");
  const dx = grabX - box.left;
  const dy = grabY - box.top;
  of.after(ghost);
  return {
    moveTo: (clientX, clientY): void => {
      ghost.style.transform = `translate(${clientX - dx}px, ${clientY - dy}px)`;
    },
    remove: (): void => {
      ghost.remove();
    },
  };
}
