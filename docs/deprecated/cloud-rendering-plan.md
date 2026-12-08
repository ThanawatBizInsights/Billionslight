> **Superseded (2026-11-30):** the owner dropped Google Drive and all external storage;
> delivery is GitHub Actions artifacts. See `docs/cloud-rendering.md`.

# Proposal — cloud rendering + Google Drive storage (awaiting owner approval)

Status: **APPROVED by the owner (2026-11-29)** with decisions: drive.file only (no automatic
fallback to full Drive), Lumi/Nutty storage folders only, final-approval gate, EP001 =
`OnGrid_Blackout`, folders stay link-shared during testing (no private audio uploaded).
Implemented — current docs: `docs/cloud-rendering.md`, `docs/google-drive-integration.md`.
Original proposal text below. The draft workflow is
`docs/proposals/render-episode.yml.draft` (it only runs once moved into
`.github/workflows/`). This repository is public, so this file contains no
Drive IDs or links.

## 1. Audit summary

| Area | Finding |
|---|---|
| Render command | `scripts/render.mjs` (bundle → `selectComposition` → `renderMedia`, H.264/AAC, yuv420p, bt709) with ffprobe verification (`scripts/lib/verify.mjs`) and a metrics line in `renders/render-log.jsonl` |
| Quality presets | `draft` 360×640 (CRF 28), `preview` 540×960 (CRF 23), `final` 1080×1920 (CRF 18). Resolution comes from `QUALITY[quality].scale` in the composition, and scene timing is identical across presets |
| Remotion config | `remotion.config.ts`: `RENDER_GL` (angle on Mac, swangle on Linux), jpeg frames, h264, yuv420p, `BROWSER_EXECUTABLE` |
| Versions | Remotion 4.0.547, three 0.180, R3F 9.8.2, drei 10.7.9, React 19 |
| WebGL on Linux | Already proven: `RENDER_GL=swangle` (ANGLE on SwiftShader, CPU only) rendered all approved episodes here. No GPU is needed |
| `RENDER_CONCURRENCY` | **Read and passed to `renderMedia`** (`render.mjs` line 60 → line 118). The default when unset is min(3, CPUs−1) |
| Memory measurement | `render.mjs` already samples the RSS of the whole process tree (Node + Chromium children) every second |
| Episode schema | `src/schemas/episode.ts` (zod) with the approval gate. Episodes are JSON in `src/episodes/` |
| Fonts | Noto Sans Thai woff2 committed in `public/assets/fonts/` and loaded by `@remotion/fonts`. No system font is needed |
| Git-ignored assets the cloud needs | voice cache `public/assets/audio/cache/` (17 MB, 151 files, includes the cloned narrator), sound library (3.7 MB, regenerable for free), official logo PNGs `public/assets/branding/` (64 KB) |
| GitHub Actions | **No workflows exist** (`.github/` is absent) |
| Repository | **Public** (`ThanawatBizInsights/Billionslight`) |

### Security findings (nothing has been changed)

1. **⚠ Both Drive folders are shared as "Anyone with the link — Editor".** This
   covers the new "Rendered videos" folder and its parent reference folder.
   Anyone holding the link can view, edit or delete their contents. Cloned-voice
   audio must not be stored there until this is set to "Restricted". The owner
   should change it in Drive (Share → General access → Restricted). I will not
   change permissions.
2. **Git history:** commit `d2c7689` contained (removed by the 2026-12-08 history rewrite) 9 audio-audit WAVs (incl.
   `B-dialogue-only-full.wav` with the cloned narrator). The owner already
   decided to leave them. No API keys, OAuth tokens, Drive IDs or the
   narrator's voice ID appear anywhere in the history (scanned).
3. **Public repo + Actions:** workflow logs, job summaries and **artifacts are
   readable by anyone** (artifacts need any GitHub login). So:
   - rendered MP4s (they contain the cloned narrator) are never uploaded as
     plain artifacts; the fallback artifact is encrypted (AES-256, passphrase in
     a secret);
   - job summaries show file names, sizes, checksums and the Drive folder
     *path*, **not** Drive IDs or links;
   - the voice cache is never put in `actions/cache`, because pull requests
     from forks can read the default branch's caches. It is pulled from Drive
     with the secret credentials, which fork pull requests never receive.
4. "Lumi" and "Nutty" (requested Drive folders) are **not approved characters**
   in CLAUDE.md. I will create the empty storage folders if you confirm, but
   that does not approve or introduce the characters.

## 2. Architecture

```
Claude Code (cloud) ── edits episode JSON, storyboard, narration ──► GitHub (public code)
        │ triggers workflow_dispatch (GitHub MCP) or the owner taps "Run workflow"
        ▼
GitHub Actions (ubuntu-24.04, 4 vCPU / 16 GB, free for public repos)
   pull private assets from Drive ─► typecheck+tests ─► render (swangle)
   ─► quality checks ─► upload to Drive (resumable, verified) ─► summary
        ▼
Google Drive (owner's My Drive, private): 03_Episodes/EP001/Draft_480p/…  ← iPad Drive app
```

## 3. Render presets (proposed change)

| Preset | Size 9:16 | Size 16:9 (later) | Visual sampling | CRF | Use |
|---|---|---|---|---|---|
| draft | 480×854 (was 360×640) | 854×480 | reduced shadow map, lower DPR | 28 | timing, animation |
| preview | 720×1280 (was 540×960) | 1280×720 | standard | 23 | visual + audio approval |
| final | 1080×1920 | 1920×1080 | full approved quality | 18 | publish (+ −14 LUFS copy) |

All presets run at 30 fps with identical frame counts. Only the scale and
sampling change. The larger draft and preview take about 1.8× the pixels.
**16:9 is refused** until an episode has a landscape layout (deferred by the owner).

## 4. Rendering on the runner

- WebGL: `RENDER_GL=swangle` (Remotion's supported software path). Browser:
  `npx remotion browser ensure` (Chrome Headless Shell 4.0.547, cached).
  apt: ffmpeg, Chromium libraries. Thai fonts are bundled.
- Concurrency 2 by default. **Exactly one retry at concurrency 1**, and only
  when the render was killed for memory (exit 137 / SIGKILL / Chromium "Target
  closed" with memory pressure). Any other error fails immediately.
- Limits: job timeout 150 min, `timeoutInMilliseconds` 120 s per frame, and an
  Out-Of-Memory guard via the sampled tree RSS.
- **Segmented rendering (opt-in, `--segments=N`)**: render video-only segments
  on exact frame boundaries, concatenate with ffmpeg (same encoder settings,
  stream copy), then mux **one** audio track rendered once for the whole
  episode. Audio is never cut, so there is no sync drift. Remotion's own
  `frameRange` is used, so scene timing is untouched.
- `--scope=<sceneId>` renders one scene (via `frameRange`) for short tests.

## 5. ElevenLabs in the cloud

- `voiceover=reuse` (default): `--audio=cache`. If an approved line is missing
  from the cache the job **fails** (it never silently uses mock voices in a
  final render).
- `voiceover=regenerate`: dry run first (prints billable characters), then a
  paid run limited by `max_characters`. Triggering it is your per-run approval.
  Every gate stays: key + `ALLOW_PAID_CALLS` + `--confirm-paid` + budget.
- The cache is already content-addressed (SHA-256 of model, voice, spoken text,
  settings, language). New paid takes are pushed to Drive
  `02_Reusable_Assets/Voiceovers/`, so they are generated only once.
- Music and SFX are the original procedural library: regenerated on the
  runner for free (no ElevenLabs credits).

## 6. Google Drive

**Account type:** the folder is in a personal Gmail **My Drive** 
(no Shared Drive). A service account cannot be used: it has no
storage quota, so uploads into a My Drive folder fail.

**Recommended authentication: OAuth 2.0 user consent with a refresh token.**

1. In Google Cloud Console, create the project "billionslight-studio" (free, no
   billing account) and enable the **Google Drive API**.
2. Configure the OAuth consent screen: External, add yourself as the user, then
   set **Publishing status → In production**. In "Testing" mode refresh tokens
   expire after 7 days. An unverified production app is fine for your own use:
   you click through the "unverified app" warning once.
3. Create an OAuth client: Desktop app.
4. Run the one-time helper `node scripts/cloud/drive-auth.mjs` (here in Claude
   Code, or on any device). It opens Google's consent page and prints the
   refresh token **once**, locally. You paste it straight into the GitHub
   secret. It is never written to a file, log or chat.
5. Scope: `drive.file` is least privilege (the app only sees files it created),
   but it **cannot add files to a folder you created** unless you grant that
   folder once with Google Picker. Plan: try `drive.file` plus a one-time Picker
   grant of the root folder. If Drive refuses child creation, fall back to the
   full `drive` scope and tell you before doing so. With the full scope, a
   leaked token exposes your whole Drive, so the secrets stay in GitHub Actions
   only.

**Folders:** created under the existing root only if missing (matched by name,
never duplicated, never deleted): `01_Brand_Assets/{Official_Logo, Sunny,
Lumi*, Nutty*, Company_Building, Visual_Standards}`,
`02_Reusable_Assets/{Voiceovers, Background_Music, Sound_Effects, Intro_Outro,
3D_Models}`, `03_Episodes/EPxxx/{Script, Storyboard, Audio, Draft_480p,
Preview_720p, Final_1080p, Thumbnails, Reports}`,
`04_Final_Videos/{Vertical_9x16, Landscape_16x9}`,
`05_Render_Reports/{Benchmarks, Quality_Checks}`, `06_Archive`.
(*pending your confirmation, see finding 4.)

**Episode numbers:** a committed map `src/episodes/episode-codes.json`
(`phase5-blackout-sunny-day → EP001`, title slug `OnGrid`…). It holds no Drive IDs.

**Uploads:**
- Resumable upload (8 MB chunks) and MD5 check against Drive's `md5Checksum`.
- `appProperties {sha256, episode, quality, version}` on every file. Before
  uploading, the job looks for the same sha256, so a retry never duplicates.
- Versions auto-increment (`_v01`, `_v02`…). A FINAL is never overwritten.
- Retries: 5 with exponential backoff on 429/5xx and network errors only.
- Local output is kept until verified. If the upload fails, the encrypted
  artifact (7 days) is kept.

**Names:** `BL_EP001_OnGrid_TH_9x16_DRAFT_v01.mp4`, `…_FINAL_v01.mp4`,
`…_FINAL_v01_-14LUFS.mp4`, `BL_EP001_RenderReport_v01.json`,
`BL_EP001_Storyboard_v01.png`, `BL_EP001_OnGrid_TH_9x16_v01.th.srt`.

**Asset manifest:** `drive-manifest.json` is stored **in Drive** (not in git,
because it holds file IDs). It lists name, version, sha256, size and Drive ID
for each asset. The runner downloads only the assets the episode needs.

**Links:** written into `Reports/…RenderReport.json` on Drive and shown to you
by Claude in chat. The public job summary shows only the Drive path and file name.

## 7. Quality checks (each render)

ffprobe: resolution, 30 fps, frame count = expected duration, H.264 yuv420p, one
AAC track with no gaps (audio duration = video ± 1 frame), audio not silent
where dialogue exists (loudness), A/V sync (dialogue onsets from the timed
episode vs detected audio onsets ±2 frames), black/frozen frames (ffmpeg
`blackdetect`/`freezedetect` outside intended dips), the bundle loaded all
`staticFile` assets (no 404s logged), Thai font loaded (`document.fonts.check`),
filename matches the episode ID. Outputs: `report.json` and `summary.md`.

## 8. Costs

| Item | Cost |
|---|---|
| GitHub Actions, standard runner, **public repo** | **$0** (free, unmetered) |
| Same, if the repo is made private | 2,000 free min/month (Free plan), then about $0.006–0.008/min on 2 vCPU / 7 GB (slower, and 5.2 GB peak is tight) |
| GitHub artifact storage (encrypted fallback, 7 days) | $0 on a public repo |
| Google Cloud project + Drive API | $0 (no billing account needed) |
| Google Drive storage | Your existing 15 GB free quota. A final is about 25 MB, a draft about 5–8 MB, so roughly 300+ renders before 10 GB |
| ElevenLabs | Inside your Creator allowance. Paid only on `regenerate` |
| **Total** | **$0/month** with the repo public |

Benchmark baseline (this Claude cloud container, 4 cores / 15 GB, phase5, 2,468
frames): draft 243 s / 4.4 GB · preview 507 s / 4.5 GB · final 1,373 s /
5.2 GB. On the public runner (4 vCPU / 16 GB) I expect about 25–35 min for the
final plus about 4 min of setup. To be measured.

## 9. Required GitHub secrets (Settings → Secrets and variables → Actions)

| Secret | Purpose |
|---|---|
| `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN` | Drive OAuth |
| `GDRIVE_ROOT_FOLDER_ID` | Root folder (kept out of the public repo) |
| `ARTIFACT_PASSPHRASE` | Encrypts fallback artifacts |
| `ELEVENLABS_API_KEY` | Only for `regenerate` |
| `ELEVENLABS_VOICE_SUNNY`, `…_HOMEOWNER`, `…_NARRATOR` | Voice IDs (narrator clone ID private) |

Optional: GitHub Environment `production` with you as required reviewer, so
final renders wait for your tap.

## 10. Production workflow (iPad)

1. Ask Claude Code for an episode → Claude writes the JSON, storyboard and narration (mock-voice animatic).
2. You approve the script → Claude runs the paid voice step (dry run first, budget).
3. Claude triggers a **draft** run (or you: GitHub app → Actions → Render episode → Run workflow).
4. Watch it in the GitHub app. When it is done, open Drive app → `03_Episodes/EP001/Draft_480p/`.
5. Request the final: you run the workflow with `quality=final` (and approve the `production` environment).
6. Final MP4 + −14 LUFS copy + .srt → `Final_1080p/` and `04_Final_Videos/Vertical_9x16/`.
Your MacBook can be off throughout.

## 11. Implementation steps after approval

1. `scripts/cloud/{render-job, quality-check, drive-sync, drive-auth, encrypt-outputs}.mjs`, presets, tests.
2. Workflow into `.github/workflows/`. **Note:** GitHub only lists
   `workflow_dispatch` workflows that exist on the **default branch**, so this
   branch must be merged (a pull request you approve) before the Run button
   appears.
3. Validation: Drive auth → root access → small test file upload → asset
   download → duplicate re-upload (must be skipped) → forced failure (artifact
   kept) → one-scene render + upload → you open it on the iPad.
4. Full 82 s benchmark → `docs/render-benchmarks.md`.
5. Docs: `cloud-rendering.md`, `google-drive-integration.md`,
   `storage-and-security.md`, `production-workflow.md`, CLAUDE.md. R2 is dropped.
6. A retention policy proposal is sent separately. Nothing is deleted automatically.
