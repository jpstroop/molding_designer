/**
 * The drawing's layout on screen: room around it in pixels and inches, its marks' sizes, and how
 * presses become drags on it and across the page.
 */
export const SCREEN_LAYOUT = {
  /**
   * Room in pixels on the left for the y labels, or more where one is wider, and below the drawing
   * for the x labels.
   */
  gutter: 30,
  /** Room in pixels above the drawing, before any room for touch knobs. */
  top: 6,
  /** Room in pixels right of the drawing, or more where its last x label reaches farther. */
  right: 8,
  /** How far the drawing reaches left of the board edge, in inches. */
  leftOfEdge: 0.5,
  /** Room right of the profile, below its deepest point and above its highest, in inches. */
  rightRoom: 0.75,
  belowRoom: 0.5,
  aboveRoom: 0.25,
  /** The drawing's least reach right of the board edge and below the face, in inches. */
  minRight: 2.5,
  minBelow: 1,
  /**
   * The least room above the board face, in inches; constant so the face holds still on screen,
   * unless a two-sided board stands higher.
   */
  minAbove: 0.5,
  /** The extents round up to a whole number of these divisions of an inch. */
  extentDivisions: 4,
  /** How far the x labels sit below the drawing, and the y labels left of and below their lines. */
  xLabelDrop: 18,
  yLabelInset: 4,
  yLabelDrop: 4,
  /** The chord label's offset from the chord's midpoint. */
  chordLabelDx: 8,
  chordLabelDy: 16,
  /** The 0,0 dot's radius, and its label's offset up and left. */
  originRadius: 3.5,
  originLabelGap: 6,
  /** The radius of the dots marking element ends. */
  endRadius: 3,
  /** The radius of the ring marking a spot that can't be cut. */
  cutSpotRadius: 7,
  /** How far an element's label sits above its top. */
  elementLabelLift: 10,
  /**
   * The font sizes in pixels of an element's label, of a selected or held element's label, of the
   * chord label, of the 0,0 label and of the grid's labels.
   */
  elementLabelSize: 12,
  markedLabelSize: 13,
  chordLabelSize: 11,
  originLabelSize: 11,
  gridLabelSize: 11,
  /**
   * The widths in ems of the characters the drawing's labels use, the widest each is drawn in the
   * fonts the style sheet names at their boldest label weight, and the width of any other character,
   * to estimate a label's width where the page can't measure it.
   */
  labelCharEms: {
    " ": 0.27,
    "0": 0.68,
    "1": 0.51,
    "2": 0.64,
    "3": 0.67,
    "4": 0.69,
    "5": 0.66,
    "6": 0.68,
    "7": 0.62,
    "8": 0.69,
    "9": 0.68,
    ",": 0.35,
    "(": 0.43,
    ")": 0.43,
    A: 0.73,
    B: 0.69,
    C: 0.74,
    F: 0.6,
    G: 0.76,
    H: 0.78,
    K: 0.71,
    L: 0.59,
    O: 0.79,
    Q: 0.79,
    R: 0.69,
    S: 0.67,
    V: 0.72,
    b: 0.65,
    c: 0.59,
    d: 0.65,
    h: 0.63,
    l: 0.29,
    o: 0.62,
    r: 0.44,
    s: 0.56,
    "⁄": 0.26,
    "″": 0.55,
    "℄": 0.67,
    "≈": 0.67,
    "−": 0.67,
  },
  labelOtherCharEm: 1,
  /**
   * How far a label's box reaches below its baseline, in ems: its characters draw nothing lower,
   * and with the least gap it clears the box the browser gives the text.
   */
  labelDescentEm: 0.1,
  /** The least room in pixels between two labels, or a label and a mark it keeps clear of. */
  labelGap: 2,
  /** The room in pixels between the selected element's label and its box and handles below it. */
  selectedLabelGap: 5,
  /** The room in pixels between labels laid out side by side, wider than a space in a label. */
  labelRowGap: 8,
  /**
   * How far a label moves up or down, and labels moved together right, at a time to keep clear,
   * and the most times they move each way.
   */
  labelRowStep: 15,
  labelShiftStep: 4,
  labelMaxMoves: 6,
  /** The room in pixels between a leader line's ends and its label and element. */
  leadGap: 2,
  /** Room between an element and its selection box, and around its box for pressing it. */
  boxPad: 6,
  hitPad: 6,
  /** Half the least width of the center line's drop target. */
  centerReach: 8,
  /** How far in pixels a mouse or pen, and a finger, moves before a press becomes a drag. */
  dragThreshold: 4,
  touchDragThreshold: 10,
  /**
   * How far in pixels two fingers move apart or together before they change the scale, so moving
   * them together only pans, and the least distance between them that counts.
   */
  pinchSlop: 12,
  pinchLeastSpan: 24,
  /** How long in milliseconds a finger holds a palette element still before it is dragged. */
  touchHoldMs: 250,
  /**
   * While dragging, how near in pixels the pointer comes to the edge of the page or of a scrolling
   * part of it before that scrolls, and the most it scrolls a frame, right at the edge.
   */
  edgeScrollReach: 48,
  edgeScrollStep: 20,
  /** The width of the invisible stroke pressed to take hold of an element, and for a finger. */
  hitStroke: 18,
  touchHitStroke: 32,
  /** The side of a resize handle for a mouse or pen. */
  handleSize: 10,
  /** How far the bar across a stopped handle reaches from its center, as a share of its size. */
  stopBarReach: 0.28,
  /** The width of a resize knob for a finger, and the room between it and the selection box. */
  touchKnobSize: 28,
  touchKnobGap: 4,
  /** The least travel in pixels of a finger resizing an element by a sixteenth of an inch. */
  touchResizeStepPx: 12,
} as const;
