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
| 5 | **Draft** 480p in the cloud | Claude starts it | GitHub Actions |
| 6 | Download link: artifact `BL_EPxxx_…_DRAFT_vNN` (kept 7 days) | Claude reports it | run page |
| 7 | Revisions | Claude | repo |
| 8 | **Preview** 720p when needed (kept 14 days) | Claude starts it | GitHub Actions |
| 9 | **Approve the final**: start it yourself, or approve the waiting `final-approval` gate | You | GitHub app |
| 10 | **Final** 1080p (9:16, then 16:9) + Thai `.srt` + thumbnail (kept 30 days) | GitHub Actions | run page |
| 11 | Download and archive | You | Mac / iPad |

## Downloading a video (Mac or iPad)

1. Open the run link Claude sends, or GitHub → repository → **Actions** → *Render episode* → the run.
2. The **summary** at the top shows the artifact link, file size, duration and **expiry date**.
3. Scroll to **Artifacts** and tap the name (e.g. `BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01`). GitHub downloads a ZIP.
   - **iPad:** Files app → Downloads → tap the ZIP to unzip → open the MP4.
   - **Mac:** double-click the ZIP → open the MP4 in QuickTime.
4. Archive it yourself before the expiry date. GitHub deletes artifacts automatically.

Files ending in `.blenc` contain your cloned narrator voice and are encrypted. Ask Claude to
decrypt them, or run:

```bash
ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file>.blenc
```

## Approving a final render (iPad)

1. The **GitHub** app notifies you "Review pending deployment", or open Actions → the waiting run.
2. **Review deployments** → tick `final-approval` → **Approve and deploy**.

**One-time setup:** Settings → Environments → `final-approval` → **Required reviewers**: yourself.
Leave **Prevent self-review** off. Without a reviewer, finals do not pause.

## Commands Claude uses

| Action | Workflow inputs |
|---|---|
| Test one scene | `quality=draft scope=<scene>` |
| Full draft | `quality=draft scope=full` |
| Draft without the built-in closing | `quality=draft end_before_scene=closing` |
| Preview | `quality=preview` |
| Final | `quality=final` (waits for approval) |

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
