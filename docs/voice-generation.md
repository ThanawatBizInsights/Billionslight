# Paid voice generation (separate workflow) — Phase 6 Stage B, 2026-12-06

Paid ElevenLabs generation no longer lives in the render workflow. `render-episode.yml`,
`render-parallel.yml` and `render-benchmark.yml` never receive the ElevenLabs key and always reuse the
approved voices from the pinned asset vault. `tests/workflow-security.test.ts` enforces this.

Workflow: **Actions → Voice generation (paid, owner-approved)** (`.github/workflows/voice-generate.yml`).

| Step | What happens | Cost |
|---|---|---|
| 1. `mode=dry-run` | restores the pinned vault, counts billable characters for every uncached line (approved cast: `ELEVENLABS_VOICE_SUNNY / _HOMEOWNER / _NARRATOR`, model `eleven_v4`, language `th`) and writes them to the job summary | free (no key in this job) |
| 2. Owner approval in Claude | Claude reports the count and lines; the owner approves a number | — |
| 3. `mode=generate` | `expected_characters` must equal the fresh dry-run count, and `max_characters` is the hard budget. The job first checks that the **`voice-approval`** environment really pauses for the owner (refuses otherwise), then waits for the owner's click | paid, ≤ budget |
| 4. Generation | uncached lines only (or `regenerate=<lineIds>` when the owner asks); every take cached per line (`public/assets/audio/cache/<key>.wav`) | |
| 5. Checks | every line resolves from the cache (`--audio=cache`), timing vs the approved lock (`scripts/audio/timing-diff.mjs`) | |
| 6. Vault candidate | a NEW encrypted vault (BLENC2) + encrypted listening copies of the new takes, uploaded as a 3-day artifact | |
| 7. Owner listens in Claude | Claude decrypts the takes in the session and attaches them (private audio is never put on an artifact page) | |
| 8. Publish | after approval Claude verifies the candidate (decrypt + checksums), pushes it as a new `asset-vault` commit, runs **Vault check** on that commit, then updates `src/cloud/vault-pin.json` and the timing lock | |

**Voice samples (input `only`, 2026-12-07):** a comma-separated list of line IDs limits the dry-run count and
the paid generation to those lines (e.g. one line per voice before the full narration). Same gate, same exact-count
budget; the samples are cached and packed into the vault candidate, so the full run later bills only the rest.

The workflow has read-only repository permissions, so it can never change the vault or the code.

**One-time setup by the owner:** Settings → Environments → **New environment** `voice-approval` →
Required reviewers → add yourself → leave "Prevent self-review" **off** → Save. Until then step 3 refuses
to run (fail closed).

**One-time setup — ElevenLabs secrets (found missing 2026-12-08, run 47954475554 refused before any call; nothing billed):**
Settings → Environments → `voice-approval` → **Environment secrets** → add `ELEVENLABS_API_KEY`,
`ELEVENLABS_VOICE_SUNNY`, `ELEVENLABS_VOICE_HOMEOWNER`, `ELEVENLABS_VOICE_NARRATOR` (the approved cast in CLAUDE.md;
the narrator ID is the owner's re-cloned voice). As environment secrets they reach only the paid job, and only after
the owner approves it. The dry run needs none of them. Never paste them into chat, code or logs.
