# Session Handoff - 2026-12-29 - the new look

**Project:** deep-tide
**Status:** The new look (graphics overhaul steps 1 to 3: water, light and sky; reef and seabed; animals and nets) is built, reviewed twice by eye and once in code, and goes live with this commit. Not measured: speed on a real phone or graphics card.

## Decisions Made
- One small WebGL 2 shader paints water, sky and light, and is drawn into the existing 2D canvas (`water.js`), so photo, timelapse and draw order stay as they were. No WebGL 2, a lost context or a slow device: the plain sea.
- `keepPace` (`water.js`) steps down by itself (0.6, 0.35, plain) and tries one step finer at a new game.
- A browser that draws WebGL on the processor (no graphics card) gets the plain sea at once (`buildWater`). The tools have no card either: they set `window.softWater` to see the shader.
- Drawing never touches the sim or its random streams. The smoke test compares an ocean that is never drawn with one that is.
- Scripts are loaded as `name.js?v=<hash>`. **After changing any script run `node tools/stamp.js`**; `tools/smoke.js` fails when it was forgotten. Reason: GitHub Pages sends `max-age=600`, and a reload inside those ten minutes mixed old and new scripts into a black, dead game.
- The sim starts a trawler, the whale and boats just inside or beside the ocean; on wide windows they fade in and out in the drawing (`faded` in `water.js`). The start positions in the sim were not touched, because that would change results.

## Work Completed
- New: `water.js`, `reef.js`, `nets.js`, `tools/stamp.js`. Reworked: `scene.js`, `render.js`, `deepview.js`, `sprites.js`.
- The open points A to C of 2026-12-21: the verdict's "both" line, the overlapping net labels, the phone's HUD line.
- Texts of the smoke test, four new shots (`tools/shots.js`, `docs/review-brief.md`).

## How it was tested
- `node tools/smoke.js`: all 236 checks, on the version before the last two drawing fixes (soft coral, net strands); the parts `desktop`, `photoMode`, `phone`, `pushed` and `water` again after them.
- A push from the live version to this one, over HTTP with a ten-minute cache: reload, visit, second load and offline, with and without the service worker in charge.
- Four faults put back on purpose (no version, no guard for a window without a size, capped frame time, drawing that uses the sim's random numbers): each was noticed.
- Not tested: Safari, iOS, Firefox, real phones and graphics cards.

## Open Questions
From the two blind design reviews; none blocks. For the owner to pick from:
- [ ] 1. Biodiversity stays high (83%) when a species is gone and the water is dead; a bleached reef does not show in the panel at all.
- [ ] 2. The dead zone does not look deadly: a shark swims through it unharmed (it is a rule of the sim), nothing sinks or flees.
- [ ] 3. The trawl's bag looks empty for most of a pass.
- [ ] 4. Mantas and turtles are drawn from above, the rest from the side; jellyfish and lanternfish are each one repeated drawing.
- [ ] 5. Large animals overlap (the sim gives them no personal space).
- [ ] 6. The end screen buries its message in a table.
- [ ] 7. Desktop toolbar: harm, help and system buttons look alike; the Excluder looks like a tool of its own.
- [ ] 8. Phone buttons are about 32 px high and close together (first review only; the second called them large).
- [ ] 9. Small: trend lines start at different places; "3 / anglerfish" breaks between number and name; the two phone panels end at different heights; text alignment of the menu cards.

## Next Steps
1. Owner: look at it on a phone (smooth? does it stay the shader's water or fall back to the plain sea? battery, heat).
2. Pick from the list above.
3. Then the Daily ocean (M9 part 7, `docs/plans/2026-11-09-m9-memory-release.md`) and the M10 roadmap.
