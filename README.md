# Billionslight Animation Studio

Programmable low-poly 3D animation engine that turns Thai educational scripts
about solar energy and electricity into vertical (9:16) and landscape (16:9)
videos. Built on Remotion + React Three Fiber; episodes are validated JSON,
every frame is deterministic.

> **Status:** Phases 1–5 approved; EP001 delivered. Production runs entirely in the
> cloud: Claude Code prepares episodes, **GitHub Actions renders them and delivers the
> videos as downloadable artifacts** (no external storage). Project rules: `CLAUDE.md`.

## Cloud production (default)

GitHub → **Actions** → **Render episode** → **Run workflow** (episode, quality, aspect).
When the run is green, open it and download the artifact named like
`BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01` (MP4, thumbnail, Thai script, subtitles).
Artifacts expire (test 3 · draft 7 · preview 14 · final 30 days): download and archive
them yourself. Details: `docs/cloud-rendering.md`, `docs/production-workflow.md`.

## Requirements

- Node.js ≥ 20 (tested on 22), npm
- macOS (Intel) or Linux. FFmpeg/ffprobe recommended (`brew install ffmpeg`) —
  ffprobe is used to verify renders. Remotion bundles its own FFmpeg.
- No Blender, no GPU requirement, no paid services required.

## Local development (optional)

```bash
npm install
cp .env.example .env
npm run doctor
npm test && npm run typecheck
npm run render:test:draft     # 480×854 draft
npm run render:test           # 1080×1920 final
npm run studio                # interactive preview (Remotion Studio)
```

Outputs go to `renders/<episode>/`; metrics are appended to
`renders/render-log.jsonl`. A render is only reported as successful after
ffprobe verifies codec (H.264 + AAC), resolution, fps and frame count.

### Render settings (env)

| Var | Default | Notes |
|---|---|---|
| `RENDER_GL` | `angle` on macOS, `swangle` on Linux | `swangle` = software GL for machines without a GPU |
| `RENDER_CONCURRENCY` | cores−1, max 3 | lower to 2 if the Mac gets hot / memory-bound |
| `BROWSER_EXECUTABLE` | (auto-download) | path to Chrome Headless Shell if download is blocked |

## Making an episode

1. Copy `src/episodes/foundation-test.episode.json`.
2. Edit scenes: environment ID, lighting preset, camera keyframes/preset,
   characters (cast + clips + lookAt), electrical scenario keyframes, overlays.
3. `node scripts/render.mjs Episode --episode=src/episodes/<file>.json --quality=draft`

Schema: `src/schemas/episode.ts`. Asset libraries: see `CLAUDE.md`.

## Docs

- `docs/architecture.md` — architecture, decisions, pinned versions
- `docs/electrical-accuracy.md` — encoded electrical rules, validation stage
- `docs/phase-1-report.md` — Phase 1 results, metrics, roadmap, limitations
- `docs/cloud-rendering.md` — GitHub Actions rendering and artifact delivery
- `docs/storage-and-security.md` — where things live, public-repository rules
- `docs/production-workflow.md` — approval gates, iPad/Mac download steps
