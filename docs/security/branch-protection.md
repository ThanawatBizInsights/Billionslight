# Branch protection (owner D3, approved 2026-12-07 — applied AFTER the history remediation)

Built for a **solo owner + Claude** workflow: no ruleset needs a second reviewer, so the owner can always
approve and merge his own pull requests, and Claude keeps committing to its working branch and opening
pull requests. Claude pushes with the owner's GitHub account (repository admin) through the GitHub
integration, so "Claude" and "owner" are the same identity for GitHub.

**Timing:** rulesets 1 and 2 block force-pushes. They are applied only after the approved history rewrite
(`history-remediation-plan.md`) has been force-pushed and verified, so they do not block the cleanup.
Claude applies them through the REST API (`POST /repos/{owner}/{repo}/rulesets`, admin token) and reads
them back; the owner can see and edit them under **Settings → Rules → Rulesets**
(`https://github.com/ThanawatBizInsights/Billionslight/settings/rules`).

## Ruleset 1 — "Protect default branch" (`claude/sleepy-hamilton-8kxdx4`)

| Setting | Value | Why |
|---|---|---|
| Enforcement | Active | |
| Target | the default branch (`~DEFAULT_BRANCH`) | production renders run from it |
| Restrict deletions | on | accidental deletion |
| Block force pushes | on | unauthorised history rewriting |
| Require pull request / status checks | off | either would block Claude's direct commits on its working branch; CI still runs on every push (`ci.yml`) |
| Bypass list | empty | |

## Ruleset 2 — "Protect main (merges)"

| Setting | Value | Why |
|---|---|---|
| Target | `main` | release branch for merged work |
| Restrict deletions, block force pushes | on | |
| Require a pull request | on, **required approvals 0** | the owner merges his own PRs; no second reviewer needed |
| Require status checks | **`test`** (workflow `CI`, `ci.yml`), branch up to date: off | automated checks enforced before every merge |
| Bypass list | empty | |

## Ruleset 3 — "Protect asset-vault"

| Setting | Value | Why |
|---|---|---|
| Target | `asset-vault` | encrypted production assets |
| Restrict deletions, block force pushes | on | vault history (v1–v5) is never rewritten |
| Restrict updates | on | only the bypass list may add a vault commit |
| Bypass list | **Repository admin** role, mode *Always* | the owner's account (which Claude uses) publishes a new vault commit after the owner approves it; nobody else can |

New vault commits still reach production only when `src/cloud/vault-pin.json` changes after **Vault
check** passed for that commit; renders restore only the pinned commit and verify its SHA-256.

## Compatibility check (2026-12-07)

| Requirement | Result |
|---|---|
| Owner can approve and merge his own changes | ✅ 0 required approvals; owner is admin |
| Claude can create branches and pull requests | ✅ no ruleset targets other branches; PRs into main allowed |
| Required automated checks enforced | ✅ `test` required on main; runs on every push and PR (`ci.yml`) |
| Accidental deletion / force-push prevented | ✅ all three rulesets |
| Production workflows protected | ✅ workflows change only by normal commits (no force-push), CI + security tests on every push; finals behind `final-approval`, paid voices behind `voice-approval` |
| Encrypted assets protected | ✅ ruleset 3 + pinned vault + checksum |
| Render and vault workflows keep working | ✅ they only read branches (contents: read); rulesets restrict pushes, not reads |
| History remediation not blocked | ✅ applied after the force-push |
| Token can apply rulesets | ✅ the integration token has admin permission (checked read-only) |

## Verify after enabling

Claude reads back `GET /repos/…/rulesets` and `GET /repos/…/rules/branches/<branch>` for each branch and
runs CI + Vault check + one draft render. A force-push test is not needed (it would be refused).

## Applied and verified (2026-12-08)

Saved by the owner in Settings (the session proxy refuses ruleset writes). Read back via `GET /rulesets/{id}`:

| Ruleset (id) | Enforcement | Rules read back | Bypass |
|---|---|---|---|
| Protect default branch (28987470) | active | `~DEFAULT_BRANCH` (= `claude/sleepy-hamilton-8kxdx4`): deletion, non_fast_forward | none |
| Protect main (merges) (28987935) | active | `refs/heads/main`: deletion, non_fast_forward, pull_request (0 approvals), required_status_checks `test` (GitHub Actions app 15368, not strict) | none |
| Protect asset-vault (28987968) | active | `refs/heads/asset-vault`: deletion, non_fast_forward, update | Repository admin (role 5), always |

- `test` reports on PR #1 (→ `main`): check-runs on head `4055db6` are `test` / success / app 15368 (CI runs 47962656704,
  47962648345); PR mergeable_state `clean`.
- `asset-vault` updates: the account Claude uses to push vault commits is repository admin
  (`permissions.admin: true`) and the ruleset reports `current_user_can_bypass: always` for it; the last vault
  commit (v6 `a2f536d`) was pushed by that account. Not live-tested by a push (read-only check); the next vault
  publish (v7) is the live test.
