# InnoviaBurst V2 — Phase 1 prototype

Isolated from the production app (own package.json, not built by the root project). `noindex`.

```bash
npm install
npm run dev                         # http://localhost:5173  ?variant=A|B|C  ?q=low|high  ?reduced
npm run build && npx vite preview --port 4175
```

| Path | What |
|---|---|
| `src/tokens.css` | Design tokens (dark/light by surface) |
| `src/style.css` | Layout and components, desktop / 1024 / tablet / mobile compositions |
| `src/stage.js` | Three.js stage: studio environment, surface backdrop shader, sculpture choreography, picking, quality tiers |
| `src/main.js` | Scroll → chapter mapping, Lenis, intro, interactions, Living Blueprint annotations, theme |
| `public/models/` | Optimised sculpture GLBs (meshopt, parts preserved) |
| `blender/sculpt.py` | Generates, renders and exports the three sculpture variants |
| `qa.mjs` · `states.mjs` · `perf.mjs` · `record.mjs` | Browser QA, interaction states, performance probe, frame-stepped motion capture (set `CHROME=` to a Chrome binary) |

Docs: `docs/v2/`.
