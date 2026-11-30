# Cloud rendering (GitHub Actions)

Owner-approved 2026-11-29. Rendering runs on GitHub-hosted Ubuntu runners, so no
MacBook is needed. Storage is Google Drive ([google-drive-integration.md](google-drive-integration.md)).
Security rules are in [storage-and-security.md](storage-and-security.md), and the
day-to-day loop (including the iPad steps) is in [production-workflow.md](production-workflow.md).

## Workflows (manual only)

| Workflow | File | Purpose |
|---|---|---|
| **Render episode** | `.github/workflows/render-episode.yml` | Render, check, upload. Finals wait for owner approval |
| **Drive self-test** | `.github/workflows/drive-selftest.yml` | Checks Drive authorization, folders, upload/download, duplicate prevention and failure recovery |

Neither workflow runs on push or pull request. Start them in GitHub → **Actions** →
workflow → **Run workflow**, or ask Claude, which triggers them through the GitHub API.
GitHub shows the Run button only for workflows on the **default branch**, which is
currently `claude/sleepy-hamilton-8kxdx4` (the repository has no `main`).

### Render inputs

| Input | Values | Notes |
|---|---|---|
| `episode` | internal ID, e.g. `phase5-blackout-sunny-day` | EP code and file tag come from `src/episodes/episode-codes.json` |
| `quality` | `draft` · `preview` · `final` | `final` waits in the `final-approval` environment |
| `aspect` | `9:16` · `16:9` | 16:9 is refused until an episode has a landscape layout |
| `resolution` | `auto` or `WxH` | same aspect ratio, even numbers |
| `concurrency` | 2 (default), 1, 3, 4 | Chromium tabs. One automatic retry at 1 after an out-of-memory failure only |
| `voiceover` | `reuse` · `regenerate` | `regenerate` = **paid** ElevenLabs for uncached lines (dry run, then `max_characters` budget) |
| `max_characters` | number | `0` refuses any paid call |
| `scope` | `full` or a scene ID | short tests, e.g. `blackout` |
| `end_before_scene` | scene ID or empty | **draft only**: main video ending on the frame before that scene starts (e.g. `closing` when a separate outro is used); its crossfade frames are excluded, subtitles are cut at the same point, the file is tagged `_MAIN`. Refused for preview/final |
| `segments` | 1–9 | full episode in N video segments plus one audio track |
| `benchmark` | true/false | also file the report under `05_Render_Reports/Benchmarks` |
| `upload` | `drive` · `artifact` | Drive falls back to an artifact if the upload fails |

## Presets

| Preset | 9:16 | 16:9 | Shadows / AA | CRF | Use |
|---|---|---|---|---|---|
| draft | 480×854 | 854×480 | 512 px, no AA | 28 | storyboard, animation and timing approval |
| preview | 720×1280 | 1280×720 | 1024 px, AA | 23 | final visual and audio approval |
| final | 1080×1920 | 1920×1080 | 2048 px, AA | 18 | publishing; adds a **−14 LUFS** gain-only copy and `.th.srt` |

All presets run at 30 fps, H.264 yuv420p, AAC, with **identical frames and scene timing**.
Only the scale and sampling change (`src/config/formats.ts`).

## What a run does

1. Checks the inputs (character whitelist; inputs reach shell steps through `env`, not interpolation).
2. apt: ffmpeg + Chromium libraries · `npm ci` · `npx remotion browser ensure` (Chrome Headless Shell 4.0.547, cached).
3. `npm run typecheck && npm test`.
4. **Pull from Drive** (when configured): the approved voices listed in the timing lock and the official logo.
5. Optional **paid voiceover** step (`regenerate`): dry run, then budget-limited generation. New takes are saved to Drive.
6. **Render** with `scripts/cloud/render-job.ts`:
   - WebGL is `RENDER_GL=swangle` (ANGLE on SwiftShader, CPU only; no GPU needed).
   - Audio:
     - **final** uses approved voices only (`--audio=cache`) and fails if any is missing.
     - **draft/preview** use approved voices where present. Missing lines get placeholder voices at the **approved length** (timing lock `src/episodes/timing/<id>.timing.json`), so frames and timing match the approved cut.
   - Memory: whole-machine peak (Node, Chromium, ffmpeg) sampled every second. Temp disk is measured the same way.
   - Retry: exactly **one**, at concurrency 1, and only after an out-of-memory failure (exit 137 / SIGKILL / heap / "Target closed"). Other errors fail at once.
   - Limits: step timeout 120 min, job 150 min, 120 s per frame.
   - Segments (`segments > 1`): video-only segments on exact frame boundaries, then `ffmpeg concat -c copy`, then **one** audio track rendered once for the whole episode. Audio is never cut, so joins cannot drift.
7. **Quality checks** (`scripts/cloud/quality-check.ts` → `report.json` and `summary.md`):
   - resolution, frame rate, frame count / duration, H.264 + AAC;
   - audio track length and offset, audio signal level;
   - **A/V sync**: the dialogue envelope expected from the timeline, cross-correlated with the rendered mix, must be within ±1 frame;
   - black frames outside the intended dip-to-navy transitions; frozen stretches ≥ 4 s (warning); decode errors;
   - asset load errors in the log, bundled Thai font, official logo when the scene shows it;
   - the filename convention, and placeholder voices (a failure for finals).
8. **Upload** to Drive (verified, de-duplicated, versioned; never overwrites). The job summary lists folder paths and file names only.
9. **Artifact fallback** (`upload=artifact`, no Drive, or upload failure), kept 7 days:
   - media without private voice audio is attached as is;
   - media **with** the cloned narrator is encrypted (AES-256-GCM, `ARTIFACT_PASSPHRASE`).

## Running the same job anywhere (Linux)

```bash
RENDER_GL=swangle RENDER_CONCURRENCY=2 npx tsx scripts/cloud/render-job.ts --episode=phase5-blackout-sunny-day --quality=draft --scope=blackout --out-dir=out
```

```bash
npx tsx scripts/cloud/quality-check.ts out
```

In the Claude cloud session, also set `BROWSER_EXECUTABLE=/opt/pw-browsers/chromium_headless_shell`.

## Runner and cost

`ubuntu-24.04` standard runner: 4 vCPU / 16 GB RAM / 14 GB SSD for public repositories.
Standard runners are **free for public repositories**. If the repository becomes private,
the Free plan includes 2,000 minutes a month on a smaller 2 vCPU / 7 GB runner.
Measurements are in [render-benchmarks.md](render-benchmarks.md).
