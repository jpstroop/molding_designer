import type { Page } from "@playwright/test";

/** How one element card's name and buttons are laid out. */
export interface CardFit {
  /** The card's title text. */
  readonly name: string;
  /** Whether the card has its row of buttons; a card that stays folded has none. */
  readonly buttons: boolean;
  /** How many of the card's buttons the name overlaps. */
  readonly overlaps: number;
  /** Whether the name runs onto more than one line. */
  readonly wrapped: boolean;
  /** Whether the buttons sit in the heading's row, to the right of the name. */
  readonly beside: boolean;
  /** Whether the buttons sit below the card's settings or summary. */
  readonly below: boolean;
}

/** Measures how each element card's name and buttons fit the page as it is now laid out. */
export function cardFit(page: Page): Promise<ReadonlyArray<CardFit>> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll("article.card:not(.center)")).map((card) => {
      const name = card.querySelector<HTMLElement>(".title > span, .toggle > span");
      const head = card.querySelector(".head");
      const actions = card.querySelector(".actions");
      const rest = card.querySelector(".body, .brief");
      if (name === null || head === null || rest === null) {
        throw new Error("A card isn't laid out.");
      }
      const title = name.getBoundingClientRect();
      const overlaps = Array.from(actions?.querySelectorAll("button") ?? []).filter((button) => {
        const box = button.getBoundingClientRect();
        return (
          box.left < title.right &&
          box.right > title.left &&
          box.top < title.bottom &&
          box.bottom > title.top
        );
      }).length;
      name.style.whiteSpace = "nowrap";
      const line = name.getBoundingClientRect().height;
      name.style.removeProperty("white-space");
      const row = head.getBoundingClientRect();
      const buttons = actions?.getBoundingClientRect();
      return {
        name: name.textContent,
        buttons: buttons !== undefined,
        overlaps,
        wrapped: title.height > line + 1,
        beside:
          buttons !== undefined &&
          buttons.left >= title.right &&
          buttons.top < row.bottom &&
          buttons.bottom > row.top,
        below: buttons !== undefined && buttons.top >= rest.getBoundingClientRect().bottom,
      };
    }),
  );
}
