# GitHub Support request — remove cached sensitive data (ready to submit after the rewrite)

Submit from the repository owner's account at **https://support.github.com/contact** → "Remove sensitive
data / cached views". Values filled in after the rewrite of 2026-12-08. Send it **only after** the
force-push has been verified (GitHub needs the rewritten history to be in place).

---

**Subject:** Request to remove cached views and unreachable objects containing a private voice recording — ThanawatBizInsights/Billionslight

Hello GitHub Support,

I am the owner of the public repository **ThanawatBizInsights/Billionslight**. A private audio recording of
my cloned voice was accidentally committed. I have rewritten the history of every affected branch to
remove it and force-pushed the result. I ask you to remove the remaining cached views and unreachable
objects, including those referenced by pull request #1.

- **Repository:** https://github.com/ThanawatBizInsights/Billionslight
- **Affected branches (rewritten and force-pushed on 2026-12-08):** `claude/sleepy-hamilton-8kxdx4` (default branch,
  new head `a948e6bd9c36121b9fecb618a84ca3bd96b3f173`) and `main` (new head `cb02a3332a26b7cb0b4e179d57bfe21c9f38ab6e`). No tags or releases. No forks.
- **Pull request:** #1 (open, `claude/sleepy-hamilton-8kxdx4` → `main`). Its timeline and `refs/pull/1/head` /
  `refs/pull/1/merge` still reference the old commits.
- **Commit that added the files:** `d2c7689` (full SHA `d2c76899a012baee66950f7383270ef17cb9b503`); removed from the tree in `26bc3cc`.
  In total 84 old commits from `d2c7689` onwards were replaced (old → new list: docs/security/history-rewrite-sha-map.md in the repository).
- **Files removed (path `renders/phase-4-review/audio-audit/`):**
  - `B-dialogue-only-full.wav` — blob `67634a30…` — **contains the private voice recording (highest priority)**
  - `sunny-01-A-raw-elevenlabs.wav` (`bf3b8323…`), `sunny-01-A2-raw-eleven_v3-th.wav` (`6975ef42…`),
    `sunny-01-B-dialogue-only-render.wav` (`c7d66b11…`), `sunny-01-C-full-mix.wav` (`cead5299…`),
    `ton-01-A-raw-elevenlabs.wav` (`2e558297…`), `ton-01-A2-raw-eleven_v3-th.wav` (`34554cb2…`),
    `ton-01-B-dialogue-only-render.wav` (`3bb05cf6…`), `ton-01-C-full-mix.wav` (`9e6f1b9c…`)

**Please:**
1. Run garbage collection so the old commits and the 9 blobs above are no longer reachable by SHA or raw URL.
2. Remove cached views of the old commits, including those shown in the timeline of pull request #1
   (or let me know if the pull request must be closed and recreated first).
3. Confirm when this is complete.

I confirm that no forks exist and that the current branches no longer contain the files. The recording is
of my own voice, and I am the account owner.

Thank you.
