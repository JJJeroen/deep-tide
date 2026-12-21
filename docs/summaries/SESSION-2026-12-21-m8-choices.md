# Session Handoff - 2026-12-21: the open M8 choices (lost-net bycatch, shot 13, two finals)

**Project:** deep-tide
**Status:** All four M8 choices the owner decided on 21 Dec are closed. Choice 2 (lost-net bycatch) is built, re-measured
(80 runs per bot), reviewed in a fresh Opus context and live (3149bd5, 6ebf5fb; GitHub Pages serves them, checked byte for byte and with the browser check on the live site). Choices 1 and 3 are marked final,
and choice 4 (shot 13) is closed in the docs. Five review points wait on the owner (Open Questions).

## Decisions Made
- **M8 choice 2 (owner): a protected animal drowned in a lost net the PLAYER's own trawler lost costs RUN.PTS.bycatch (1),
  like bycatch, on its own score line "Protected animals drowned in your lost nets (n)".** Head office's lost nets stay off
  the score, like its trawler's catch. A lost net remembers whose trawler lost it (`gn.company`, set in `loseNet` from the
  trawl end in `stepTools`, saved by `oceanState`, restored by `loadOcean`; sim.js `GHOST` comment, `entangle`, `runScore`).
  Nets made outside a trawl (manual `loseNet`, tune.js) and nets from a save made before this change (no field) count as the
  player's.
- **The verdict weighs all scored bycatch** (`verdict({ ..., bycatch: g.bycatch + g.ghostBycatch })`). This was the
  implementing session's call. It changes the excluder bot's verdict mix (see Measurements), so it is listed for the owner
  below.
- **M8 choice 1 (owner): RUN.RUNOFF_PAY stays 0.6, final.** M8 choice 3 (owner): head office keeps respecting the protected
  area, final. Both are now marked final in the sim.js comments and the M8/M9 docs, with no code change.
- **M8 choice 4: shot 13 was re-shot on main (ae52d08).** The Pollute kind selector sits in the one-line setting row above the
  tool rows and does not wrap at 390 px (sandbox) or 360 px (sandbox and run). That is the 16 Nov phone toolbar. The item is
  closed in the docs. The screenshots sit in a temporary scratchpad, /tmp/claude-1000/s/496292378842/scratchpad/shot13-main/
  (13-pollute-phone.png, selwrap-390-sandbox.png, selwrap-360-sandbox.png, selwrap-360-run.png), and won't survive a reboot.
- **The smoke test's golden run now points at 3149bd5, not b0113aa** (tools/smoke.js `GOLDEN_REF`). The scripted run
  has the player lose a net, so the new score line moves its score (-4 -> -8). Everything else in that run is identical
  between b0113aa and the new code: counts, positions, deep, reef and water were all checked headless. The comment used to
  say "move it to the commit before that change", which can't work for a deliberate change; it now says "the commit that
  made that change".

## Measurements
`node tune.js 0 80 anthro bot=all seed=ghost80`, run on ae52d08 (before) and on the new sim.js + tune.js (after), from frozen
copies. Same seeds, and the ocean runs identically (every non-score column matches), so the differences are exact, not
noise. "Own-net protected" is the new tune.js column: protected animals drowned in the player's own lost nets, per run.

| bot | before (sd) | after (sd) | change | own-net protected |
|---|---|---|---|---|
| reserve | 60.9 (17.6) | 60.9 (17.6) | 0 | 0.0 |
| careful | 59.9 (14.9) | 59.9 (14.9) | 0 | 0.0 |
| measured | 50.9 (25.1) | 50.9 (25.1) | 0 | 0.0 |
| ballast1 | 47.0 (21.9) | 47.0 (21.9) | 0 | 0.0 |
| light | 46.7 (22.6) | 46.7 (22.6) | 0 | 0.0 |
| farmer | 42.3 (39.6) | 42.3 (39.6) | 0 | 0.0 |
| grazers | 37.4 (35.6) | 37.4 (35.6) | 0 | 0.0 |
| steward | 36.4 (11.7) | 36.4 (11.7) | 0 | 0.0 |
| excluder | 38.9 (15.4) | 35.9 (15.9) | -3.0 | 3.1 |
| dumper | 15.2 (27.4) | 15.2 (27.4) | 0 | 0.0 |
| industry | 2.4 (4.8) | 2.4 (4.8) | 0 | 0.0 |
| tidy | -2.5 (22.3) | -2.5 (22.3) | 0 | 0.0 |
| greedy | -6.4 (24.2) | -8.5 (25.2) | -2.1 | 2.1 |
| plunder | -74.8 (14.0) | -80.3 (15.3) | -5.5 | 5.5 |

- Only the three bots that trawl hard and leave their lost nets in the water lose points. Hauling up now pays: tidy (greedy
  that hauls every lost net) was 3.9 above greedy and is now 6.0 above.
- **Material verdict change: the excluder bot only.** "Every quota met. Some of what lived here..." went from 61 runs to 39,
  and "The fleet was fed. Turtles and sharks came up in the nets with the catch." from 15 to 39 (of 80). Its 7.0 netted
  protected animals plus 3.1 drowned now cross VERDICT.bycatch (10) in about half its runs. Its mean (35.9) now sits just
  under the steward's (36.4; RUN.STEWARD.score 36) and under grazers (37.4). No other bot's verdict counts changed.
- Raw output: /tmp/claude-1000/s/443921180871/scratchpad/anthro-before.txt and anthro-after.txt (temporary).

## Work Completed
- 3149bd5 feat(score): sim.js (`gn.company`, `g.ghostBycatch`, the score line, verdict input, oceanState), ui.js (HUD
  "protected caught n + m in lost nets"; the end-screen "Lost nets" row says how many protected animals died in the player's
  nets, on the score, and how many in head office's), coach.js (the ghost tip adds "A protected animal drowned in a net your
  trawler lost costs a point, like bycatch." in the run), tune.js (the new column), tools/smoke.js (3 checks: the net keeps
  its owner through a save and load; own vs head-office drowning scored right with the HUD line; the end screen's score line
  and row).
- 6ebf5fb test(smoke): GOLDEN_REF moved to 3149bd5, comment fixed.
- This commit: the docs that listed choices 1-4 as open now mark them closed or final (docs/plans/2026-11-02-m8-consequences.md,
  docs/plans/2026-11-09-m9-memory-release.md, and ten older handoffs in docs/summaries/), plus this handoff.
- Verification:
  - Full smoke on an idle machine: 217/218 before the golden move (the only fail was the golden run), 218/218 after it.
    A run started while both bot batches held the CPU failed follow/timelapse checks on timing (frame blobs not encoded in
    800 ms). Re-run idle, they all pass.
  - Real browser over http, phone 390x844 (touch) and desktop 1600x900 (mouse), seed ghost-ui. Real taps and clicks at
    coordinates pick the run, the Trawler and the water, and tap "Got it" through the queued tips. The run is fast-forwarded
    with step(). Checked: the HUD line, the coach tip text, the score line (-2 for 2 drowned; the parts sum to the score),
    the mixed "Lost nets" row (2 yours on the score, 2-3 head office's), no sideways scroll, no page or console errors.
- Fresh-context Opus review: one defect (the golden run, fixed as above) and one test robustness point (two new checks could
  abort the run instead of failing; guarded). The other points are listed below.
- This session started from an implementation left uncommitted by a session that crashed before the bot batches and the
  review finished. Everything above was re-run from scratch.

## Open Questions
Review points for the owner, numbered so each can be answered with fix, accept or defer:
- [ ] 1. **Does the verdict count lost-net bycatch?** It does now (see Decisions). That moves 24 of the excluder bot's 80
  runs to "Turtles and sharks came up in the nets with the catch". The wording is off for animals that
  drowned in a drifting net. Options: keep it, keep it and reword the line, or have the verdict look at netted bycatch only
  (sim.js `runScore`, one argument).
- [ ] 2. **The player can't tell their own lost nets from head office's.** Both look the same, and the hover label for both is
  "Lost net · click to haul it up" (render.js), but only the player's nets cost points. Option: "(yours)" / "(head office's)"
  in the label, or a tint. It fits the look pass.
- [ ] 3. **HUD wording.** With no netted bycatch the HUD reads "protected caught 0 + 2 in lost nets", and it doesn't say the
  nets are yours. Suggested: drop the zero part and say "your lost nets" (ui.js `updateHud`). This one is small.
- [ ] 4. **Generations: lost nets aren't cleared at a season start.** That is safe only because GEN.HEAL (300 s) is longer
  than GHOST.life (240 s), so every net frays during the heal. If either number changes, a season-1 net could cost season 2
  points. Option: clear `S.ghosts` in `beginSeason`, or note the dependency beside `GEN`. It can't happen with the shipped
  numbers.
- [ ] 5. **The excluder bot now averages under the steward** (35.9 vs 36.4; it was 38.9). The excluder still clearly beats
  greedy (+44). Is it fine that "greedy plus an excluder" no longer beats doing nothing? It still does in the bot's best runs.

## Next Steps
1. The owner answers Open Questions 1-5 per number.
2. Daily ocean (M9 part 7; plan docs/plans/2026-11-09-m9-memory-release.md), then the look pass (blind-review P2 list), then
   the M10 roadmap (the order proposed 2026-11-30).

## Files Modified
- sim.js: GHOST comment, MPA and RUNOFF_PAY "final" notes, score formula comment, `loseNet(x, y, company)`, `entangle`,
  `startRun` (ghostBycatch), `runScore` (score line, result field, verdict input), `oceanState` (company).
- ui.js: `updateHud` (HUD line), `showEnd` (the "Lost nets" row).
- coach.js: `hintChecks` (ghost tip, the run only).
- tune.js: `reportAnthro` (the "(yours prot)" column).
- tools/smoke.js: 3 new checks in `desktop`; GOLDEN_REF and its comment.
- docs/plans/2026-11-02-m8-consequences.md, docs/plans/2026-11-09-m9-memory-release.md, docs/summaries/SESSION-2026-11-02-m8-parts-1-3.md,
  -11-02-m8-part-4, -11-07-m8-part-5, -11-08-m8-score-shape, -11-09-m9-seeded-oceans, -11-21-photo-installable,
  -11-23-follow-animal, -11-23-generations, -11-23-timelapse: the M8 choices marked closed or final.
