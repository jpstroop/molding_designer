/** The width of the narrowest phone the layout is checked on, in CSS pixels. */
export const NARROWEST_PHONE_PX = 320;

/** The width of a small phone, in CSS pixels. */
export const SMALL_PHONE_PX = 375;

/** The width of a large phone, in CSS pixels. */
export const LARGE_PHONE_PX = 412;

/** The fonts a layout is checked in; `undefined` is the page's own. */
export const FONTS = [undefined, "sans-serif", "serif", "monospace"] as const;

/** The most a measured edge can be off by rounding, in CSS pixels. */
export const SUBPIXEL_PX = 0.5;
