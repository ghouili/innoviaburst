# InnoviaBurst V2 — Motion Spec

## Phase 1.5 choreography
| Chapter | Burst state | Camera / placement |
|---|---|---|
| Hero | Fan open, hub 78% exploded, channel lit | Right side, axis tilted toward the viewer |
| 01 Spark | Assembled torus, core and orbit on | Head-on, right |
| 02 System | Fully exploded vertical stack, blueprint callouts | Left of the copy, callouts stacked in the free column |
| 03 Product | Burst shrinks away, Living Blueprint product rises in stages | Product on the right with annotations |
| 04 Impact | Assembled, core boosted, orbit on | Three-quarter view beside the headline |
| Footer | Assembled, calm | Right |

Intro: the spark ignites, then the torus unfolds into the fan over 3.2 s while the headline lines rise. Geometry changes first in each segment and the object travels later. Space toggles open and closed on the stage. Reduced motion skips the intro and the travel and snaps between states.


## 1. Story: Spark → System → Product → Impact

Scroll position maps to a continuous **chapter value** `c` (0 hero, 1 Spark, 2 System, 3 Product, 4 Impact, 5 Start). Each chapter is a keyframe. Between keyframes the state is interpolated with a **hold**, so the object settles while its copy is being read:

- Anchor of chapter *i* = section top − 38% of viewport height (state arrives as the copy arrives).
- Hold fraction = (section height − viewport) / segment length, clamped 0.08–0.7. The tall System section (220vh desktop, 150svh mobile) holds the exploded view longest.
- Eased with smoothstep inside the remaining part of the segment.
- The object then follows the target with critically-damped smoothing (k = 5.5, rotations k = 3.6), on top of Lenis smooth scroll (lerp 0.085).

| Chapter | Explode | Aperture | Burst | Spark | Grid | Object (desktop) | Surface |
|---|---|---|---|---|---|---|---|
| 0 Hero | 0 | 0.45 | 0 | 0.9 | 0 | right, size 1.14, ¾ view | base |
| 1 Spark | 0 | **0 (closed)** | 0 | **1.7** | 0.18 | right, size 1.22, face-on | base |
| 2 System | **1** | 0.5 | 0 | 1.0 | **1** | left, size 0.92, side view | base |
| 3 Product | 0 | user control | 0 | 0.6 | 0 | right, size 1.0 | inverse |
| 4 Impact | 0.1 | 1 | **1** | 1.3 | 0 | upper right, 0.74 | inverse |
| 5 Start | 0 | 0.35 | 0 | 1.0 | 0 | right, 0.7 | base |

- **Explode** moves every part along its authored vector, exported from Blender as glTF extras.
- **Aperture** rotates iris blades (C) or fan leaves (B) around their pivot.
- **Burst** throws parts out radially and spins blades.

## 2. Cinematic hero intro (3.0 s)

| Time | Event |
|---|---|
| 0.0 s | Black graphite. All parts scattered (explode +2.6, radial spread, random tilt) |
| 0.1–0.6 s | **Ignition**: the spark appears with a flash peak at ~0.5 s (glow ×2.2), then settles |
| 0.1–3.0 s | **Assembly**: parts fly home by layer (back → lens), 45 ms stagger per layer plus jitter, ease power2.inOut |
| 1.05 s | Headline lines rise from a mask (yPercent 110 → 0), 100 ms stagger, power4.out, 1.3 s |
| 1.6 s | Eyebrow, lede, CTAs and studio facts fade up 14 px, 80 ms stagger |

Reduced motion: no intro. The object is assembled immediately and copy is visible.

## 3. Ambient motion

- Idle sway ±0.06 rad yaw (period ~18 s).
- Spark pulse ±6% at 2.1 rad/s.
- The scroll cue line grows and fades every 2.2 s.
- Film grain on the backdrop: ±0.3% luminance.

## 4. Interactions

| Input | Behaviour |
|---|---|
| Mouse move | Object tilts toward the pointer (±0.32 yaw, ±0.18 pitch), damped k = 3 |
| Drag (mouse / touch / pen) | Rotates the object, with inertia decay 3.2/s and a slow drift home. Touch uses `touch-action: pan-y`, so vertical swipes still scroll |
| Hover part (System) | Raycast pick. Part category glows vermilion (emissive 0.22) and its callout leader turns accent |
| Click / tap part (System) | Pins that category (and its list item, `aria-pressed`) |
| Parts list hover / focus / click | Same as above, from the copy. On tablet and mobile this is the primary way to inspect parts, with a ring marker on the 3D part |
| Aperture slider (Product) | 0–100% opens the iris. Keyboard native |
| Stage focused (Tab) | ← → spin, ↑ ↓ tilt, Space/Enter open or close the aperture. Focus ring is drawn on the stage |
| Chapter nav / anchors | Lenis scroll, 1.6 s quartic ease. Focus moves to the chapter heading |
| Theme toggle | Circular reveal (760 ms, ease-in-out) from the toggle |

## 5. Theme transition and contrast

The theme transition never shows a blended mid-grey under text:

1. **Scroll transitions** between graphite and ivory chapters are hard edges. The WebGL backdrop paints each section's surface from its live DOM rect, so the edge moves with the content and each text block always sits on its own surface.
2. **The manual theme toggle** uses the View Transitions API with a circular `clip-path` reveal. Every pixel shows either the complete old theme or the complete new one.
3. **The header** switches surface instantly when a section boundary crosses it, and gets an opaque backplate once the page scrolls.
4. **Copy blocks** carry a feathered surface scrim.
5. **Overlap veil:** every frame, each visible copy block is tested against the object's on-screen footprint (radius grows with explode and burst). On overlap a solid surface pane with a feathered edge fades in behind that copy (320 ms). The pane is off whenever there's no overlap, so the object stays fully visible.
6. **Travel windows:** horizontal travel between chapters starts late in the segment (Spark→System 35%, System→Product 60%, Product→Impact 30%, Impact→Start 40%), so the object waits for the outgoing copy before crossing the frame.

Fallback: browsers without View Transitions switch instantly (still no mid-grey).

## 6. Durations and easing tokens

`--dur-1` 160 ms (hover), `--dur-2` 320 ms (state), `--dur-3` 640 ms, `--dur-4` 1100 ms. `--ease-out` cubic-bezier(0.16, 1, 0.3, 1), `--ease-in-out` cubic-bezier(0.65, 0, 0.35, 1).

## 7. Recordings

`docs/v2/phase1/motion/`:

- `intro-desktop-dark.mp4`
- `journey-desktop-dark.mp4`
- `journey-mobile-light.mp4`
- `theme-toggle-mobile.mp4`

The first three are **frame-stepped**: each frame is rendered deterministically and assembled at 30 fps, because the software renderer here cannot play the page in real time. They show the choreography as authored, not a measured frame rate. The theme toggle clip is a real-time capture.
