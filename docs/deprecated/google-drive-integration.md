> **DEPRECATED (owner decision, 2026-11-30).** Google Drive is no longer used. Production
> delivery is GitHub Actions artifacts (`docs/cloud-rendering.md`). The Drive code, self-test
> workflow and picker page were removed from the active workflow and remain only in Git
> history. Nothing in Google Drive was deleted and no sharing settings were changed.

# Google Drive integration

Google Drive is the permanent store for production assets and finished videos.
GitHub holds code only. This repository is public, so **no Drive IDs or links
are committed or printed**: the root folder ID lives in the `GDRIVE_ROOT_FOLDER_ID`
secret, and file links are written only into render reports stored in Drive.

## 1. Authentication decision (owner-approved 2026-11-29)

| Fact | Consequence |
|---|---|
| The root folder is in a **personal My Drive** (no Shared Drive) | A **service account cannot be used**: it has no storage quota, so uploads into a My Drive folder fail |
| Unattended GitHub Actions runs | **OAuth 2.0 user consent + a refresh token** stored as a GitHub secret |
| Least privilege | Scope **`drive.file` only**. The app sees only files it created and files you grant it with the picker. No access to the rest of your Drive |
| `drive.file` cannot see folders you created yourself | You grant the root folder once on the **picker page** (§3). After that the app creates and manages everything inside it |
| Testing-mode OAuth apps get 7-day refresh tokens | The OAuth consent screen must be **In production**. `drive.file` is a non-sensitive scope, so no Google verification is needed |

**Not approved:** falling back to the full `drive` scope. If `drive.file` turns out to be
insufficient, Claude explains the exact limitation and asks first.

**Limitation of `drive.file`:** files **you** add to Drive by hand (the official logo,
photos of the company building, voice files Claude uploads with the Drive connector)
are invisible to the app until you grant them on the picker page (**Pick asset
files**). Files the app uploads itself need no grant.

Public link sharing is **not** used for access. The app authenticates on its own,
so restricting the folders later does not break it.

## 2. One-time setup (owner, about 15 min; works on iPad, desktop-site mode recommended)

**A. Google Cloud project** (console.cloud.google.com, free, no billing account)
1. Create the project **billionslight-studio**.
2. APIs & Services → Library → enable **Google Drive API** and **Google Picker API**.
3. Google Auth Platform (OAuth consent screen):
   - Branding: app name "Billionslight Studio", your support email.
   - Audience: **External**, then **Publish app → In production**.
   - Data access → Add scope `.../auth/drive.file`.
4. Clients → Create client → **Web application**, name "Billionslight Studio":
   - Authorized JavaScript origins: `https://thanawatbizinsights.github.io`
   - Authorized redirect URIs: `https://developers.google.com/oauthplayground`
   - Note the **Client ID** and **Client secret**.
5. Credentials → Create credentials → **API key**:
   - restrict it to the **Google Picker API**;
   - application restriction: websites `https://thanawatbizinsights.github.io/*`.
6. The **project number** is on the project dashboard (this is the Picker "App ID").

**B. Picker page** (GitHub Pages, free)
1. GitHub → repository Settings → **Pages** → Deploy from a branch → the branch that holds the
   picker, folder `/docs` (or `/` of a picker-only branch, see below) → Save.
2. Open `https://thanawatbizinsights.github.io/Billionslight/drive-picker/`.

Publishing `/docs` makes every document a public web page. `reference-review.md` and
`asset-manifest.md` name suppliers and distributed brands (already public in the
repository, but more discoverable as a site). A picker-only Pages branch avoids that.

**C. Refresh token** (Google OAuth 2.0 Playground)
1. Open developers.google.com/oauthplayground → ⚙ → tick **Use your own OAuth credentials** → paste the Client ID and secret.
2. Step 1: type `https://www.googleapis.com/auth/drive.file` → **Authorize APIs** → sign in → allow.
3. Step 2: **Exchange authorization code for tokens** → copy the **Refresh token**.
   With your own credentials the Playground does not auto-revoke it.

**D. GitHub secrets** (Settings → Secrets and variables → Actions → New repository secret)

| Secret | Value |
|---|---|
| `GDRIVE_CLIENT_ID` | Client ID |
| `GDRIVE_CLIENT_SECRET` | Client secret |
| `GDRIVE_REFRESH_TOKEN` | refresh token from C |
| `GDRIVE_ROOT_FOLDER_ID` | the root folder's ID (shown on the picker page after picking) |
| `ARTIFACT_PASSPHRASE` | any long passphrase (16+ characters), used to encrypt fallback artifacts |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_SUNNY`, `ELEVENLABS_VOICE_HOMEOWNER`, `ELEVENLABS_VOICE_NARRATOR` | only needed for paid `regenerate` runs in the cloud |

**E. Final-render approval gate:** Settings → Environments → **New environment** `final-approval`
→ **Required reviewers**: yourself → Save. This is free on public repositories.
Approve from the GitHub app: notification → Review deployments → Approve.

## 3. Grant access (picker page)

1. Enter the Client ID, API key and project number → **Save and sign in** → allow `drive.file`.
2. **Pick root folder** → choose the production root folder ("Rendered videos"). The page shows its ID for the secret.
3. Later, after adding files yourself (logo, voice files, photos): **Pick asset files** → select them.

The picker grants access to **the app** (your Cloud project), so the refresh token from C can use it.

## 4. Validation (run by Claude after setup)

`Drive self-test` workflow:
1. token scope: must be `drive.file` only (a broader, extra or unverifiable scope fails);
   authentication;
2. root access and sharing state;
3. creation of the missing folders;
4. small non-sensitive file upload (checksum-verified);
5. download;
6. duplicate prevention;
7. failed-upload recovery (a chunk is dropped on purpose and the upload resumes);
8. asset download;
9. private-media guard: reports whether the real destinations are owner-only (private
   media is withheld otherwise; expected during the link-shared testing period).

Then a short scene render plus upload, which you open on the iPad. Then the full benchmark.

## 5. Folder structure (created only if missing; nothing renamed, moved or deleted)

```
<root>/
  01_Brand_Assets/   Official_Logo/ Sunny/ Lumi/ Nutty/ Company_Building/ Visual_Standards/
  02_Reusable_Assets/ Voiceovers/ Background_Music/ Sound_Effects/ Intro_Outro/ 3D_Models/
  03_Episodes/EP001/ Script/ Storyboard/ Audio/ Draft_480p/ Preview_720p/ Final_1080p/ Thumbnails/ Reports/
  04_Final_Videos/   Vertical_9x16/ Landscape_16x9/      (shortcuts to finals, no second copy)
  05_Render_Reports/ Benchmarks/ Quality_Checks/         (shortcuts to reports)
  06_Archive/
```

**Do not create these folders by hand.** Under `drive.file` the app cannot see
folders you make yourself, so it would create a second set next to them. Let the
self-test create them, then drop your own files *into* them and grant those files
on the picker page.

Episode folders come from `src/episodes/episode-codes.json`. Lumi and Nutty folders are
storage only (planned characters, not approved models).

## 6. Uploads

- Resumable upload in 8 MiB chunks. A dropped chunk resumes from the byte Drive confirms.
- Verified by MD5 and size against a fresh read of the stored file.
- Limited retries: 5 attempts with exponential backoff, only on 429 / 5xx / network errors.
- Every file carries `appProperties` (`bl_sha256`, `bl_base`, `bl_version`, `bl_kind`):
  - the same content is never uploaded twice (a retry finds it);
  - new content gets the next `_vNN`.
- **Never overwrites or deletes.** Finals are therefore never replaced automatically.
- Names:

  | File | Name |
  |---|---|
  | Draft video | `BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_v01.mp4` |
  | Preview / final | `…_PREVIEW_v01.mp4`, `…_FINAL_v01.mp4` |
  | Final extras | `…_FINAL_v01_-14LUFS.mp4`, `…_FINAL_v01.th.srt` |
  | Thumbnail | `Thumbnails/…_v01.jpg` |
  | Render report | `Reports/BL_EP001_RenderReport_v01.json` |

  Scene tests add `_SCN-<scene>`.
- The render report (in Drive) holds sizes, upload time, verification, Drive storage use,
  file IDs and links, render times and peak memory.
- If the upload fails, the local output is kept and attached as an artifact (encrypted if it contains the private voice).

## 7. Reusable assets

| Asset | Drive folder | How it gets there |
|---|---|---|
| Approved Thai voices (`el-<sha>.wav/.json`, content-addressed) | `02_Reusable_Assets/Voiceovers` | paid `regenerate` runs upload new takes automatically; existing takes via the Drive connector + picker grant |
| Official logo PNGs | `01_Brand_Assets/Official_Logo` | Drive connector copy + picker grant |
| Music, SFX | — | original procedural library, regenerated on the runner (free) |

Runs download only what the episode needs (`drive-sync pull --episode`). A content
checksum (SHA-256) is checked on download.
