# V2.1 regression suite: notes and test corrections

The suite (`tests/e2e`, Playwright) was written **before** the fixes and run against the unchanged production
build (`0495bb8`) first. 11 tests passed and the rest failed for the reported defects; the raw output is in
`evidence/baseline-test-run.txt`. Every fix was then verified against the same assertions.

Where a test itself was wrong, it was corrected, and the correction is recorded here. No assertion was
loosened to get a pass. Where a correction made a test stricter, that is noted too.

| Test | What was wrong with the test | Correction | Stricter or looser |
|---|---|---|---|
| `axe WCAG 2.2 AA` (a11y) | Ran 300 ms after forcing reveals, while fades take 700 ms, so contrast was judged on half-faded text (false `color-contrast` on /lab). | Transitions and animations are switched off before the scan. | Same rule set, on the settled page. |
| `NOJS-6` (stage) | Required the lede's opacity to stay above 0.9, but its designed resting opacity is 0.86, so it could never pass. | Threshold 0.8. A re-hide still drops it to 0 and fails (the baseline did). | Same intent. |
| `THM-5` (theme) | Read a `.dark` class; the React pages use `data-theme` like V2. | Reads `data-theme` on both stacks. | Same intent. |
| `NOJS-4` (nojs) | Expected the light poster without JavaScript, but without JavaScript the page is always the dark theme. | Expects the dark poster for both OS preferences. | Same intent. |
| `WGL-2` (stage) | Counted the hint as shown from the `on` class, ignoring `gone` (hidden). | Shown = `on` and not `gone`. | Same intent. |
| `WGL-6` (stage) | Fixed 3 s wait after a rail click whose scroll alone can take 2.2 s. Then, on the first GitHub CI run (48477922054), flaky: the drawn build was 0.75 after 8 s because the stage caps a frame's step at 50 ms and CI's software rendering draws few frames per second. | Checks the build **target** (the value the defect left at 0.62) within 8 s, then the drawn build within 30 s; callouts within 4 s. | Same thresholds; more time only for the eased drawing. |
| `NOJS-1` (nojs) | Counted `display:none` (a deliberate responsive choice, e.g. the coordinates line on short screens) and the multi-step controls deliberately not offered without a script (`.js-only`) as "hidden content". | Counts text hidden by opacity or visibility only (what the reveal gate does), and skips `.js-only`. | Same intent. |
| `FORM-7/8` (forms) | Reloaded the form between attempts, but answers survive a reload by design, so it landed on step 4. | Clears session storage before each attempt. | Same assertions. |
| `PATH contact` (content) | Clicked a link while its row was still sliding in (700 ms) and missed it. | Waits for the reveal before clicking. Verified by hand that a settled click navigates. | Same assertion. |
| `PATH … Services navigation` (content) | Read the React menu items straight after the click, sometimes before the menu opened or before hydration. | Waits for network idle, then for the menu items. | Same assertion. |
| `LAY-3/4` (layout) | Judged visibility from the element's own opacity, so statistics whose row had already faded to 0 counted as overlapping. | Effective opacity (the element and its ancestors). | Same 2 % threshold. |
| `LAY-6/7` (layout) | Flagged tabs inside a deliberate horizontal scroller (Training track tabs). | Skips elements inside an `overflow-x: auto/scroll` ancestor. | Real overflow is still caught (FR Works at 320 px was found and fixed). |
| Links to anchors (content) | Expected `/en/capabilities/#web`; the integration step writes the site's canonical `/en/capabilities#web`. | Expects the canonical form. Links, JSON-LD `@id` and the React menu were aligned to it. | Same intent. |
| `RM-2` (a11y) | **Stricter.** Under SwiftShader the stage runs its "soft" tier, which has no ambient motion, so the first version passed whether or not the toggle worked. | Forces the `low` tier (`?q=low`), holds the frame-time guard, requires drawing before the pause (control run: 45 renders in 3 s), none after, at the same chapter, and checks the choice survives a reload. Uses the keyboard. | Stricter. |

## First GitHub CI run (Linux, 2 workers)

Run 48477922054 on the pull request: lint, types, build and static checks passed; end-to-end 93 passed, 1 flaky
(`WGL-6` at 1024, above), 1 failed: `LAY-2` French cookie banner at 1024x768, description column 233 px against
the 240 px minimum (Linux font metrics). That was a real, narrow layout margin, so the **product** was fixed, not
the test: the banner now goes side by side only from 1280 px (`xl`), and a 1280x800 French case was added.

## Second CI run (48480227956): green, 94 passed, 2 flaky

Both passed on retry; both were timing on CI's slow software rendering, and both tests were tightened in how they
wait, not in what they require:
- `RM-2`: 2 frames drawn in the "paused" window while the chapter move was still easing. The test now waits until
  drawing stops (up to 20 s) before the 3 s zero-frames check. Without the pause the drawing never stops, so that
  wait fails on its own.
- `WGL-6` 1440: the build target was right but the callouts were not drawn yet after 4 s; they now get the same
  30 s as the drawn model.

## Final-commit CI run (48486431132, on 8311af5): green, 98 passed, 1 flaky

`WGL-7` failed once, then passed on retry. The test's wait was one-sided (`top >= -2`), which is already true the
moment the viewport shrinks (the System section then sits 90 px *below* the top), so the exact `|top| <= 2` check
ran before the re-anchor had happened on CI's slower renderer. The product re-anchors (the retry passed); the
test now waits for the real condition, `|top| <= 2`, with the same 8 s limit. Not re-run locally (no browser or
server started, by request); verified by the next CI run.

## RM-2 on slow CI runs (48510324399, 48512971733)

The pause-motion test failed its precondition on some runs: no idle-motion frame was seen in 1.5 s before the
pause. Two causes, both of the environment: (1) the frame-time guard stepped the forced `?q=low` tier down to
"soft", which has no idle motion; a forced tier is now left alone (QA-only parameter); (2) on a CI CPU renderer a
single "low" frame can take over a second, so the test now waits up to 15 s to *observe* idle motion. It also
waits for network idle before measuring, because a late texture causes a one-off redraw. The requirements are
unchanged: idle motion before the pause, exactly zero renders for 3 s while paused, tier still "low", choice
persisted.

## How to run

```
npm run build
PREVIEW_PORT=5055 node scripts/preview-server.mjs        # one server
sh scripts/test-one.sh <spec> [grep]                     # one spec, one worker, report saved to evidence/test-runs
npm run test:e2e                                         # everything (CI uses this)
```

Memory: WebGL runs on the CPU (SwiftShader). On this 16 GB machine, run one spec at a time with one worker
(`scripts/test-one.sh`); CI uses two workers.
