import { setUpDom } from "dtaw-common/testing";
import { TEXT_CANVAS } from "../support/canvas";
import { NOTHING_THERE } from "../support/dragging";

setUpDom();
Object.defineProperty(document, "elementFromPoint", NOTHING_THERE);
Object.defineProperty(HTMLCanvasElement.prototype, "getContext", TEXT_CANVAS);
