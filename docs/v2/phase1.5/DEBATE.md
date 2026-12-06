# Phase 1.5 agent debate · 6 Dec 2026

## Round 1: which sculpture

Three agents each argued for one variant. A judge then checked the disputed claims against the renders, the boards and `blender/burst.py`.

| Variant | Advocate's case | Judge's findings |
|---|---|---|
| 01 Lamella | The only one built to the sheet: 40 blades, 35° twist, 4:1. Clearest unfold, readable at 390 px | Claims held. Weak spot: the edge goes grey on ivory |
| 02 Ribbon | Richest motion, flowing like board 01 | Wrong on two counts: its ratio is 3.6:1, not 4:1, and board 01 shows a pleated fan, not ribbons. Turns to grey texture at small sizes |
| 03 Machined | Strongest silhouette in light theme, thickest blades | Contrast advantage is real. Cited a sheet material strip that does not exist |

**Verdict:** 01 Lamella, borrowing two traits from 03: blades thickened from 0.034 to 0.04, and darker faces where the blades turn away from the key light, so the silhouette holds on ivory. One orbit.

## Round 2: what to improve

An art director and a creative engineer each proposed six fixes, then attacked the other's list and agreed a final top 8.

**Agreed and done**
1. Hero spread along a near-horizontal axis (explode 1.15), larger composition, darker split band. Now reads like board 01.
2. Vermilion energy arcs in the hub gaps. No bloom, which could not be verified on a software renderer.
3. Mobile: the System stack lies horizontally and is capped, and the Product scene is clamped to fit the screen.
4. Product: mini torus removed at every width, thinner base.
5. Spark turned to a three-quarter view.
6. The poster for the current theme is preloaded before first paint, and the Blender poster was re-rendered to the new hero.
7. Screen reader: one visual description per chapter, plus a polite live region that announces the selected part.
8. Tablet and 320 px checked. Callouts are kept inside the viewport, and the chapter rail is hidden on very short or narrow screens.

**Cut after debate**
- Ivory ceramic fan in light theme. It would weaken the silhouette, the exact problem the judge flagged.
- Merging the 40 blades into one mesh. It risks the per-blade unfold, and draw calls are not the bottleneck. Moved to a later phase.
- Bloom pass and a third Product panel.

**Still open**
- At 768 the System stack sits small above the copy.
- A.05 Engineering core still has no on-object callout. It is listed in the parts list.
- The cinematic clip was recorded before round 2.
