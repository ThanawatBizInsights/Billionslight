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
| [47747636726](https://github.com/ThanawatBizInsights/Billionslight/actions/runs/47747636726) | EP001 16:9 | final + outro (gate test 2026-12-07; waited 2 m 25 s for the owner's approval) | 2,706 | 1,079 s | 20 m 54 s | 2.29 | 5,404 MB | Xeon 6975P |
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

## Stage C benchmarks (measured 2026-12-06, commit 490c958, old 41c955f)

No paid credits, no finals, no paid runners; EP004 approved voices + timing lock (vault v5, pinned).

### Concurrency on one runner (`render-benchmark.yml`, run 47642320443, preview 720p)

All four scenes ran on AMD EPYC 7763 runners (4 vCPU, 16 GB). Software GL (swangle) already loads the CPU
to 84–91 % at concurrency 1.

| Scene | Frames | c1 fps | c2 fps | c3 fps | c4 fps | Peak RAM c1 → c4 |
|---|---:|---:|---:|---:|---:|---|
| s01-hook | 506 | 2.15 | **2.21** | 2.15 | 2.12 | 2.9 → 2.3 GB |
| s03b-backup | 316 | 2.07 | **2.12** | 2.07 | 2.03 | 2.9 → 2.9 GB |
| s04-essential | 521 | 1.94 | **2.10** | 2.06 | 2.03 | 5.2 → 5.8 GB |
| s07-grid-returns | 494 | 2.05 | **2.18** | 2.14 | 2.11 | 4.9 → 5.6 GB |

Concurrency 2 is best (+3–8 % over 1); 3 and 4 are slower and use more memory. Keep `RENDER_CONCURRENCY=2`.
Videos are not bit-identical between levels or runs (software-GL rounding); see quality below.

### EP004 preview on 1, 2 and 4 machines (4,842 frames incl. outro)

| | Single (render-episode) | Parallel ×2 | Parallel ×4 |
|---|---|---|---|
| Run | 47642322536 | 47642324300 | 47642326423 |
| Runner CPU(s) | Xeon 6975P-C | EPYC 7763 + EPYC 9V45 | 4 × Xeon 6975P-C |
| Workflow wall time | **23 min 37 s** | 24 min 20 s | **12 min 48 s** |
| Slowest render leg | 1,251 s (3.68 fps) | 1,102 s (2.13 fps, slow CPU) | 358 s (3.39 fps) |
| Setup per leg | ≈ 90 s (workflow − job wall) | 38 s | 54–70 s |
| Transfer (segments → assembler) | — | 5 s | 2 s |
| Assembly: audio / join / outro | — / — / 50 s | 124 / 9 / 49 s | 162 / 12 / 67 s |
| Job-minutes (sum of jobs) | 23.6 | 34.5 | 32.4 |
| Peak RAM per machine | 7.1 GB | 6.9 GB | 6.8 GB |
| Avg CPU per render machine | 96 % | 96–97 % | 94 % |
| Quality checks | 15/15 | 15/15 | 15/15 |

Actions minutes cost $0 (public repository, standard runners).

### Output quality (compare-videos.mjs, against the single-machine render)

| Comparison | Frames | SSIM avg / min | PSNR avg / min | Joins | Audio sync |
|---|---|---|---|---|---|
| Single v01 vs single v02 (run-to-run noise) | 4842 = 4842 | 0.9990 / 0.9948 | 53.1 / 44.3 dB | — | 0 ms |
| Parallel ×2 vs single | 4842 = 4842 | 0.9975 / 0.9911 | 48.5 / 43.7 dB | 1 join, not worse than neighbours | 0 ms |
| Parallel ×4 vs single | 4842 = 4842 | 0.9971 / 0.9888 | 48.2 / 42.8 dB | 3 joins, not worse than neighbours | 0 ms |

The lowest-SSIM frames (1476–1481) are inside a cross-fade, mid-segment, not at a join. Differences are
edge-level compression noise, invisible at normal viewing (amplified ×12 in the review frames).

### Failure recovery (run 47643608665, draft, 4 runners, segment 2 forced to fail once)

Attempt 1: segment 2 failed, segments 0/1/3 succeeded, assembly was skipped (no partial video).
"Re-run failed jobs" (attempt 2) re-rendered only segment 2 (3 min 51 s) and reused the other three
segment artifacts; assembly passed all checks (4,604 frames, A/V offset 0 ms). Extra cost of one failed
segment ≈ 8 min (re-render + assembly) instead of a full re-render.

### Findings

1. Four machines cut a preview from ≈ 24 to ≈ 13 minutes (1.85×) at +37 % job-minutes, with quality
   equal to normal run-to-run variation.
2. Runner hardware varies 2× (EPYC 7763 ≈ 2.1 fps vs Xeon 6975P-C ≈ 3.7 fps vs EPYC 9V74 ≈ 6.5 fps at
   480p); the slowest leg sets the wall time. Two machines gained nothing in this run because one leg got
   a slow CPU. More, shorter legs reduce that risk.
3. Assembly is serial: audio (124–162 s) + outro (49–67 s). Rendering audio in its own parallel leg would
   save ≈ 2–2.5 more minutes.

`render-episode.yml` stays the production workflow and the fallback. Parallel rendering is a prototype
for drafts and previews and is not the default until the owner approves.

## Default path + parallel audio (owner D1/D2, measured 2026-12-07)

EP004 9:16 preview through `render-episode.yml` with `engine=auto` (the new default): `plan` → `parallel`
(4 segment runners + 1 audio leg) → `assemble`. Run 47745104672, commit 330d103 (old 1dcc532), artifact
`BL_EP004_Hybrid_Blackout_TH_9x16_PREVIEW_v03` (kept until 2026-12-21).

| | Single (render-episode, before) | Parallel ×4, audio in assembly (Stage C) | **Parallel ×4 + audio leg (default now)** |
|---|---|---|---|
| Run | 47642322536 | 47642326423 | **47745104672** |
| Workflow wall time | 23 min 37 s | 12 min 48 s | **12 min 9 s** run time (−49 % vs single) |
| Slowest render leg | 1,251 s | 358 s | 500 s (an EPYC 7763 leg, 2.40 fps; the Xeon legs ran 324–360 s) |
| Audio | inside the render | 162 s inside assembly | **120 s on its own runner, beside the segments** |
| Assembly: audio / join / outro | — / — / 50 s | 162 / 12 / 67 s | **0 / 9 / 48 s** (assemble job 2 min 24 s) |
| Job-minutes (sum of jobs) | 23.6 | 32.4 | 36.8 |
| Quality checks | 15/15 | 15/15 | **15/15** |

The parallel-runner CPU mix (Xeon 6975P-C / EPYC 9V74 / EPYC 7763) decides the slowest leg; the audio leg removed
≈ 2.7 min from the critical path, which a slow leg partly ate back in this run. On four equal Xeon legs the
expected wall time is ≈ 10 min.

### Audio and sync (D2)

| Check | Result |
|---|---|
| Audio source used | `parallel-audio-leg` — timed-episode hash, file SHA-256 and duration (153.467 s = 4,604 frames) verified before use |
| Same sound as rendering it in the assembly? | **Bit-identical** decoded PCM vs the Stage C ×4 render (audio rendered inside the assembly) |
| vs single-machine render | loudness identical (−20.2 LUFS integrated, LRA 7.0 LU, true peak −2.3 dBFS); residual −61.6 dB RMS (run-to-run single v01/v02: −68.3 dB); cross-correlation 1.00, offset 0 ms |
| A/V sync (QC) | dialogue offset +0 ms, correlation 0.90 |
| Subtitles | `.th.srt` byte-identical to single v02 |
| Duration | 4,842 frames = 161.400 s (episode 153.467 s + outro 238 frames) |
| Voices | approved cache only (QC `voices`); no ElevenLabs call — the audio leg has no key and the workflow test forbids it |
| Video | SSIM 0.9975 avg / 0.9888 min, PSNR 48.6 / 42.8 dB vs single; 3 joins, none worse than their neighbours |

### Automatic recovery (run 47744851968, draft, segment 1 forced to fail once)

Segment 1 failed at 03:49; the other segments and the audio leg finished; `segment-retry` found only
`SEG_…_1` missing and re-rendered it (4 min 50 s; the other three retry legs exited in seconds); assemble
passed QC and delivered `…_DRAFT_RECOV4_v01`. No manual re-run. Total 11 min 22 s.

Fix found by this test (commit a23c52b, old d6d0d6d): a recovered segment failure still marked the `parallel` call as failed,
which would have started the single-machine fallback needlessly. The fallback now starts only when
`render-parallel.yml` did not report `delivered=true`. The automatic fallback itself was observed starting in
run 47743425589 (parallel QC failed → `render` started at 03:48:32; cancelled after the check).
