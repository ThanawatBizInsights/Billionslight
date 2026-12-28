# Audio files in the public git history (D5 investigation, 2026-12-06)

Read-only investigation. Nothing was rewritten, force-pushed or deleted.

## Finding

Commit `d2c7689` (2026-11-28, "Audio audit: Thai spoken numbers…") added 9 WAV files (≈ 9 MB) under
`renders/phase-4-review/audio-audit/`. Commit `26bc3cc` (same day) stopped tracking them, but they
remain in history. Both commits are reachable from `main` and the default branch.

| File | Content | Voice |
|---|---|---|
| `B-dialogue-only-full.wav` (4.96 MB) | dialogue-only mix of `phase4-dialogue-test`, 7 lines | Sunny + Ton library voices **and `narrator-01` (≈ 2.4 s) in the owner's cloned voice "Thanawat"** (the clone used before the 2026-12-02 re-clone) |
| `sunny-01-A-raw-elevenlabs.wav`, `sunny-01-A2-raw-eleven_v3-th.wav`, `sunny-01-B-dialogue-only-render.wav`, `sunny-01-C-full-mix.wav` | one Sunny line, 4 processing stages | ElevenLabs library voice (Sunny) |
| `ton-01-A-raw-elevenlabs.wav`, `ton-01-A2-raw-eleven_v3-th.wav`, `ton-01-B-dialogue-only-render.wav`, `ton-01-C-full-mix.wav` | one Ton line, 4 processing stages | ElevenLabs library voice (Ton) |
| (beside them, not audio) `dialogue-only.props.json`, `segments.json`, `v3-timed.json`, `.th.srt` | timing / subtitle data | cache keys only — no voice IDs |

Evidence: the episode at `d2c7689` has a `narrator-01` line (no `castId` → narrator), and
`dialogue-only.props.json` at that commit shows it as `voiceKey: narrator, source: elevenlabs`.
`docs/audio-pipeline.md` at that commit maps `narrator` to the owner's cloned voice.
**Correction:** the Stage A audit dashboard said these files contained no cloned-narrator audio. That was
wrong. The earlier note in `storage-and-security.md` ("including a cloned-narrator sample; the owner
decided to leave them, 2026-11-28") was right.

## Exposure

- **Publicly downloadable:** yes. Any file at that commit can be fetched through GitHub's raw file URLs
  (checked with a header-only request on a Sunny file: HTTP 200).
- **Forks:** 0. Stars/watchers: 0 (2026-12-06). Clones made by others cannot be known or recalled.
- **Credentials or confidential data:** none. Full-history searches found no API keys, no ElevenLabs voice
  ID of the narrator (0 commits), no passphrase, no `.env`. The Sunny/Ton library voice IDs appear in docs
  (they are public library voices).
- **Practical risk (assessment):** ≈ 2.4 s of the owner's voice. If the narrated episodes are published on
  Facebook / YouTube, much more of the same voice is already public there, so the extra exposure from git
  is small. A short sample is a weak but non-zero input for voice cloning by others.

## Licensing (not legal advice)

- Sunny and Ton are ElevenLabs Voice Library voices. Use of generated audio is governed by ElevenLabs'
  terms and the Voice Library terms for each voice. Publishing in the finished videos is the intended
  use. Whether raw test clips may also sit in a public repository has **not been verified**; the owner
  can check the current ElevenLabs Terms of Service and Voice Library terms.
- The narrator is the owner's own voice; the question is consent and impersonation risk, not a licence.

## Options

| Option | Effect | Cost / risk |
|---|---|---|
| **A. Keep as is (current state)** | nothing changes | the clip stays downloadable |
| **B. Rewrite history** (remove the folder from every branch except `asset-vault`) | the files disappear from branches | every commit SHA after 2026-11-28 changes (see below); copies already fetched by others remain; GitHub may keep cached views until GitHub Support purges them |
| C. Rotate the narrator clone in ElevenLabs | — | does not remove the published clip; the clone was already replaced on 2026-12-02 |

### Consequences of a rewrite (option B)

- New SHAs for every commit from `d2c7689` onwards on `main` and the default branch. References to old
  SHAs break: workflow run pages and render reports (e.g. EP004 final, source `d4b010f`), production
  manifests, docs and chat history. The runs and their artifacts are not deleted, but their source commit
  becomes unreachable on the branches.
- Every clone (Claude sessions, the MacBook) must be re-cloned or hard-reset.
- Branch protection (once enabled) must be lifted temporarily for the force-push.
- `asset-vault` is an orphan branch and is not affected; `vault-pin.json` keeps working.

### Procedure, only after separate owner approval

1. Back up: `git clone --mirror` → `git bundle create billionslight-pre-rewrite.bundle --all`; owner archives the bundle privately (it contains the clip; never upload it).
2. `git filter-repo --path renders/phase-4-review/audio-audit/ --invert-paths --refs main claude/sleepy-hamilton-8kxdx4`.
3. Verify: no media in `git log --all --name-only`, `npm run typecheck && npm test` pass, file tree at HEAD identical to the pre-rewrite HEAD (`git diff <old> <new>` empty).
4. Force-push both branches (with protection temporarily lifted), then re-enable protection.
5. Ask GitHub Support to purge cached views and unreachable objects for the removed paths.
6. Record the old→new SHA map (`filter-repo`'s `commit-map`) in `docs/security/` so old reports can be traced.
7. **Recovery:** if anything breaks, push the branches back from the bundle (`git fetch bundle 'refs/*:refs/*'`).

## Prevention (done 2026-12-06)

- `.gitignore` blocks `*.wav *.mp3 *.m4a *.aac *.flac *.ogg *.opus *.mp4 *.mov *.webm *.mkv *.blenc`
  everywhere, plus `.env` and `.secrets/`.
- `tests/workflow-security.test.ts` fails if any audio, video or encrypted media file is tracked, so a
  commit with media fails the test suite that runs before every render and commit.
