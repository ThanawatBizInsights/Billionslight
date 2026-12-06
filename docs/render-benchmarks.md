# Render benchmarks (measured)

Source: GitHub Actions job/step records and each run's `RenderReport.json` (reports artifact), collected
read-only in the Phase 6 audit on 2026-12-06. All runs: `ubuntu-24.04` standard runner (4 vCPU,
16 GB, free for public repositories), software WebGL (`RENDER_GL=swangle`), concurrency 2, one machine.
fps = frames ÷ frame-rendering seconds. "Render step" includes encode and outro.

## Episode renders (EP001–EP004)

| Run | Episode | Quality | Frames | Render step | Job wall | fps | Peak RAM | CPU |
|---|---|---|---|---|---|---|---|---|
| [47600788444](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47600788444) | EP004 9:16 | final 1080p | 4,842 | 2,419 s | 42 m 02 s | 2.11 | 7,619 MB | Xeon 6975P |
| [47279206870](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47279206870) | EP003 9:16 | final | 3,772 | 2,206 s | 38 m 30 s | 1.81 | 8,566 MB | Xeon 6975P |
| [47279920084](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47279920084) | EP003 16:9 | final | 3,772 | 1,991 s | 35 m 03 s | 1.99 | 8,720 MB | Xeon 6975P |
| [46421798083](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/46421798083) | EP002 9:16 | final | 3,318 | 2,200 s | 37 m 52 s | 1.58 | 6,943 MB | EPYC 9V74 |
| [47467326457](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47467326457) | EP002 16:9 | final | 3,318 | 2,484 s | 42 m 51 s | 1.40 | 6,885 MB | EPYC 9V74 |
| [47467324389](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47467324389) | EP001 16:9 | final | 2,486 | 1,041 s | 19 m 02 s | 2.54 | 5,404 MB | Xeon 6975P |
| [47598679573](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47598679573) | EP004 9:16 | preview 720p | 4,842 | 1,288 s | 23 m 12 s | 3.98 | 7,075 MB | Xeon 6975P |
| [46811739466](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/46811739466) | EP003 9:16 | preview | 3,772 | 1,005 s | 17 m 41 s | 3.97 | 7,951 MB | EPYC 9V45 |
| [47292293569](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47292293569) | EP002 16:9 | preview | 3,318 | 1,376 s | 24 m 01 s | 2.54 | 6,432 MB | EPYC 7763 |
| [47292289435](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47292289435) | EP001 16:9 | preview | 2,486 | 539 s | 10 m 20 s | 4.99 | 4,945 MB | Xeon 6975P |
| [47295490664](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47295490664) | EP001 16:9 | preview v02 | 2,486 | 860 s | 15 m 47 s | 3.09 | 4,885 MB | EPYC 9V74 |
| [47467328727](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47467328727) | EP004 9:16 | draft 480p | 4,604 | 956 s | 17 m 04 s | 4.96 | 6,875 MB | EPYC 7763 |
| [46392754603](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/46392754603) | EP002 9:16 | draft | 3,318 | 414 s | 8 m 28 s | 8.91 | 6,189 MB | Xeon 6975P |

## Where the time goes (finals)

- Frame rendering is 88–95 % of every final job.
- Setup (checkout, vault, apt, `npm ci`, browser): 28–73 s. Typecheck + tests: 7–14 s.
- Final H.264 encode: ≈ 2–3 s. Bundling: ≈ 13 s.
- Outro append: 38–96 s (re-encodes the whole video once).
- Quality checks: 13–28 s. Package + upload: 3–6 s.
- No out-of-memory retries in any report; no render failures since 2026-11-29 (two configuration failures
  that day stopped before rendering).
- CPU model varies between runs; EPYC 9V74 runners were the slowest (1.40–1.58 fps at 1080p).
- Total Actions time for the 21 render runs (2026-11-29 → 2026-12-06): 370 job-minutes, $0.

## Stage C benchmarks

Concurrency (1–4) and parallel-machine (1 / 2 / 4) results are added here once the owner has reviewed
them. Workflows: `render-benchmark.yml`, `render-parallel.yml` (prototype, not the default).
