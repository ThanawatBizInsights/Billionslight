# Production workflow (cloud-first)

Your MacBook can stay off for the whole process. Everything happens in
Claude Code (cloud), GitHub Actions and Google Drive.

| # | Step | Who | Where |
|---|---|---|---|
| 1 | Request an episode | You | Claude app (iPad/Mac/phone) |
| 2 | Episode JSON, script, claims, storyboard, mock-voice animatic | Claude | repo + Drive `03_Episodes/EPxxx/Script, Storyboard` |
| 3 | Approve script and claims | You | chat |
| 4 | Voices: dry run (character count) → **your approval** → paid generation | Claude | ElevenLabs |
| 5 | **Draft** render (480p) → Drive `Draft_480p/` | Claude triggers | GitHub Actions |
| 6 | Review the draft | You | Drive app |
| 7 | Revisions | Claude | repo |
| 8 | **Preview** (720p) when needed → `Preview_720p/` | Claude triggers | GitHub Actions |
| 9 | **Approve the final**: start it yourself, or approve the waiting `final-approval` gate | You | GitHub app |
| 10 | **Final** (1080×1920) + −14 LUFS copy + Thai `.srt` → `Final_1080p/`, shortcut in `04_Final_Videos/Vertical_9x16/` | GitHub Actions | |
| 11 | Download / publish | You | Drive app |

## On the iPad

**Review a draft**
1. Open the **Google Drive** app → the production root → `03_Episodes` → `EP001` → `Draft_480p`.
2. Tap `BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_vNN.mp4` and play it. Higher versions are newer.
3. Send feedback to Claude in the chat.

**Approve a final render that Claude started**
1. The **GitHub** app notifies you "Review pending deployment" (or open Actions → Render episode → the waiting run).
2. Tap **Review deployments** → tick `final-approval` → **Approve and deploy**.

**Start a render yourself** (github.com in Safari, or the GitHub app → repository → Actions)
1. **Render episode** → **Run workflow**.
2. Choose episode, quality, scope (`full`), upload (`drive`) → **Run workflow**.
3. When the run is green, the summary lists the Drive folder and file name. Open the file in the Drive app.

**If a run is red:** open the run → the summary table shows which check failed. Ask
Claude "why did run #N fail?". Claude reads the logs and fixes it.

## Commands Claude uses

| Action | Command |
|---|---|
| Draft of one scene | `render-episode.yml` with `quality=draft scope=<scene>` |
| Full draft | `quality=draft scope=full` |
| Final | `quality=final` (waits for approval) |
| Benchmark | `benchmark=true` |
| Drive validation | `drive-selftest.yml` |

Episode identity and file tags: `src/episodes/episode-codes.json` (EP001 = `phase5-blackout-sunny-day`, tag `OnGrid_Blackout`).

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
