# Zoom in on the details in the demo video

Refined 2026-11-29 (`idea-refine`). For [specs/demo-video.md](../demo-video.md).

## Problem Statement

How might we bring the zoom back only where a LinkedIn viewer would otherwise squint, so it
helps them read without pulling their eyes around?

The first camera (T69, removed in T72) went in on every click and key, about 15 moves in 30 s,
on a fast spring that followed the cursor, so the picture never sat still. The author found it
too distracting.

## Recommended Direction

**Focus beats.** At four moments the recorder stops and logs a `focus` event with the
element's box. The camera eases in for about 1 s, holds while the page is still, then eases
out for about 1 s. The page and cursor wait during all of it. Nothing else moves the camera.

- **Frame the box, not the cursor:** the camera fits the element itself at up to 1.5×, inside
  the window's edges.
- **Cursor out of the way:** during a hold it rests just beside the element, as `lookAt`
  already does, so it never covers the text.
- **Calm edges:** about ½ s of stillness before the camera moves in and after it comes back
  out.
- **Hold length:** from `readingTime`, so there's time to read what's zoomed.

The four moments:
1. Step 3: the bundle row ("Board + PSU · Facebook Marketplace · ₱7,500 · not assigned").
2. Step 4: the shop results pop-up (prices, shops and "Out of stock").
3. Step 5: the profit and margin in the Summary.
4. Step 6: the Copy listing dialog and "Copied".

## Key Assumptions to Validate

- [ ] 1.5× makes the small text readable on a phone (about 7 px tall, against 4–5 px at 1×).
  Check stills at 390 px wide; if the shop results still blur, take them to 1.8×.
- [ ] A ~52–55 s video still holds attention on LinkedIn (from 36 s). Each zoom adds about
  4–5 s.
- [ ] The 2× recording stays sharp at 1.5×. It did at 1.8× (T68).

## MVP Scope

- **In:** the four focus beats; the eased, bounce-free camera from `focus` events only;
  re-recording; the spec's length and criterion 4 updated.
- **Out:** any other camera movement, and any change to the captions or the app.

## Not Doing (and Why)

- **Zooming on clicks or typing:** that's what made the first camera distracting.
- **Freezing a frame in Remotion instead of holding the page:** a still page with a still
  cursor reads as the video stalling.
- **A magnifier callout beside the window:** it adds a new visual element and looks like a
  tutorial.
- **A spring that follows the cursor:** constant small moves. Ease between fixed framings
  instead.

## Open Questions

None. The author chose all four moments, the page holding still, about 1.5×, and about 1 s
each way.
