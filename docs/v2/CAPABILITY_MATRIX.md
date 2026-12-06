# InnoviaBurst V2 — Capability Matrix

Audit date: 6 Dec 2026 · Session: Claude cloud workspace (Linux VM) · Branch: `v2/readiness-lab`

Legend
- **TESTED** — available and a functional test passed in this session
- **UNVERIFIED** — listed and reachable, but not exercised (would spend credits, create content, or was out of scope)
- **MISSING** — not present
- **BLOCKED** — present but the environment stops it
- **DESKTOP** — only usable from Walid's desktop workstation (D:\claude-ultimate-workstation)

## Core engineering

| Capability | Status | Test performed / evidence |
|---|---|---|
| Terminal (bash) | TESTED | All audit commands ran |
| Filesystem (read/write, 61 GB free) | TESTED | Lab, captures, Blender output written |
| Node.js 22.23 + npm 10.9 / pnpm 10.28 / yarn 1.22 / bun 1.4 | TESTED | `npm i` of 260 packages in 27 s |
| Python 3.13 + pip | TESTED | Scripts used for GLB inspection and edits |
| Docker 29.9 (client) | UNVERIFIED | Binary present, daemon not exercised |
| Install trusted deps from npm / PyPI | TESTED | registry.npmjs.org, pypi.org return 200 |
| Git clone of InnoviaBurst repo | TESTED | `ghouili/innoviaburst` cloned (3 branches fetched) |
| Git local branch + commit | TESTED | `v2/readiness-lab` created from `production` |
| Git **push** to GitHub | BLOCKED | Claude GitHub App not installed on the repo. Push refused by session proxy |
| `gh` CLI (issues, PRs) | BLOCKED | `GH_TOKEN` in the VM is invalid |
| Run production build of current site | TESTED | `npm run build` → exit 0, 44 prerendered HTML pages |

## Browser, screenshots, visual QA

| Capability | Status | Test |
|---|---|---|
| Headless Chrome 158 (Chrome for Testing) | TESTED | Launched via Playwright |
| Playwright 1.63 (screenshots, scroll, viewports) | TESTED | 9 screenshots desktop 1440×900 + mobile 390×844 |
| Playwright video recording | TESTED | 22 s scroll recording, converted to MP4 |
| WebGL 2 in headless Chrome | TESTED (software) | ANGLE → Vulkan → llvmpipe. Float render targets OK, max texture 16384 |
| WebGL 1 context | MISSING | Not exposed in this build (WebGL 2 covers Three.js) |
| WebGPU | MISSING | `navigator.gpu` undefined (no GPU) |
| Real-GPU frame-rate measurement | BLOCKED | No GPU. Software renderer gives ~21 fps, not representative |
| Lighthouse / axe (production repo scripts `qa:lh`, `qa:axe`) | UNVERIFIED | Scripts exist in repo, not run in this audit |
| Claude in Chrome (your real Chrome) | BLOCKED | Extension available, **0 browsers connected** |
| Built-in browser / computer use on your PC | DESKTOP | Device bridge: "device not connected" |

## Creative technology

| Technology | Version | Status | Test |
|---|---|---|---|
| Three.js | 0.187.0 | TESTED | Physically-based metal sculpture, PMREM env, ACES tone mapping, 44 parts, 5.6k tris |
| GSAP + ScrollTrigger | 3.15.1 | TESTED | Scrubbed 4-state timeline driving explode / blueprint / material |
| Lenis smooth scroll | 1.3.30 | TESTED | Wired to ScrollTrigger, video recorded with wheel input |
| Vite | 8.4.1 (lab) / 5.4 (prod) | TESTED | Lab builds in ~0.3 s |
| React Three Fiber / drei | 9.8.2 / 10.7.9 | UNVERIFIED | Installed only. Proof used vanilla Three.js |
| Motion (ex-Framer Motion) | 15.0.1 | UNVERIFIED | Installed only |
| Custom GLSL / shaders | — | TESTED (indirect) | Three.js PBR + line shaders compiled under SwiftShader. No hand-written shader yet |
| Context7 (live library docs) | — | TESTED | Resolved `/mrdoob/three.js` |

## 3D asset pipeline

| Capability | Status | Test |
|---|---|---|
| Blender 5.2.5 LTS (headless) | TESTED | Official build from blender.org, SHA-256 verified, Python script built a 30-part sculpture |
| Cycles CPU render | TESTED | 960×600, 24 spp + denoise in ~10 s |
| GLB export from Blender | TESTED | 30 nodes, 122 KB |
| gltf-transform 4.5.1 (meshopt) | TESTED | 122 KB → 35 KB keeping parts. **Default `optimize` merged 30 parts into 2 nodes**, which would break the exploded view. Use `--join false --flatten false --instance false` |
| Existing repo assets (`test01.glb` 5.7 MB, robot `.FBX` 3.7 MB) | UNVERIFIED | Only on stale `development` branch, not in production |
| Blender with GPU (EEVEE realtime, OptiX) | DESKTOP | No GPU here |
| Higgsfield generate_3d / scene builder | BLOCKED | Account has 0 credits (free plan). Purchase not allowed in this audit |

## Image and video

| Capability | Status | Test |
|---|---|---|
| ffmpeg 6.1 | TESTED | WebM → H.264 MP4 |
| ImageMagick 6.9 | TESTED | Contact sheets, JPG compression |
| Figma MCP | TESTED | `whoami` OK: Full seat, Starter plans, Code Layers enabled |
| Hugging Face MCP | TESTED | Authenticated `walidghouili` (OAuth token expires 6 Dec 13:37 UTC) |
| Higgsfield (image/video/3D gen) | BLOCKED | 0 credits. 3 free "Isekai" cameo gens only, not useful here |
| Adobe (Firefly, Express, fonts, image edit) | UNVERIFIED | Connector listed, not called |
| Canva, Pikes, Descript, OpusClip, sync.so, VideoDB | UNVERIFIED | Listed, not called (credit-consuming or out of scope) |
| Remotion skills | UNVERIFIED | Skill available, not run |
| Local video stack (HyperFrames, Resolve MCP, video-use) | DESKTOP | Lives on the workstation |

## Orchestration

| Capability | Status | Note |
|---|---|---|
| Subagents (Agent tool) | UNVERIFIED | Available, not spawned in this audit |
| Task list | TESTED | Used for this audit |
| Scheduled tasks (cloud) | UNVERIFIED | Tool available |
| Artifact publishing (Design, Data, Docs, Slides, Whiteboard, Design System types) | TESTED | Types listed |
| Long background jobs after reply ends | BLOCKED | Background processes stop a few minutes after a reply. Work continues turn by turn, files persist up to ~30 days |
