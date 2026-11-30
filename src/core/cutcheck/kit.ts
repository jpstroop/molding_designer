/** How many snipes bills a set of planes has. */
export type SnipesBills = "pair" | "one" | "none";

/**
 * A set of planes the cut check works with. The app checks against the whole
 * {@link CATALOGUE}; the differential tests pass the prototype's smaller default kit.
 */
export interface Kit {
  /** Hollow and round numbers, one hollow and one round of each. */
  readonly hr: ReadonlyArray<number>;
  /** Side-bead plane bead diameters, in inches. */
  readonly beads: ReadonlyArray<number>;
  readonly snipes: SnipesBills;
  readonly rabbets: boolean;
}

/** Hollow and round numbers, No. 1 to 18. */
export const HR_NUMBERS: ReadonlyArray<number> = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
];

/** Side-bead plane sizes, as the bead diameter. */
export const BEAD_SIZES: ReadonlyArray<number> = [
  0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375, 0.5, 0.625, 0.75, 0.875, 1,
];

/** Every standard plane the planes-needed check may call for. */
export const CATALOGUE: Kit = {
  hr: HR_NUMBERS,
  beads: BEAD_SIZES,
  snipes: "pair",
  rabbets: true,
};

/**
 * The radius a hollow or round of number n cuts: n/16″ up to No. 12, then 1/8″ per number
 * (Bickford 2017; Underhill 2015).
 */
export function hrRadius(n: number): number {
  return n <= 12 ? n / 16 : 0.75 + (n - 12) / 8;
}
