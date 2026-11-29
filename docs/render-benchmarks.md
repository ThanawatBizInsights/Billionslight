# Render benchmarks

Episode: **EP001** (`phase5-blackout-sunny-day`), 2,468 frames = 82.27 s at 30 fps, 9:16.
All renders use software WebGL (`RENDER_GL=swangle`, no GPU). Memory is the peak for the
**whole machine** (Node, Chromium, ffmpeg) sampled every second, then the part above idle.

## GitHub Actions (ubuntu-24.04 standard runner, 4 vCPU / 16 GB, public repository = free)

| Run | Render | Frames | Job wall | Render (incl. encode) | Final encode | Avg fps | Peak memory (above idle) | Temp disk | MP4 | Result |
|---|---|---|---|---|---|---|---|---|---|---|
| [#1](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/46214997375) 2026-11-29 | draft 480×854, scene `blackout`, conc. 2 | 620 (20.7 s) | 133.7 s | 114.2 s | 0.6 s | 5.43 | 2,992 MB (1,727) | 385 MB | 1.5 MB | ✅ all 14 checks |
| [#2](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/46215320436) 2026-11-29 | **1080×1920** (preview sampling), scene `hybrid-backup` (cutaway + energy flows), conc. 2 | 529 (17.6 s) | 375.2 s | 354.0 s | 0.5 s | 1.49 | 5,279 MB (3,868) | 385 MB | 1.5 MB | ✅ all 14 checks |

Whole workflow run: #1 3 min 07 s, #2 7 min 07 s. Setup before rendering (apt, `npm ci`,
cached browser, typecheck + 161 tests) took about 45 s. CPUs differ between runs
(Xeon Platinum 8573C / EPYC 7763), so expect ±20 %.

No render errors. Warnings:
- placeholder voices on the runner, because Drive is not connected yet and approved voices are not on the runner (approved timing kept; expected);
- GitHub's notice that `actions/*@v4` run on Node 24 (harmless; upgrade the action versions later).

### Full 82-second episode: blocked until Drive is authorized

The closing scene shows the **official logo**. The logo files are git-ignored (public
repository), so the runner can only get them from Drive. The full-episode benchmark
runs right after the Drive self-test, with `benchmark=true`. Estimate from run #2
(the heaviest scene type):

| Full episode on Actions | Estimate |
|---|---|
| draft 480p | about 8 min render (≈ 5.4 fps), about 9 min job |
| final 1080p | about 28 min render (≈ 1.5 fps), plus −14 LUFS copy and checks, **≈ 30 min job** |
| Peak memory at concurrency 2 | about 5.3 GB of 16 GB, so no out-of-memory risk; concurrency 3 is possible |
| GitHub Actions usage | about 10 / 32 runner-minutes per draft / final, **$0** (public repository) |

## Comparison: Claude cloud session (4 cores / 15 GB, same software path)

| Render | Frames | Render time | s/frame | Peak memory |
|---|---|---|---|---|
| draft 360×640 (old preset), full episode | 2,468 | 243 s | 0.10 | 4.4 GB |
| preview 540×960 (old preset), full episode | 2,468 | 507 s | 0.21 | 4.5 GB |
| final 1080×1920, full episode | 2,468 | 1,373 s | 0.56 (1.8 fps) | 5.2 GB |
| draft 480×854 (new preset), scene `blackout` | 620 | 71.5 s | 0.12 (8.7 fps) | 1.7 GB |

The GitHub runner is about 20 % slower per frame at 1080p (1.49 fps vs 1.8 fps) and
about 35 % slower at draft size. Memory use is about the same.
