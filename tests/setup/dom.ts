import { setUpDom } from "dtaw-common/testing";
import { NOTHING_THERE } from "../support/dragging";

setUpDom();
Object.defineProperty(document, "elementFromPoint", NOTHING_THERE);
