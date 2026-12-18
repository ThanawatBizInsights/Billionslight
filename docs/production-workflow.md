# Production workflow (Claude-first, cloud rendering, artifact delivery)

> **Owner rule (2026-12-01):** Claude is the production workspace; GitHub is the backend. Every plan,
> storyboard frame, voice sample and video is presented in the Claude conversation (playable preview
> or attachment) and in the private *Episode Production Dashboard* artifact, with verified links.
> The steps below that mention GitHub are what Claude does for you; you never need to search GitHub.

Your MacBook can stay off for the whole process. Claude Code prepares the episode, GitHub
Actions renders it, and you download the finished video from the run page. No Google Drive or
other storage account is used (owner decision, 2026-11-30).

| # | Step | Who | Where |
|---|---|---|---|
| 1 | Episode narrative | Claude | chat + `src/episodes/` |
| 2 | Storyboard (stills rendered from the approved assets) | Claude | chat |
| 3 | **Approve the production plan** | You | chat |
| 4 | Implement the episode; voices: dry run (characters) → **your approval** → paid generation | Claude | repo / ElevenLabs |
| 5 | **Draft** 480p in the cloud — 4 machines in parallel + parallel audio by default (one machine as automatic fallback) | Claude starts it | GitHub Actions |
| 6 | Download link: artifact `BL_EPxxx_…_DRAFT_vNN` (kept 7 days) | Claude reports it | run page |
| 7 | **Approve the draft** (narration, pacing, scene order, clarity) — or ask for revisions (back to 5) | You | chat |
| 8 | *Optional, only on request:* **Preview** 720p of the full episode (kept 14 days) for visual changes across several scenes; for one or two scenes Claude renders a short 1080p scene check instead (see "Short checks") | Claude starts it | GitHub Actions |
| 9 | **Approve the final**: Claude starts it and gives you the exact approval link; you approve the waiting `final-approval` gate | You | GitHub app / browser |
| 10 | **Final** 1080p (9:16, then 16:9) on one machine + Thai `.srt` + thumbnail (kept 90 days); Claude downloads, decrypts, validates and sends the normal MP4 / JPG / SRT / MD in the chat (= delivered) | GitHub Actions → Claude | chat |
| 11 | Download and archive | You | Mac / iPad |

## House-first storytelling (owner, 2026-12-08 — permanent, EP006 onward)

Every new episode opens on the whole house + rooftop panels (0–3 s, no logo intro), moves to the relevant part with a
Thai hook (3–6 s), reveals the system in the cutaway (6–10 s) and only then brings in Sunny and Ton (10–15 s). Values
live on the equipment (`world-tag`, read from the simulation), the camera returns to the full house regularly, and
covers show the house or cutaway with the official logo. Plan with the screen-time targets and check frames every
3 s before sending a draft. Full standard: `docs/house-first-storytelling.md`.

## Delivery rule (owner, 2026-12-07 — permanent, all episodes)

An episode counts as **delivered only when the owner has usable, decrypted files in Claude**
(playable MP4, JPG thumbnail/covers, Thai `.srt`, script `.md`). An encrypted `.blenc` package on
GitHub is *stored*, not *delivered*.

1. **Encrypted at rest.** Media with the cloned narrator stays BLENC-encrypted in GitHub artifacts
   (public infrastructure). Encryption is never disabled to make downloading easier.
2. **Claude retrieves** the artifact ZIP through the GitHub API (exact blob hosts only).
3. **Claude decrypts** in this private cloud session with the local passphrase file
   (`.secrets/ARTIFACT_PASSPHRASE.txt`, git-ignored, never printed, never put in logs, code or artifacts).
4. **Claude validates** before sending: authenticated decryption (AES-GCM tag), ffprobe resolution /
   duration / fps / codecs, a full decode with no errors, the REPORT artifact's QC + output SHA-256
   compared with the decrypted file.
5. **Claude sends normal files** in the conversation (SendUserFile): MP4, JPG, SRT, MD. Narrator media
   is never put on an artifact page — attachments only.
6. **Claude deletes the decrypted temporary copies** from the session scratchpad once sent (encrypted
   copies may be kept until the artifact expires).
7. The dashboard shows **"delivered (usable files in Claude)"** only after step 5 succeeded;
   otherwise "stored encrypted — awaiting decrypted delivery".

### Fallback: local decryption on Mac or iPad

`tools/decrypt/Billionslight-Decrypt.html` is a single offline page (no network access at all —
its content-security policy blocks every connection). Claude also sends it as an attachment.

1. Download the artifact ZIP from GitHub (do not unzip it, or unzip — both work).
2. Open `Billionslight-Decrypt.html` in Safari (double-click on Mac; on iPad: Files → tap it).
3. Choose the ZIP (or the `.blenc` files) and type the passphrase in the password field.
4. Press **Decrypt**, check the green "verified" marks, then **Save** each file.

The passphrase never leaves the page and the field is cleared after each run. A wrong passphrase or
a damaged file is reported; nothing is written. Command-line alternative (Mac with Node 20+):

```bash
ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file>.blenc
```

Archive your files before the GitHub expiry date — artifacts are deleted automatically.

## Approving a final render (iPad)

1. The **GitHub** app notifies you "Review pending deployment", or open Actions → the waiting run.
2. **Review deployments** → tick `final-approval` → **Approve and deploy**.

**One-time setup:** Settings → Environments → `final-approval` → **Required reviewers**: yourself.
Leave **Prevent self-review** off. Without a reviewer, finals do not pause.

## Commands Claude uses

| Action | Workflow inputs |
|---|---|
| Test one scene | `quality=draft scope=<scene>` |
| **Full draft (step 1)** | `quality=draft scope=full` |
| Draft without the built-in closing | `quality=draft end_before_scene=closing` |
| **Final (step 2, after the draft is approved)** | `quality=final` (waits for approval; add `outro=brand` for the branded outro) |
| 1080p check of one scene (no gate) | `quality=preview scope=<scene> resolution=1080x1920` (16:9: `1920x1080`) |
| 1080p check of two adjacent scenes (no gate) | `quality=preview scope=<first>+<last> resolution=1080x1920` |
| 1080p check with final render settings | `quality=final scope=<scene>` (waits for the `final-approval` gate like every final) |
| Optional full 720p preview | `quality=preview` |

### Default sequence (owner, 2026-12-08)

**Full 480p draft → owner approves the draft in Claude → full 1080p final** through the `final-approval` gate.
The 720p preview is **optional**: it runs only when you ask for it (e.g. "make a 720p preview"), for visual changes
spread across several scenes. A final never waits for, depends on or downloads a preview — it renders directly
from the source at that commit and the approved voices in the pinned encrypted vault (`render-job.ts` refuses a
final if any approved voice is missing). Both paths work: 480p → 1080p and 480p → 720p → 1080p.

### Short checks (one or two scenes)

For a question about one or two scenes (e.g. "is the S02 label readable?", "is the S03 battery framed well?") Claude
renders only those scenes at 1080p instead of a full preview: `scope=<scene>` or `scope=<first>+<last>` (the
contiguous span from the start of the first scene to the end of the last), with `quality=preview
resolution=1080x1920`. It runs on one machine, takes a few minutes, uses the approved voices and is kept 3 days.
The preview preset differs from the final only in render settings (shadow map 1024 vs 2048, particles, CRF 23 vs
18), not in framing, text or timing. When the final render settings themselves matter, use `quality=final
scope=<scene>`; that still waits for your `final-approval`.

Episode identity and file tags: `src/episodes/episode-codes.json`.

## Custom outro (local export path)

When an episode ends with the owner's own outro instead of the built-in closing scene:

1. Render the main scenes at full quality, ending just before `closing` (approved voices only):
   `prepare-episode-audio.ts --audio=cache`, then
   `render.mjs Episode --timed=<timed.json> --quality=final --frames=0-<closing start − 1>`.
2. Append the outro: `node scripts/edit/append-outro.mjs --main=… --outro=… --voice=<line.wav> --out=…FINAL.mp4`.
   - The outro is conformed to 1080×1920 / 30 fps / BT.709.
   - Its own audio is replaced by the voice line plus the episode's music bed, continued from the join.
   - Only silence inside a pause may be trimmed (`--voice-trim`); the voice is never sped up.
   - Everything is one video encode with one continuous AAC track.
3. Check the join, A/V sync (main and outro voice) and lip sync before delivery.

EP001 (2026-11-30): the outro line "ฝากกดติดตามด้วยนะครับ สนใจโซลาร์หรืออุปกรณ์ไฟฟ้า
ทักหาแสงพันล้านได้เลยครับ!" was voiced by Sunny (Pat, eleven_v4; 87 characters, owner-approved).

## Parallel rendering and parallel audio (owner, 2026-12-07 — production default)

- Full-episode **drafts and (optional) previews** render on 4 free GitHub runners at once. The soundtrack is rendered on a
  fifth runner at the same time (parallel audio) from the **timing lock and the approved cached voices**. No
  new voice is ever generated by a render.
- The assembler uses the parallel soundtrack only after checking it matches the episode timing exactly
  (checksum + duration); otherwise it renders the audio itself (the previous method — automatic fallback).
- A failed segment is re-rendered automatically; if the parallel render cannot deliver, the one-machine
  render starts automatically.
- **Finals** always render on one machine after your `final-approval`.
- Measured (EP004 preview): 12 min 9 s instead of 23 min 37 s; sound bit-identical to the previous parallel
  method, loudness and subtitles identical to a one-machine render; ≈ 37 job-minutes instead of ≈ 24
  ($0 on the public repository). Details: [render-benchmarks.md](render-benchmarks.md).

## Approval gates

| Gate | Pauses | Non-billable test |
|---|---|---|
| `final-approval` | every final render, before any rendering | a real final of an approved episode (2026-12-07: EP001 16:9, run 47747636726, approved by the owner) |
| `voice-approval` | every paid voice run | `voice-generate.yml` `mode=gate-test`: waits in the gate, then generates nothing and reads no key (run 47747639696, approved by the owner) |

