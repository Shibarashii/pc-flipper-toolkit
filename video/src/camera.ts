// The camera: the whole window, except at a focus beat, where it eases in on the beat's box,
// holds still and eases back out (specs/demo-video.md#look). Nothing else moves it.
import type { VideoEvent } from "./events.ts";
import { MOVE } from "./steps.ts";
import { VIEWPORT } from "./Window.tsx";

/** Where the view's centre is, in viewport pixels, and how far in (1 = the whole window). */
export type Camera = { x: number; y: number; zoom: number };

const { width: W, height: H } = VIEWPORT;
const PAD = 24; // viewport pixels kept around the box
const WHOLE: Camera = { x: W / 2, y: H / 2, zoom: 1 };

const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps the view inside the window at this zoom. */
const inside = ({ x, y, zoom }: Camera): Camera => ({
  x: clamp(x, W / (2 * zoom), W - W / (2 * zoom)),
  y: clamp(y, H / (2 * zoom), H - H / (2 * zoom)),
  zoom,
});

/** The camera at time t. `zoomAt(t)` is how far in the beat at t goes, from `steps.ts`. */
export function cameraAt(t: number, events: VideoEvent[], zoomAt: (t: number) => number): Camera {
  for (const e of events) {
    if (e.type !== "focus") continue;
    // 0 outside the beat, 1 during the hold, eased in the second either side.
    const k = clamp(t < e.t ? (t - e.t + MOVE) / MOVE : (e.end + MOVE - t) / MOVE, 0, 1);
    if (k === 0) continue;
    // As close as the beat's zoom, but never so close that the box (and its padding) is cut.
    const fit = Math.min(zoomAt(e.t), W / (e.width + 2 * PAD), H / (e.height + 2 * PAD));
    const to = inside({ x: e.x + e.width / 2, y: e.y + e.height / 2, zoom: Math.max(1, fit) });
    const p = ease(k);
    return inside({
      x: WHOLE.x + (to.x - WHOLE.x) * p,
      y: WHOLE.y + (to.y - WHOLE.y) * p,
      zoom: 1 + (to.zoom - 1) * p,
    });
  }
  return WHOLE;
}
