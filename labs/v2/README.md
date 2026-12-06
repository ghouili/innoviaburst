# V2 lab — The Burst × The Living Blueprint

Isolated technical experiments. Not imported by the production build.

```bash
cd labs/v2
npm install
npm run dev            # http://localhost:5173
npm run build && npm run preview
CHROME=/path/to/chrome OUT=capture npm run capture   # screenshots + video
blender -b --factory-startup -P blender/burst.py -- ./blender   # Cycles still + GLB
```

Reports: `docs/v2/`.
