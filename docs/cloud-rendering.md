# Cloud rendering and delivery (GitHub Actions)

Owner decisions:
- 2026-11-29: cloud rendering approved.
- 2026-11-30: **no external storage**. Videos are delivered as GitHub Actions artifacts, and the owner downloads and archives them.
- 2026-12-06 (Phase 6 Stage B): actions pinned to commit SHAs; the asset vault pinned to one commit
  (`src/cloud/vault-pin.json`); finals refuse to start unless `final-approval` really pauses; paid voices
  moved to a separate workflow ([voice-generation.md](voice-generation.md)); a production manifest in every
  REPORT artifact; finals and reports kept 90 days.

Rendering runs on GitHub-hosted Ubuntu runners; no MacBook is needed. Security rules are in
[storage-and-security.md](storage-and-security.md). The day-to-day loop, including iPad steps, is in
[production-workflow.md](production-workflow.md).

## Workflow (manual only)

`.github/workflows/render-episode.yml` — **Render episode**. It never runs on push or pull request.
Start it from GitHub → **Actions** → *Render episode* → **Run workflow**, or ask Claude to start it.
GitHub lists the Run button for workflows on the default branch.

| Input | Values | Notes |
|---|---|---|
| `episode` | internal ID, e.g. `phase5-blackout-sunny-day` | EP code and file tag come from `src/episodes/episode-codes.json` |
| `quality` | `draft` (step 1) · `final` (step 2) · `preview` (optional) | default sequence: full 480p draft → full 1080p final (owner, 2026-12-08); `final` waits in the `final-approval` environment and never needs a preview; 720p `preview` only on request |
| `aspect` | `9:16` · `16:9` | refused unless the episode has a layout for that aspect |
| `resolution` | `auto` or `WxH` | same aspect ratio, even numbers |
| `concurrency` | 2 (default), 1, 3, 4 | Chromium tabs; one automatic retry at 1, only after an out-of-memory failure |
| `scope` | `full`, a scene ID, or `<first>+<last>` | short test renders (one scene, or the contiguous span of adjacent scenes), kept 3 days; with `resolution=1080x1920` (16:9 `1920x1080`) = a 1080p check of one or two scenes without a full preview |
| `end_before_scene` | scene ID or empty | **draft only**: the main video ends on the frame before that scene (e.g. `closing`); tagged `_MAIN` |
| `engine` | `auto` (default) · `single` | `auto`: full-episode drafts/previews render on **4 machines in parallel** (owner D1, 2026-12-07); finals, scene tests, custom resolutions and `end_before_scene` always render on one machine. `single` forces one machine. If the parallel render fails, the single-machine `render` job starts automatically as the fallback |

## Presets

| Preset | 9:16 | 16:9 | Shadows / AA | CRF | Use |
|---|---|---|---|---|---|
| draft | 480×854 | 854×480 | 512 px, no AA | 28 | full-episode review: narration, pacing, scene order, clarity (step 1) |
| preview | 720×1280 | 1280×720 | 1024 px, AA | 23 | optional, on request: visual changes across several scenes |
| final | 1080×1920 | 1920×1080 | 2048 px, AA | 18 | publishing (adds `.th.srt`; thumbnail = owner artwork when supplied) |

All presets render at 30 fps, H.264 yuv420p + AAC, with **identical frames and timing**. Only the
scale and sampling change (`src/config/formats.ts`).

## What a run does

0. **Finals only:** `check-gate` reads the `final-approval` environment and fails unless it has a required
   reviewer (and "Prevent self-review" is off, so the owner can approve). Then `approve-final` waits for the owner.
1. Validates the inputs and passes them to shell steps through `env` (never interpolated).
2. Installs ffmpeg and the Chromium libraries, runs `npm ci` and `npx remotion browser ensure`, then typecheck and the test suite.
3. **Restore private assets** (`scripts/cloud/vault-fetch.mjs`): the asset-vault commit pinned in
   `src/cloud/vault-pin.json`, SHA-256 checked against the pin and `vault.json`, decrypted and every file
   verified — only now, after `npm ci` and the tests, so no install script runs while private files are on
   disk. No paid voice step exists in this workflow.
4. **Render** with `scripts/cloud/render-job.ts`:
   - WebGL: software (`RENDER_GL=swangle`).
   - Memory and temporary disk are sampled across the whole machine.
   - Retry: one, at concurrency 1, and only after an out-of-memory failure.
   - Limits: 120 min per step, 150 min per job, 120 s per frame.
   - Audio: finals use approved voices only (`--audio=cache`). Drafts and previews fill any missing voice with a placeholder at the **approved length** (timing lock), so timing never changes.
5. **Quality checks** (`scripts/cloud/quality-check.ts`): resolution, fps, duration, audio track, A/V sync (±1 frame), black, frozen and corrupt frames, asset loads, Thai font, logo, naming.
6. **Package** (`scripts/cloud/package-artifact.mjs`):
   - Version: the next `_vNN` from this repository's artifact list (`next-version.mjs`).
   - Deliverables, one copy each: MP4, thumbnail, Thai script (`_Script.md`), subtitles (`.th.srt`, full episodes). No −14 LUFS copy (owner, 2026-12-01). The thumbnail is the owner's artwork from `public/assets/thumbnails/` when present, otherwise a video frame.
   - Reports: render report JSON, human summary, quality validation JSON and delivery summary, all sanitized.
   - Media containing the private narrator voice is **encrypted** with `ARTIFACT_PASSPHRASE`; without the passphrase it is **withheld**.
7. **Upload** with `actions/upload-artifact` (pinned SHA):
   - the video artifact (only if the quality checks pass);
   - the reports artifact (always), including `…_ProductionManifest.json`
     (`scripts/cloud/production-manifest.mjs`): source commit, vault commit + checksums, episode and
     timing-lock checksums, per-line approved-audio checksums, render parameters, Node / Remotion / three /
     Chrome / ffmpeg versions, output SHA-256, QC results, run + artifact IDs, approval record and the
     **real expiry date from GitHub**. No voice IDs or secrets (the script refuses to write one).
8. **Job summary**: episode, quality, run URL, artifact download link, duration, file size, render time, peak memory, Actions minutes, **expiry date** and warnings.

## Artifact naming and retention

| Artifact | Example | Kept |
|---|---|---|
| Test render (one scene) | `BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_SCN-s04-balanced_v01` | 3 days |
| Draft | `BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01` | 7 days |
| Preview | `BL_EP002_OnGrid_Basics_TH_9x16_PREVIEW_v01` | 14 days |
| Final | `BL_EP002_OnGrid_Basics_TH_9x16_FINAL_v01`, `…_16x9_FINAL_v01` | **90 days** (owner D4, 2026-12-06) |
| Reports (any) | `…_v01_REPORT` | 90 days |
| Parallel segments / audio leg (encrypted) | `SEG_<run>_<i>`, `AUD_<run>` | 1 day |
| Concurrency benchmark | `BENCH_<run>_<scene>` | 3 days |

Artifacts are **temporary delivery, not storage**: GitHub deletes them on the expiry date. Public
repositories allow up to 90 days. Versions are never reused, even after an artifact expires.

## Running the same job locally (Linux)

```bash
RENDER_GL=swangle RENDER_CONCURRENCY=2 npx tsx scripts/cloud/render-job.ts --episode=phase5-blackout-sunny-day --quality=draft --scope=blackout --out-dir=out
```

```bash
npx tsx scripts/cloud/quality-check.ts out
```

```bash
node scripts/cloud/package-artifact.mjs out --version=1
```

In a Claude cloud session, also set `BROWSER_EXECUTABLE=/opt/pw-browsers/chromium_headless_shell`.

## Runner and cost

`ubuntu-24.04` standard runner (4 vCPU / 16 GB for public repositories). It is **free** for public
repositories, and artifact storage is free for public repositories. Measurements are in
[render-benchmarks.md](render-benchmarks.md).

## Private and approved assets on the runner

Approved voices, the official logo PNGs and the owner's outro come from the encrypted asset vault
at the commit pinned in `src/cloud/vault-pin.json` (branch `asset-vault`, v5 = BLENC2), decrypted with
the `ARTIFACT_PASSPHRASE` secret right before rendering. See
"Persistent assets" in [storage-and-security.md](storage-and-security.md). Run **Actions → Vault
check** once after setting the secret.

## Branded outro (`outro` input)

`outro=brand` appends the owner's outro after the episode (`src/config/brand-outro.ts`): 9:16 =
the owner's original video, unchanged; 16:9 = the native recomposition. Sunny's outro line replaces
the outro's own audio, and the episode's music bed continues under it (`scripts/edit/append-outro.mjs`,
one encode, one AAC track). Quality checks expect main + outro frames, check A/V sync on the main
part and report the join (`outro` check). Works with the whole episode or a draft main export.

## Parallel rendering (default for drafts and previews — owner D1, 2026-12-07)

`render-episode.yml` → `plan` decides the engine → `parallel` calls the reusable
`render-parallel.yml` with 4 runners (standard free GitHub-hosted runners only — no paid runners or
external render services):

- `prepare` (tests once) → 4 `segment` runners (each one contiguous frame range, encrypted 1-day artifact)
  **and** one `audio` leg at the same time (owner D2): it renders the whole timed soundtrack
  (`render-job.ts --audio-leg`) from the **timing lock and the approved cached voices** — it never calls
  ElevenLabs — and records its SHA-256, duration and a checksum of the timed episode.
- `segment-retry` — automatic: if a segment failed, it checks which `SEG_` artifacts are missing and
  re-renders **only those** segments once, without restarting the episode.
- `assemble` — checks every segment exists and has the expected frame count, joins them, takes the audio
  from the leg **only if** the timed-episode checksum, file checksum and duration (within half a frame)
  match (otherwise it renders the audio itself — the old path is the fallback), appends the outro, runs the
  full QC (duration, A/V sync, loudness, subtitles, outro join), packages the normal artifact, manifest and
  `ParallelSummary.json`.
- If the parallel render still fails, `render-episode.yml` runs the single-machine `render` job
  automatically (fallback). "Re-run failed jobs" also works for a manual retry.
- Usage: `node scripts/cloud/actions-usage.mjs --gh --days=7` (job-minutes per workflow, artifact storage,
  next expiry). Measurements: [render-benchmarks.md](render-benchmarks.md).

`render-benchmark.yml` renders chosen scenes at concurrency 1–4 **on the same runner per scene** and checks
the frames are identical at every level.
