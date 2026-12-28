# Private narrator voice in git history — remediation plan (owner D4 2026-12-07; revision 2)

Status: **EXECUTED 2026-12-08** after the owner's "confirm history rewrite" — see section 9. (Earlier: approved in principle; fresh backup + fresh dry run done 2026-12-07 04:15 UTC. Nothing had been
rewritten or force-pushed.** Execution starts only after the owner replies **"confirm history rewrite"**.
Read with `git-history-audio.md` (the investigation).

## 1. What is affected (re-checked 2026-12-07 04:10 UTC)

| Item | Value |
|---|---|
| Files | 9 WAVs under `renders/phase-4-review/audio-audit/` (≈ 9 MB) — `B-dialogue-only-full.wav` holds ≈ 2.4 s of the owner's earlier cloned narrator; 8 hold Sunny / Ton ElevenLabs library voices |
| Git objects | 9 blobs: `67634a30` (narrator mix), `bf3b8323`, `6975ef42`, `c7d66b11`, `cead5299` (Sunny), `2e558297`, `34554cb2`, `3bb05cf6`, `9e6f1b9c` (Ton) |
| Commits | added in `d2c7689`, untracked in `26bc3cc` (2026-11-28); in the tree of `d2c7689` only |
| Branches | `main` (`c103f96`) and the default branch `claude/sleepy-hamilton-8kxdx4` (`540491d`) contain `d2c7689`; `asset-vault` (`ea60a17`, orphan) does **not** |
| Tags / releases | none / none |
| Pull requests | #1 only (open, default branch → `main`): `refs/pull/1/head` and `refs/pull/1/merge` contain `d2c7689` |
| Forks | 0; repository public |
| Other media in history | none — the only other binaries are the encrypted vault packs on `asset-vault` (intended) |

All 9 WAVs are removed (owner-approved recommendation): nothing uses them and raw library-voice clips do not
belong in a public repository. The 3 small text files beside them (`.th.srt`, `segments.json`,
`v3-timed.json`) are still tracked and stay.

## 2. Recovery backup (fresh, encrypted, verified — 2026-12-07 04:15 UTC)

| Backup | Content | Size | Verified |
|---|---|---|---|
| `billionslight-rewritten-branches-pre-rewrite-2026-12-07.bundle.blenc` | `main` + default branch, full history incl. the 9 WAVs | 6.2 MB | decrypts byte-identical (SHA-256); `git clone` restores head `540491d`, `main` `c103f96`, 9 WAVs |
| `billionslight-pre-rewrite-2026-12-07.bundle.blenc` | every ref incl. `asset-vault` and PR refs | 210 MB | same checks + vault commit `ea60a17` present, `git fsck` clean |

- BLENC2 (scrypt 2^17, AES-256-GCM, context = file name), key = the existing `ARTIFACT_PASSPHRASE`.
- The compact backup is delivered **only** as a private attachment in the owner's Claude conversation; never
  in the repository, an Actions artifact or any other service. The plaintext bundles were deleted after
  encryption. The full backup stays in the session scratchpad until the work is verified (the vault is not
  rewritten and remains on GitHub).
- A new bundle is made again immediately before the push if any branch moved after this backup.

**Recovery procedure** (tested):
```
ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs billionslight-rewritten-branches-pre-rewrite-2026-12-07.bundle.blenc
git clone billionslight-rewritten-branches-pre-rewrite-2026-12-07.bundle restore -b claude/sleepy-hamilton-8kxdx4
cd restore && git push --force origin claude/sleepy-hamilton-8kxdx4 main      # rollback only
```

## 3. Production assets and the vault

- Pinned vault v5 `ea60a17` (`src/cloud/vault-pin.json`): last Vault check 47743423048 — decrypts, 328 files,
  160 approved voice takes, logos, outro. It lives on `asset-vault`, which the rewrite **does not touch**.
- No approved EP001–EP004 asset is in the removed paths; the episode data, timing locks, voice cache (vault)
  and every tracked file stay byte-identical (dry run: 0 non-WAV differences in all 73 rewritten commits).
- Delivered artifacts (finals, previews) are separate from git history and are not affected.

## 4. Fresh dry run (2026-12-07 04:12 UTC, isolated copy — nothing pushed)

| Check | Result |
|---|---|
| Command | `git filter-repo --path-glob 'renders/phase-4-review/audio-audit/*.wav' --invert-paths --refs ^9f2782a refs/heads/main refs/heads/claude/sleepy-hamilton-8kxdx4` |
| Commits rewritten | 73 (only `d2c7689` onwards: 10 on `main`, 73 on the default branch, shared ones counted once) |
| Earlier commits | 28 / 28 keep their SHAs and signatures |
| HEAD trees (default branch / `main`) | **identical** to before |
| Commit counts | 101 / 38 before and after |
| Files changed other than the 9 WAVs, any commit | **0** (validated: `d2c7689` vs its rewrite differs by exactly the 9 WAVs) |
| WAV objects reachable from all branches afterwards | **0** |
| `asset-vault` | unchanged (`ea60a17`) |
| New heads (dry run) | default `b2eba5c`, `main` `cb02a33` — final SHAs will differ if new commits land first |

Rewritten commits lose their SSH signatures (they cannot be re-signed); content is unchanged.

## 5. References to commit SHAs

| Reference | Action |
|---|---|
| Docs that name rewritten SHAs: `CLAUDE.md`, `docs/storage-and-security.md`, `docs/render-benchmarks.md`, `docs/deprecated/cloud-rendering-plan.md`, `docs/security/git-history-audio.md`, this plan | replace with new SHAs, keeping "(old `xxxxxxx`)" |
| Production manifests / REPORT artifacts / run pages (`source.commit`) — e.g. EP004 final run 47600788444 | immutable: published old → new map in `docs/security/history-rewrite-sha-map.md` |
| `src/cloud/vault-pin.json`, `asset-vault` | unchanged |
| PR #1 | head follows the branch automatically |
| Clones (Claude sessions; any local copy) | re-clone, or `git fetch && git reset --hard origin/<branch>` |
| Branch protection | applied **after** the rewrite (D3) |

## 6. Execution procedure (only after "confirm history rewrite")

1. **Freeze:** no other work pushes during the rewrite; record every ref SHA.
2. If a branch moved since this backup: new mirror, new bundle, encrypt, verify, deliver.
3. Rewrite the mirror (command above) and repeat every dry-run check.
4. **Controlled force-push**, both branches in one command, each guarded by its exact old SHA:
   `git push --force-with-lease=main:<old> --force-with-lease=claude/sleepy-hamilton-8kxdx4:<old> origin <new>:main <new>:claude/sleepy-hamilton-8kxdx4`
   (refuses if anything changed in between). `asset-vault` is not pushed.
5. **Verify on GitHub:** branch heads = new SHAs; the WAV paths 404 at the new commits; a fresh clone holds
   0 WAV objects; PR #1 head updated; trees identical.
6. **Workflows:** CI (typecheck + 284 tests), Vault check (vault + both approval gates), one draft render on
   the 4-machine default path, the workflow-security test.
7. Update the SHA references and write the SHA map; reset this session's clone.
8. **Branch protection (D3):** create the 3 rulesets from `branch-protection.md` via the API, read them
   back, then test: force-push to the default branch is refused, branch deletion refused, normal pushes and
   renders still work, `asset-vault` updates allowed for the owner account only.
9. Owner submits the GitHub Support request (`github-support-request.md`); residual exposure documented.
10. Dashboard + final report in Claude.

## 7. Rollback

Any failure in steps 4–8: force-push the old heads back from the encrypted bundle (section 2). The vault,
artifacts, secrets, environments and settings are not touched by the rewrite. If rulesets were already
created, they are deleted first (they block force-pushes) and recreated afterwards.

## 8. Residual exposure (after execution)

- Until GitHub Support purges them, old commits stay viewable by SHA, and PR #1's timeline keeps a
  "force-pushed" entry linking to the old commits. Owners cannot remove `refs/pull/*` or cached views.
- Workflow run pages keep old head SHAs (text only, no audio).
- Clones made by others before the rewrite cannot be recalled (0 forks; repository public since creation).
- WAV files are not indexed by GitHub code search; third-party archives are unknown.

## 9. Execution log (2026-12-08)

| Step | Result |
|---|---|
| Freeze / refs before | `main` `c103f96`, default `ae4647f` (moved since the 12-07 backup), `asset-vault` `a2f536d`, PR #1 head `ae4647f`; no runs in progress |
| Fresh backup | `billionslight-rewritten-branches-pre-rewrite-2026-12-08.bundle.blenc` (6.0 MB, both branches) delivered to the owner in Claude; full-refs bundle (250.9 MB, incl. `asset-vault` + PR refs) kept in the session scratchpad. Both: `git clone` from the bundle restores the refs and the 9 WAVs; BLENC2 round trip byte-identical; plaintext deleted |
| Rewrite | same `git filter-repo` command; 84 commits rewritten (more than the dry run's 73 because 11 commits landed since) |
| Checks | 28 earlier commits keep their SHAs; commit counts 112 / 38 unchanged; both head trees identical; old `d2c7689` vs new `f1867b7` differ by exactly the 9 WAVs; the other 83 rewritten commits have identical trees; 0 WAV objects reachable |
| Push | one `--force-with-lease` push guarded by both old SHAs: `main` → `cb02a33`, default → `a948e6b`; `asset-vault` not pushed |
| GitHub | heads + `refs/pull/1/head` = new SHAs; `refs/pull/1/merge` regenerated (`82448fd`); WAV paths 404 at the new `f1867b7`; a fresh mirror clone (all refs incl. PR refs) holds 0 WAV objects and not blob `67634a30` |
| Session clone | reset to the new head; stale scratch worktrees removed; reflog expired + gc → 0 WAV objects locally |
| SHA references | `history-rewrite-sha-map.md` (84 old → new); docs updated with "(old …)" |
| Residual | old commits may stay viewable by SHA and in PR #1's timeline until GitHub Support purges them → owner submits `github-support-request.md` (filled in) |
| Workflows on the new history | CI passed (typecheck + 300 tests); Vault check 47961901592 passed (v6, both gates pause); 4-machine EP001 draft 47961904936 passed (4 segments + audio leg + assemble, 4 min 44 s) |
| Branch protection (step 8) | **blocked:** the Claude session's GitHub proxy refuses ruleset writes (HTTP 403). The owner creates the 3 rulesets in Settings → Rules → Rulesets (`branch-protection.md`); Claude then reads them back and verifies |
