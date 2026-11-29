# Storage and security

## Where things live

| What | Where | Never |
|---|---|---|
| Code, episode JSON, schemas, timing locks, docs | GitHub (**public** repository) | media, credentials, Drive IDs/links, reference images, logo files |
| Finished videos, drafts, reports, approved voices, brand assets | Google Drive (owner's My Drive) | public sharing set by the studio |
| Temporary render output | runner disk → Drive; GitHub artifacts 7 days as a fallback | plain artifacts containing the cloned voice |
| Credentials | GitHub Actions secrets; the Claude cloud environment credential for ElevenLabs; local `.env` | source code, logs, reports, chat |

## Rules enforced in code

- **Public repository:** Actions logs, job summaries and artifacts are readable by anyone (artifacts need a GitHub login). So:
  - secrets reach steps only as env vars. GitHub masks them, and the scripts never print tokens;
  - summaries show Drive folder paths and file names, never IDs or links;
  - media containing the private narrator voice is encrypted before it becomes an artifact
    (AES-256-GCM, scrypt key from `ARTIFACT_PASSPHRASE`). Without the passphrase, only reports are attached;
  - the voice cache is never stored in `actions/cache`, because pull requests from forks can read
    the default branch's caches. It comes from Drive with secrets that fork pull requests never receive;
  - workflows run only on `workflow_dispatch` (people with write access).
    Inputs are validated and passed to shell steps through `env`.
- **Private voice guard (effective access):** before private narrator audio, or a render
  containing it, is uploaded, `drive-sync` reads the permissions of **every folder from the
  root to the actual destination** (quality folder, Thumbnails, `04_Final_Videos`,
  `Voiceovers`). The upload is withheld when any of them allows anyone with the link, a
  domain, a group or any user other than the owner and the authorised account (plus the
  optional `GDRIVE_ALLOWED_EMAILS` secret), or when the permissions cannot be read.
- **Least privilege:** Drive scope `drive.file` only. Every Drive command first checks the
  token's scopes through Google's tokeninfo endpoint and **fails** if the token carries any
  other scope or its scope cannot be verified. Full-Drive access requires the owner's
  explicit approval.
- **Sanitized public reports:** the full render report (Drive IDs and links) is stored only
  in Drive (`03_Episodes/EPxxx/Reports/`). `out/report.json`, the job summary and fallback
  artifacts get a sanitized copy (`scripts/cloud/sanitize.mjs` removes IDs, parents and
  Drive/Docs URLs); job summaries are passed through the same filter.
- **Paid calls:** ElevenLabs only with `voiceover=regenerate`. A dry run comes first, then the `max_characters` budget applies (`0` refuses).
- **No destructive operations:** the Drive client has no delete or update calls. Versions only increase.

## Temporary testing period (owner decision, 2026-11-29)

Both Drive folders stay "Anyone with the link" while the owner reviews the first
results. During this period:
- only non-sensitive test files and renders **without** the cloned narrator are uploaded;
  this is enforced by the private voice guard above;
- placeholder voices (approved timing) stand in for narrator lines on the runner;
- the owner restricts both folders after approving the outcome. The integration keeps working, because access is authenticated rather than link-based.

The studio never changes sharing permissions.

## .gitignore (generated files)

MP4/MOV/WAV/AAC/M4A everywhere, render outputs (`out/`, `renders/**`), image
sequences and frames, the voice cache and generated audio (`public/assets/audio/*`),
encrypted artifacts (`*.blenc`), Remotion browser caches, `.env*` (except
`.env.example`), key/token/credential JSON files, reference copies and logo files.

## Git history audit (2026-11-29; no history rewritten)

| Finding | Status |
|---|---|
| Commit `d2c7689`: 9 audio-audit WAVs, incl. `B-dialogue-only-full.wav` with the cloned narrator sample | Owner decided to leave it (2026-11-28). Files untracked since |
| API keys, OAuth tokens, refresh tokens, service-account keys | none found (full-history pattern scan) |
| Narrator voice ID | not in any commit |
| Drive folder IDs / links | not in any commit |
| Owner's email address | not in tracked files (checked in this change's diff) |

## Retention

Nothing is deleted automatically. A retention policy (e.g. archive drafts older
than N weeks to `06_Archive`) will be proposed separately for approval.
