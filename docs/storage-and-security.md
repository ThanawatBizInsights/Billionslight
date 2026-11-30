# Storage and security

Owner decision 2026-11-30: **no Google Drive and no other external storage.** GitHub holds the
code. GitHub Actions artifacts deliver videos temporarily, and the owner downloads and archives them.

## Where things live

| What | Where | Never |
|---|---|---|
| Code, episode JSON, schemas, timing locks, docs | GitHub (**public** repository) | media, credentials, cloned-voice audio |
| Rendered videos, thumbnails, scripts, reports | GitHub Actions **artifacts**, kept 3–30 days, then archived by the owner | plain artifacts containing the cloned voice |
| Credentials | GitHub Actions secrets; the Claude cloud environment credential (ElevenLabs proxy); local `.env` | source code, logs, reports, chat |
| Approved voice cache, logo PNGs, owner's outro | the machine that has them (git-ignored), see "Persistent assets" | the public repository in plain form |

## Rules enforced in code

- **Public repository:** Actions logs, job summaries and artifacts are readable by anyone signed in to GitHub.
  - Secrets reach steps only as environment variables (masked by GitHub). The scripts never print them.
  - Media containing the private narrator voice (`PRIVATE_VOICE_KEYS` in `src/cloud/plan.ts`) is **encrypted** before it becomes an artifact (AES-256-GCM, scrypt key from `ARTIFACT_PASSPHRASE`). Without the passphrase it is **withheld** and only reports are uploaded.
  - Reports and summaries are sanitized (`scripts/cloud/sanitize.mjs`).
  - The voice cache is never stored in `actions/cache`, because pull requests from forks can read the default branch's caches.
  - Workflows run only on `workflow_dispatch` (people with write access). Inputs are validated and passed through `env`.
- **Paid calls:** ElevenLabs runs only with `voiceover=regenerate`: a dry run first, then capped by `max_characters` (`0` refuses).
- **Final renders:** they wait in the `final-approval` environment. The owner must add themself as a required reviewer in Settings → Environments; without a reviewer, GitHub does not pause.

## Required secrets

| Secret | Needed for |
|---|---|
| `ARTIFACT_PASSPHRASE` | delivering anything that contains the cloned narrator voice (encrypted). Without it, such media is withheld |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_SUNNY`, `…_HOMEOWNER`, `…_NARRATOR` | only paid `voiceover=regenerate` runs in Actions |

**Not required any more:** `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN`,
`GDRIVE_ROOT_FOLDER_ID`, `GDRIVE_ALLOWED_EMAILS`. If any were added, they can be deleted from the
repository settings; nothing reads them.

## Persistent assets (open decision)

Without external storage, these git-ignored assets exist **only on the machine that created them**
(currently this Claude cloud session, which is temporary):

| Asset | Size | Sensitive? | Needed for |
|---|---|---|---|
| Approved Sunny and Ton voice takes (cache) | ~3 MB | no (stock ElevenLabs voices), but paid | finals |
| Narrator voice takes (owner's clone) | ~0.6 MB | **yes** | finals of episodes with narration |
| Official logo PNGs | 53 KB | no (public branding) | any render showing the logo |
| Owner's branded outro + Sunny outro line | ~4.5 MB | no | finals with the outro |

The options are in the session report of 2026-11-30. No storage service is added without the
owner's decision.

## Git history

- Commit `d2c7689` contains 9 audio-audit WAVs, including a cloned-narrator sample. The owner decided to leave them (2026-11-28).
- No API keys, OAuth tokens, refresh tokens, Drive IDs or the narrator's voice ID are in any commit.
- The removed Google Drive code stays in history. It contains no credentials.

## Retention

GitHub deletes artifacts automatically at the end of their retention period. Nothing else is
deleted automatically.
