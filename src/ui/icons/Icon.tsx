import type { JSX } from "react";

/** The icons drawn on buttons and drag handles. */
export type IconName =
  | "grip"
  | "pencil"
  | "sun"
  | "moon"
  | "expand"
  | "collapse"
  | "up"
  | "down"
  | "duplicate"
  | "remove";

interface IconShape {
  readonly className: string | undefined;
  readonly width: number;
  readonly height: number;
  readonly view: string;
  readonly body: JSX.Element;
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const CARD_STROKE = { ...STROKE, strokeWidth: 1.75 } as const;

function buttonIcon(width: number, body: JSX.Element): IconShape {
  return { className: "button-icon", width, height: width, view: "0 0 16 16", body };
}

function cardIcon(size: number, body: JSX.Element): IconShape {
  return { className: undefined, width: size, height: size, view: `0 0 ${size} ${size}`, body };
}

const SHAPES: Readonly<Record<IconName, IconShape>> = {
  grip: {
    className: "grip-icon",
    width: 14,
    height: 20,
    view: "0 0 14 20",
    body: (
      <path
        d="M4 4h.01M10 4h.01M4 10h.01M10 10h.01M4 16h.01M10 16h.01"
        {...STROKE}
        strokeWidth={3}
        strokeLinejoin={undefined}
      />
    ),
  },
  pencil: buttonIcon(
    14,
    <path d="M11.5 1.5l3 3L5 14H2v-3z M9.5 3.5l3 3" {...STROKE} strokeLinecap={undefined} />,
  ),
  sun: buttonIcon(
    16,
    <>
      <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3"
        {...STROKE}
        fill={undefined}
        strokeLinejoin={undefined}
      />
    </>,
  ),
  moon: buttonIcon(
    16,
    <path d="M13.5 10A6 6 0 0 1 6 2.5a6 6 0 1 0 7.5 7.5z" {...STROKE} strokeLinecap={undefined} />,
  ),
  expand: cardIcon(12, <path d="M4 2l4 4-4 4" {...CARD_STROKE} />),
  collapse: cardIcon(12, <path d="M2 4l4 4 4-4" {...CARD_STROKE} />),
  up: cardIcon(14, <path d="M3 9l4-4 4 4" {...CARD_STROKE} />),
  down: cardIcon(14, <path d="M3 5l4 4 4-4" {...CARD_STROKE} />),
  duplicate: cardIcon(14, <path d="M5 5h6v6H5zM3 9V3h6" {...STROKE} strokeWidth={1.5} />),
  remove: cardIcon(14, <path d="M4 4l6 6M10 4l-6 6" {...CARD_STROKE} strokeLinejoin={undefined} />),
};

/** An icon, hidden from assistive technology: the button or handle it sits on is named instead. */
export function Icon({ name }: { readonly name: IconName }): JSX.Element {
  const { className, width, height, view, body } = SHAPES[name];
  return (
    <svg className={className} width={width} height={height} viewBox={view} aria-hidden="true">
      {body}
    </svg>
  );
}
