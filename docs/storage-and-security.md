# Storage and security

Owner decision 2026-11-30: **no Google Drive and no other external storage.** GitHub holds the
code. GitHub Actions artifacts deliver videos temporarily, and the owner downloads and archives them.

## Where things live

| What | Where | Never |
|---|---|---|
| Code, episode JSON, schemas, timing locks, docs | GitHub (**public** repository) | media, credentials, cloned-voice audio |
| Rendered videos, thumbnails, scripts, reports | GitHub Actions **artifacts**, kept 3–30 days, then archived by the owner | plain artifacts containing the cloned voice |
| Credentials | GitHub Actions secrets; the Claude cloud environment credential (ElevenLabs proxy); local `.env` | source code, logs, reports, chat |
| Approved voice cache, logo PNGs, owner's outro | git-ignored locally; encrypted vault on branch `asset-vault` (see "Persistent assets") | the public repository in plain form |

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
| `ARTIFACT_PASSPHRASE` | decrypting the asset vault (approved voices, logos, outro) and encrypting delivered media that contains the cloned narrator voice. Without it, such media is withheld and finals cannot run |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_SUNNY`, `…_HOMEOWNER`, `…_NARRATOR` | only paid `voiceover=regenerate` runs in Actions |

**Not required any more:** `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN`,
`GDRIVE_ROOT_FOLDER_ID`, `GDRIVE_ALLOWED_EMAILS`. If any were added, they can be deleted from the
repository settings; nothing reads them.

## Persistent assets: encrypted asset vault (owner decision, 2026-11-30)

The repository stays public. The git-ignored assets a fresh runner needs travel as **one
encrypted file** on the orphan branch `asset-vault` (`vault/assets.blenc` + `vault/vault.json`):

| Asset | Sensitive? | Needed for |
|---|---|---|
| Approved voice cache (Sunny, Ton, narrator = owner's clone) | **yes** (narrator) · paid | real voices in any render; finals |
| Official logo PNGs | no (public branding, but never committed in plain form) | renders showing the logo, 16:9 outro |
| Owner's branded outro 9:16 (original, unchanged) + 16:9 recomposition + Sunny outro line | no | `outro=brand` renders |
| Building photo crop (licence plates censored; the uncensored photo is never packed) | no | 16:9 outro |

- Encryption: AES-256-GCM, key = scrypt(`ARTIFACT_PASSPHRASE`) (`scripts/cloud/encrypt-outputs.mjs`).
  Inside: a `BLVAULT1` archive with a SHA-256 per file (`scripts/cloud/vault.mjs`). File names are
  inside the encrypted part; `vault.json` holds only size, SHA-256 and file count.
- The render workflow decrypts it in **Restore private assets** before rendering, verifies the
  blob against `vault.json` and every file's checksum, and writes only under `public/assets/`.
  Without the secret: drafts/previews continue with placeholder voices (warning); finals and
  `outro=brand` stop.
- **Vault check** workflow (`vault-check.yml`, manual): decrypts and verifies without writing or
  rendering — run it after setting or changing the secret.
- Update the vault after new approved voices: `node scripts/cloud/vault.mjs pack --out=<dir>
  --passphrase-file=.secrets/ARTIFACT_PASSPHRASE.txt`, then commit the two files to `asset-vault`
  (a new commit; never rewrite that branch).
- Changing the passphrase means re-packing the vault with the new one AND updating the secret.

## Git history

- Commit `d2c7689` contains 9 audio-audit WAVs, including a cloned-narrator sample. The owner decided to leave them (2026-11-28).
- No API keys, OAuth tokens, refresh tokens, Drive IDs or the narrator's voice ID are in any commit.
- The removed Google Drive code stays in history. It contains no credentials.

## Retention

GitHub deletes artifacts automatically at the end of their retention period. Nothing else is
deleted automatically.
