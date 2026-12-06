# Agent critique round · 6 Dec 2026

Walid asked for agents to critique and improve everything, and for the home "03 Product / Until it becomes a product" chapter to become immersive and interactive like the Living Blueprint image (`references/10-living-blueprint-product-target.png`).

Three critics reviewed the whole site independently: an art director, an interaction and UX lead, and a creative engineer. Their lists overlapped on the Product scene, which all three ranked first.

## Product chapter, rebuilt (`labs/v2/src/product.js`)
- **Model.** The scene is built as an architectural model:
  - a stone slab, a graphite slab and an engineering grid
  - a perforated ceramic block
  - a glass cage with three shelves and two walls (fake glass, no transmission pass)
  - a titanium pipe frame with lit joints
  - vermilion pipes along the base
  - three panels: Digital Product with an area chart, a glass panel carrying a sheaf of 16 orange flow lines, and AI Workflow with nodes and a play button
- **Assembly.** The parts rise into place in stages as the chapter arrives.
- **Scroll.** The chapter is now pinned on desktop. Scrolling through it lifts the layers apart into the exploded view, and the "Digital product (exploded)" label appears.
- **Interaction.**
  - Hover or tap a panel, or use the A.01–A.03 buttons in the copy, and that part comes forward and grows slightly. The other panels dim and its callout lights.
  - Data flow speeds up the pulses and brightens the pipes.
  - The pointer tilts the model (parallax) and drag turns it.
  - "Explode the view", Space or Enter toggles the exploded view.
  - The selected part is announced to screen readers.
- **Phones.** The block is taller than the screen, so the chapter scrolls normally and the button drives the explode.
- **Reduced motion.** Pulses and light flicker stop, and changes snap.

## Going further (round 2)
- **Blueprint build-up.** As the chapter arrives, orange wireframe outlines of every slab, shelf and panel appear first, a scan plane sweeps upward, and each solid part rises into its outline.
- **Live data.** Glowing packets travel along all 16 flow lines and the three base pipes (66 in total, instanced). They speed up when Data flow is selected.
- **Live screens.** The Digital Product chart keeps moving, and the AI Workflow panel runs a request → AI → review cycle. Both canvases redraw about 8 times a second, only while the product is on screen, and stay still under reduced motion.
- **Inspect.** Selecting a part leans the camera toward it and zooms in slightly (less when exploded). A one-line description of what we build at that layer appears under the list and is announced to screen readers, in EN and FR.
- **Cursor light.** A soft warm light follows the pointer across the glass, and gets brighter on the selected part.
- **Lighter.** The 16 flow lines are merged into one mesh. Home mobile draw calls dropped from 174 to 168 despite the new effects.

## Applied from the critiques
- Footer link back to the home story (↖ The Burst) on every inner page.
- A first-visit hint chip on the home stage (drag, Space), hidden after the first interaction, scroll or 7 s.
- Coordinates line in the home hero, and the `/////` lead cell on the story rail, from the board.
- Anchors clear the fixed header (`scroll-margin-top`). Focus outline on work rows sits inside the card.
- The language switch keeps the current section.
- Light-theme renders get a contact shadow. On mobile, renders are capped so the copy stays near the top.
- Work screens tilt slightly in perspective and straighten on hover. Offer cards light their top rule on hover.
- About uses the exploded render in grayscale instead of repeating Spark.
- Lab: on mobile the Kinetic Form canvas comes before its controls. Material Study takes touch. Both canvases pause when off screen or in a hidden tab, and survive a lost WebGL context.
- Capabilities simulation: choose a Billing, Support or Sales sample request.
- Intake answers survive a reload for the session, and are cleared after a successful send.
- Home stage shows the poster if the WebGL context is lost, and recovers on restore.
- Non-active theme renders load lazily, so the second variant is no longer downloaded upfront.
- The French build now fails on any untranslated string.
- SEO, all kept `noindex` until launch:
  - canonical, hreflang (with x-default), Open Graph and Twitter tags on every page
  - 1200×630 OG images in EN and FR
  - `robots.txt` set to disallow
  - `sitemap.xml` with both languages

## Checked and not needed
- The home intro headline already skips its animation under reduced motion.

## Deferred, with reasons
- Dynamic import of three.js on home after first paint: the poster already covers first paint. Worth doing before launch.
- Strict CSP: two small inline scripts (theme pre-paint, poster) need hashing at launch.
- Instancing the product frame and merging the flow tubes: home mobile draw calls are now 174, up from 137, because of the richer product. It renders, but should come down before launch.
- Glass panels behind the Capabilities render: a medium design task, after Walid reviews the new Product.
- `data-i18n` keys for short ambiguous strings: the build now fails loudly instead.
