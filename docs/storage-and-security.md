# Storage and security

Owner decision 2026-11-30: **no Google Drive and no other external storage.** GitHub holds the
code. GitHub Actions artifacts deliver videos temporarily, and the owner downloads and archives them.

## Where things live

| What | Where | Never |
|---|---|---|
| Code, episode JSON, schemas, timing locks, docs | GitHub (**public** repository) | media, credentials, cloned-voice audio |
| Rendered videos, thumbnails, scripts, reports | GitHub Actions **artifacts**, kept 3–90 days, then archived by the owner | plain artifacts containing the cloned voice |
| Credentials | GitHub Actions secrets; the Claude cloud environment credential (ElevenLabs proxy); local `.env` | source code, logs, reports, chat |
| Approved voice cache, logo PNGs, owner's outro | git-ignored locally; encrypted vault on branch `asset-vault` (see "Persistent assets") | the public repository in plain form |

## Rules enforced in code

- **Public repository:** Actions logs, job summaries and artifacts are readable by anyone signed in to GitHub.
  - Secrets reach steps only as environment variables (masked by GitHub). The scripts never print them.
  - Media containing the private narrator voice (`PRIVATE_VOICE_KEYS` in `src/cloud/plan.ts`) is **encrypted** before it becomes an artifact (AES-256-GCM, scrypt key from `ARTIFACT_PASSPHRASE`). Without the passphrase it is **withheld** and only reports are uploaded.
  - Reports and summaries are sanitized (`scripts/cloud/sanitize.mjs`).
  - The voice cache is never stored in `actions/cache`, because pull requests from forks can read the default branch's caches.
  - Workflows run only on `workflow_dispatch` (people with write access). Inputs are validated and passed through `env`.
- **Paid calls:** only in `voice-generate.yml` ([voice-generation.md](voice-generation.md)): dry run, owner-approved character count, budget, `voice-approval` environment. Render workflows never get the key.
- **Final renders:** they wait in the `final-approval` environment, and since 2026-12-06 a `check-gate` job refuses to start a final unless that environment has a required reviewer (`scripts/cloud/check-approval-gate.mjs`). The owner adds himself in Settings → Environments → final-approval.
- **Supply chain:** every action is pinned to a full commit SHA (version in a comment); workflows have read-only `contents` permission; the vault is decrypted only after `npm ci` and the tests.
- **Branch protection:** recommended settings in [security/branch-protection.md](security/branch-protection.md) (owner applies them).

## Required secrets

| Secret | Needed for |
|---|---|
| `ARTIFACT_PASSPHRASE` | decrypting the asset vault (approved voices, logos, outro) and encrypting delivered media that contains the cloned narrator voice. Without it, such media is withheld and finals cannot run |
| `ELEVENLABS_API_KEY` | only the paid `generate` job of `voice-generate.yml` |
| `ELEVENLABS_VOICE_SUNNY`, `…_HOMEOWNER`, `…_NARRATOR` | `voice-generate.yml` (dry run + generate) |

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

- Encryption (`scripts/cloud/encrypt-outputs.mjs`): **BLENC2** since 2026-12-06 — AES-256-GCM, key =
  scrypt(`ARTIFACT_PASSPHRASE`, N=2^17, r=8, p=1), with the KDF parameters and a context label (vault:
  `billionslight-vault`; artifacts: the file name) authenticated as AAD, so parameters cannot be
  downgraded and one encrypted file cannot be swapped for another. **BLENC1** (N=2^15, vault v1–v4 and
  artifacts delivered before 2026-12-06) still decrypts unchanged. The passphrase was not changed.
  Inside: a `BLVAULT1` archive with a SHA-256 per file (`scripts/cloud/vault.mjs`). File names are
  inside the encrypted part; `vault.json` holds only size, SHA-256 and file count.
- **Pinned:** renders restore only the commit in `src/cloud/vault-pin.json` (v5 `ea60a17`, BLENC2 re-wrap of
  v4 with an identical archive) and check its SHA-256 against the pin and `vault.json`, then every file's
  checksum; files are written only under `public/assets/` (mode 0600). The commit is recorded in each
  production manifest. Change the pin only after **Vault check** passed for the new commit.
  Without the secret: drafts/previews continue with placeholder voices (warning); finals and
  `outro=brand` stop.
- **Vault check** workflow (`vault-check.yml`, manual): decrypts and verifies the pinned commit (or an
  explicit commit, input `commit`) without writing or rendering, and reports whether `final-approval`
  pauses for the owner — run it after setting or changing the secret and before changing the pin.
- Re-wrap an existing vault in the current format without changing its contents:
  `node scripts/cloud/vault.mjs rewrap --in=<old assets.blenc> --manifest=<old vault.json> --out=<dir> --passphrase-file=…`.
- Update the vault after new approved voices: `node scripts/cloud/vault.mjs pack --out=<dir>
  --passphrase-file=.secrets/ARTIFACT_PASSPHRASE.txt`, then commit the two files to `asset-vault`
  (a new commit; never rewrite that branch).
- Changing the passphrase means re-packing the vault with the new one AND updating the secret.

## Git history

- (Removed by the history rewrite of 2026-12-08 — see `security/history-rewrite-sha-map.md`.) Commit `d2c7689` contained 9 audio-audit WAVs; `B-dialogue-only-full.wav` includes ≈ 2.4 s of the
  cloned narrator (line `narrator-01`). Investigation: [security/git-history-audio.md](security/git-history-audio.md).
  Removal approved in principle (owner, 2026-12-07); plan, fresh encrypted backup and dry run:
  [security/history-remediation-plan.md](security/history-remediation-plan.md); support request draft:
  [security/github-support-request.md](security/github-support-request.md). **Not executed until the owner
  replies "confirm history rewrite".**
- `tests/workflow-security.test.ts` fails if any audio, video or encrypted media is tracked.
- No API keys, OAuth tokens, refresh tokens, Drive IDs or the narrator's voice ID are in any commit.
- The removed Google Drive code stays in history. It contains no credentials.

## Network access for delivery in Claude (owner D4, 2026-12-07)

Claude's cloud session runs with **limited** network access (environment "Billionslight", personal). To download
rendered artifacts for delivery in the chat it may reach only:

| Host(s) | Purpose |
|---|---|
| `api.github.com` (via the session's GitHub access) | run status, artifact lists, the signed download redirect |
| `productionresultssa0.blob.core.windows.net` … `productionresultssa40.blob.core.windows.net` (41 exact hosts) | GitHub's own artifact storage: `GET /repos/…/artifacts/{id}/zip` answers with a short-lived signed URL on one of these shards |
| `api.elevenlabs.io` | paid voices only, key injected by the proxy (never visible to Claude), owner approval per run |

- No wildcard and no unrestricted access: `*.blob.core.windows.net` would admit every Azure customer's storage,
  so each GitHub shard is listed by exact name. Downloaded media containing the narrator are encrypted (BLENC2)
  and decrypted only inside the session; nothing is re-uploaded.
- Why interruptions happened: GitHub spreads artifacts over numbered storage shards and the allowlist covered
  sa0–sa20; a preview landed on sa30. Shards up to sa40 are now listed (seen so far: up to sa30). If a download
  is refused, the proxy names the host; Claude proposes adding that one exact `productionresultssaNN` host
  (the owner approves the change), so a new shard costs one approval, not a workaround.
- Credentials: the GitHub token and the ElevenLabs key are held by the session proxy; Claude never prints them,
  and the passphrase file stays local (`.secrets/`, git-ignored).

## Retention

Owner policy (D4, 2026-12-06): scene tests 3 days · drafts 7 · previews 14 · **finals 90** · reports 90 ·
parallel segments 1. GitHub caps retention at the repository's maximum (Settings → Actions → General →
Artifact and log retention; public repositories allow up to 90). The manifest and job summary show the
real expiry date returned by GitHub. Existing artifacts keep their original expiry.
GitHub deletes artifacts automatically at the end of their retention period. Nothing else is
deleted automatically.
