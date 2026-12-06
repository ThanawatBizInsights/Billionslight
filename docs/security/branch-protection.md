# Recommended branch protection (D6 — prepared 2026-12-06, NOT applied)

Approved in principle by the owner; these settings are applied only after the owner's go-ahead. They are
built for a **solo owner + Claude** workflow: nothing here requires a second reviewer, so the owner can
always merge his own changes, and Claude can keep pushing ordinary commits to its working branch.

Where: GitHub → the repository → **Settings → Rules → Rulesets → New ruleset → New branch ruleset**
(direct link: `https://github.com/ThanawatBizInsights/Billionslight/settings/rules`).

## Ruleset 1 — "Protect default + main"

| Setting | Value | Why |
|---|---|---|
| Enforcement status | **Active** | |
| Bypass list | *(empty)* | nobody needs to delete or force-push these branches |
| Target branches | **Include default branch** + **Include by pattern** `main` | the default branch is currently `claude/sleepy-hamilton-8kxdx4` |
| Restrict deletions | ✅ on | accidental deletion |
| Block force pushes | ✅ on | history rewriting / unauthorised force-push |
| Require a pull request before merging | ⬜ off *(for now)* | would block Claude's direct commits; see "Later" |
| Require status checks to pass | ⬜ off | on rulesets this also blocks direct pushes; tests already run before every render (see below) |

## Ruleset 2 — "Protect asset-vault"

| Setting | Value | Why |
|---|---|---|
| Enforcement status | **Active** | |
| Target branches | **Include by pattern** `asset-vault` | |
| Restrict deletions | ✅ on | |
| Block force pushes | ✅ on | the vault history (v1–v5) is never rewritten |
| Restrict updates | ✅ on | only actors on the bypass list may push a new vault |
| Bypass list | **Repository admin** role (the owner) **+ the identity Claude pushes with** (Claude confirms which app or account that is before you save), mode *Always* | Claude publishes new vault commits after owner approval; everyone else is refused |

"Unverified encrypted asset changes" are blocked by design even without this ruleset: renders restore
only the commit pinned in `src/cloud/vault-pin.json` and check its SHA-256; a new vault reaches
production only when the pin changes (a reviewed commit) after **Vault check** passed for that commit.

## How the other D6 goals are covered

| Goal | Control |
|---|---|
| Untested production changes | every render job (and the parallel prototype's prepare job) runs `npm run typecheck && npm test` before rendering; `tests/workflow-security.test.ts` fails on unpinned actions, write permissions, paid-voice secrets in render workflows, an unpinned vault, or tracked media |
| Unreviewed changes to sensitive workflows | finals verify the `final-approval` gate before starting and wait for the owner; paid voices wait in `voice-approval`; workflows have read-only permissions |
| Owner can always merge | no required reviewers in any ruleset |

## Later (optional, when the owner wants PR-based releases)

Add to Ruleset 1: *Require a pull request before merging* with **Required approvals = 0**, and add the
Claude GitHub App to the bypass list only if direct commits should continue. Pair it with a `CODEOWNERS`
file listing `.github/workflows/` and `scripts/cloud/` so changes there are highlighted in every PR.

## Verify after enabling

```bash
git push --force origin HEAD:asset-vault   # must be refused
```

Claude will verify with a read-only API call (`GET /repos/…/rules/branches/<branch>`) and report.
