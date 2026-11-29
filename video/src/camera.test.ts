import { expect, test } from "vitest";
import { cameraAt, type Camera } from "./camera.ts";
import type { VideoEvent } from "./events.ts";

const W = 1280;
const H = 720;
const zoom = () => 1.5;

// A beat on a box in the bottom-right corner: in over 4–5 s, held 5–7 s, out over 7–8 s.
const events: VideoEvent[] = [
  { t: 0, type: "move", x: 640, y: 360 },
  { t: 1, type: "click", x: 300, y: 200 },
  { t: 5, type: "focus", x: 1100, y: 600, width: 160, height: 90, end: 7 },
  { t: 12, type: "move", x: 640, y: 360 },
];
const whole = { x: W / 2, y: H / 2, zoom: 1 };

const view = (c: Camera) => ({
  left: c.x - W / (2 * c.zoom),
  right: c.x + W / (2 * c.zoom),
  top: c.y - H / (2 * c.zoom),
  bottom: c.y + H / (2 * c.zoom),
});

test("outside a focus beat the camera shows the whole window, clicks or not", () => {
  for (const t of [0, 1, 3.9, 8.1, 12]) expect(cameraAt(t, events, zoom)).toEqual(whole);
});

test("during the hold the camera is in at the beat's zoom, the whole box in view, and still", () => {
  const a = cameraAt(5, events, zoom);
  expect(a.zoom).toBeCloseTo(1.5);
  const v = view(a);
  expect(v.left).toBeLessThanOrEqual(1100);
  expect(v.right).toBeGreaterThanOrEqual(1260);
  expect(v.top).toBeLessThanOrEqual(600);
  expect(v.bottom).toBeGreaterThanOrEqual(690);
  expect(cameraAt(6, events, zoom)).toEqual(a);
  expect(cameraAt(7, events, zoom)).toEqual(a);
});

test("the camera eases in over the second before the hold and out over the second after", () => {
  const into = cameraAt(4.5, events, zoom).zoom;
  const out = cameraAt(7.5, events, zoom).zoom;
  expect(into).toBeGreaterThan(1.1);
  expect(into).toBeLessThan(1.4);
  expect(out).toBeCloseTo(into);
});

test("a box too big for the zoom is framed whole, closer to 1×", () => {
  const big: VideoEvent[] = [{ t: 5, type: "focus", x: 100, y: 100, width: 1000, height: 500, end: 7 }];
  const v = view(cameraAt(6, big, zoom));
  expect(v.left).toBeLessThanOrEqual(100);
  expect(v.right).toBeGreaterThanOrEqual(1100);
  expect(v.top).toBeLessThanOrEqual(100);
  expect(v.bottom).toBeGreaterThanOrEqual(600);
});

test("the view never shows past the window's edges, and the zoom never jumps", () => {
  let last = 1;
  for (let t = 0; t <= 12; t += 1 / 30) {
    const c = cameraAt(t, events, zoom);
    const v = view(c);
    expect(v.left).toBeGreaterThanOrEqual(-1e-9);
    expect(v.top).toBeGreaterThanOrEqual(-1e-9);
    expect(v.right).toBeLessThanOrEqual(W + 1e-9);
    expect(v.bottom).toBeLessThanOrEqual(H + 1e-9);
    expect(Math.abs(c.zoom - last)).toBeLessThan(0.05);
    last = c.zoom;
  }
});
