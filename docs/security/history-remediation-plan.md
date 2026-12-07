# Private narrator voice in git history — remediation plan (owner D4, 2026-12-07)

Status: **plan + isolated dry run done. Nothing has been rewritten or force-pushed.** The rewrite waits
for the owner's final confirmation. Read with `git-history-audio.md` (the D5 investigation).

## 1. What is affected

| Item | Value |
|---|---|
| Files | 9 WAVs under `renders/phase-4-review/audio-audit/` (≈ 9 MB) — `B-dialogue-only-full.wav` holds ≈ 2.4 s of the owner's earlier cloned narrator; 8 hold Sunny / Ton ElevenLabs library voices |
| Git objects | 9 blobs: `67634a30` (narrator mix), `bf3b8323`, `6975ef42`, `c7d66b11`, `cead5299` (Sunny), `2e558297`, `34554cb2`, `3bb05cf6`, `9e6f1b9c` (Ton) |
| Commits | added in `d2c7689`, untracked in `26bc3cc` (2026-11-28); present in the tree of `d2c7689` only |
| Branches | `main` and the default branch `claude/sleepy-hamilton-8kxdx4` contain `d2c7689`; `asset-vault` (orphan) does **not** |
| Tags / releases | none |
| Pull requests | #1 (open, default branch → main): `refs/pull/1/head` and `refs/pull/1/merge` contain `d2c7689` |
| Forks | 0 (2026-12-07); stars 0, watchers 0 |
| Other media in history | none — the only other binaries are the 5 encrypted vault packs on `asset-vault` (intended) |

## 2. Remove the other 8 WAVs as well? — recommended: yes

They are raw test takes of ElevenLabs library voices. Nothing uses them (they were untracked the same
day), and whether raw library-voice clips may sit in a public repository has not been verified. Removing
them in the same rewrite costs nothing extra. The 3 small text files beside them (`.th.srt`,
`segments.json`, `v3-timed.json`) are still tracked today and stay; `dialogue-only.props.json` (cache keys
only, no voice IDs) stays in history.

## 3. Exposure outside the branches

- **Pull request #1:** its head ref follows the branch, so after the force-push it points at the new
  history. The PR timeline keeps a "force-pushed" entry whose old commits stay viewable by SHA until
  GitHub removes them. Repository owners cannot delete `refs/pull/*` themselves.
- **Old commits by SHA / raw URLs:** GitHub keeps unreachable objects for an unspecified time; anyone who
  knows an old SHA can still open it until GitHub Support purges them.
- **Workflow run pages** show old head SHAs (text only; no audio).
- **Clones made by others:** cannot be known or recalled (0 forks; the repository is public).
- **Search engines / archives:** WAV files are not indexed by GitHub code search; third-party archives
  are unknown.
- After the rewrite the owner files a GitHub Support request ("remove sensitive data": the 9 blob SHAs
  above, PR #1, cached views). That is the only way to purge the PR timeline and unreachable objects.

## 4. Recovery backup (encrypted)

- `git bundle` of `main` + the default branch (pre-rewrite, all history incl. the 9 WAVs), encrypted with
  BLENC2 (scrypt 2^17, AES-256-GCM, context = file name, key from the existing `ARTIFACT_PASSPHRASE`).
- Verified 2026-12-07: decrypts byte-identical; `git clone` from it restores the branch head and all
  9 WAVs. 6.2 MB.
- Stored **only** as a private attachment in the owner's Claude conversation — never in the repository,
  an Actions artifact or any other service. A fresh bundle is made immediately before the real rewrite.
- `asset-vault` is not part of the bundle: it is not rewritten.

## 5. Production assets

Vault check run 47743423048 (2026-12-07): pinned vault v5 `ea60a17` decrypts, 328 files, 160 cached
voice takes, 8 other assets (logos, outro) — the approved EP001–EP004 assets do not depend on the
removed WAVs. `asset-vault` and `src/cloud/vault-pin.json` keep their SHAs.

## 6. Dependencies on commit SHAs

| Reference | Effect | Action |
|---|---|---|
| 66 commits from `d2c7689` onwards (default branch), 10 on `main` | new SHAs; content identical except the 9 WAVs; their SSH signatures are dropped (cannot be re-signed) | SHA map recorded |
| 28 commits before `d2c7689` | **unchanged** (same SHAs, signatures kept) | — |
| Docs mentioning `d2c7689`, `26bc3cc`, `d4b010f`, `41c955f` | old SHAs | replaced with new SHAs + "(old …)" |
| Production manifests / REPORT artifacts / run pages (`source.commit`) | immutable, keep old SHAs | public SHA map `history-rewrite-sha-map.md` for delivered renders |
| `vault-pin.json`, `asset-vault` | unchanged | — |
| PR #1 | head follows the branch | — |
| Every clone (Claude sessions, MacBook) | must re-clone or `git fetch && git reset --hard origin/<branch>` | instructions in the report |
| Branch protection | not applied yet — applied **after** the rewrite (owner D3) | — |

## 7. Procedure (after the owner's final confirmation)

1. Fresh mirror clone; record every ref; make + encrypt + verify the bundle; deliver it in Claude.
2. `git filter-repo --path-glob 'renders/phase-4-review/audio-audit/*.wav' --invert-paths
   --refs ^<parent of d2c7689> refs/heads/main refs/heads/claude/sleepy-hamilton-8kxdx4`
3. Verify locally: 0 WAV objects reachable; HEAD trees identical to before on both branches; commit
   counts identical; pre-`d2c7689` SHAs unchanged; no file differs except the 9 WAVs.
4. `git push --force-with-lease=<branch>:<old sha>` for both branches (fails safely if anything moved).
5. Verify on GitHub: branch heads = new SHAs; raw URLs of the WAVs at the new commits 404; PR #1 head
   updated; Actions: typecheck + tests, Vault check, one draft render (parallel default).
6. Update docs SHAs + write the SHA map; re-clone this session.
7. Apply branch protection (D3) and verify it (including that renders and the vault check still run).
8. Owner files the GitHub Support request; residual exposure documented.

## 8. Rollback

If any step 4–7 fails: `git push --force-with-lease` the old heads back from the encrypted bundle
(`git fetch billionslight-pre-rewrite.bundle 'refs/heads/*:refs/heads/*'`). Everything returns to the
pre-rewrite state; nothing else (vault, artifacts, secrets, settings) is touched by the rewrite.

## 9. Dry run (2026-12-07, isolated copy in the session scratchpad — nothing pushed)

| Check | Result |
|---|---|
| Commits rewritten | 66 (only `d2c7689` onwards) |
| Earlier commits | SHAs unchanged |
| HEAD tree, default branch / `main` | identical to before |
| Commit counts | 94 / 38 before and after |
| Files changed in any commit, other than the 9 WAVs | 0 |
| WAV objects reachable from the new branches | 0 |
| First dry run (whole folder, all commits) | rejected: it also removed 3 tracked text files and re-wrote all 94 commits (signatures) |
