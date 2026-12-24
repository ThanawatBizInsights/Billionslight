# Paid voice generation — in-session workflow (owner decision, 2026-12-08)

Paid ElevenLabs voices are generated **in the Claude session**, through the session's ElevenLabs connection,
and reach GitHub only inside the encrypted asset vault. GitHub never calls ElevenLabs.

- The four GitHub secrets `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_SUNNY`, `ELEVENLABS_VOICE_HOMEOWNER` and
  `ELEVENLABS_VOICE_NARRATOR` are **intentionally left unset** (owner, 2026-12-08). Do not add them.
- `render-episode.yml`, `render-parallel.yml` and `render-benchmark.yml` never receive an ElevenLabs key, have no
  generation job and no `voice-approval` gate. They restore only the pinned vault (`src/cloud/vault-pin.json`)
  and render with the cached approved voices. `tests/workflow-security.test.ts` enforces this.
- The `final-approval` gate for finals is unchanged.

## Steps

| Step | What happens | Cost |
|---|---|---|
| 1. Verify the connection | ElevenLabs connector lists the approved voices (Sunny = Pat `6x3qYeG3xkaxgXoc66dE`, Ton = Suwapoj `vSL3G4iIBh54RFkRCXHj`, narrator = the owner's re-cloned "Thanawat"); the private `.env` IDs match (compared, never printed); model `eleven_v4`, language `th`; account usage checked. Any missing voice / model / export → **stop and report, generate nothing** | free |
| 2. Dry run | `npx tsx scripts/audio/prepare-episode-audio.ts <episode> --audio=elevenlabs --dry-run [--only=<lineIds>]` prints the billable characters for uncached lines. Claude reports the count and the lines | free |
| 3. Owner approval in Claude | the owner approves the exact count (samples first, then the full narration) | — |
| 4. Generation (in session) | `ELEVENLABS_API_KEY=proxy-injected ELEVENLABS_ALLOW_PAID_CALLS=true npx tsx scripts/audio/prepare-episode-audio.ts <episode> --audio=elevenlabs --confirm-paid --max-characters=<approved> [--only=<lineIds>]` — one take per line, cached as `public/assets/audio/cache/<key>.wav` (git-ignored), billing logged in `ledger.jsonl`. The session proxy injects the real key; it is never in a file Claude writes, a log or chat | paid, ≤ budget |
| 5. Owner listens | Claude sends the takes via SendUserFile (never on an artifact page). Retakes, substitutions or extra audio tags change the bill → ask first | — |
| 6. Vault update | after approval: restore the pinned vault, add ONLY the approved takes (+ their `.json` meta), pack a new BLENC2 vault (`scripts/cloud/vault.mjs pack`, passphrase from `.secrets/ARTIFACT_PASSPHRASE.txt`, never printed), push it as a **new** `asset-vault` commit (never rewrite the branch) | free |
| 7. Verify on GitHub | **Vault check** (`vault-check.yml`, input `commit`) decrypts + checksums the new commit; then `src/cloud/vault-pin.json` is updated (new version + history entry); a draft scene test confirms the render reads the takes from the vault with no ElevenLabs call | free (Actions minutes) |
| 8. Clean up | decrypted listening copies in the scratchpad are deleted | — |

Rules: never regenerate a cached line unless the owner asks (`--regenerate=<lineId>`); write `speak` with v4 audio
tags for delivery (Sunny cheerful/expressive, Ton grounded/conversational) — tags count as billable characters, so
changing them after a dry run needs a new count and approval.

## `voice-generate.yml` (retired for paid generation)

The workflow stays for **free** checks only: `mode=dry-run` (character count from the pinned vault, no key) and
`mode=gate-test` (proves `voice-approval` pauses). `mode=generate` cannot run because the secrets are unset — run
47954475554 (2026-12-08) stopped at the generate step with an empty key, nothing billed. Do not "fix" that by adding
secrets; generate in the session instead.

## Log

- 2026-12-08 — EP005 voice samples generated in session: `ton-01` (Ton), `narr-02` (narrator), `sunny-03` (Sunny),
  326 characters (equals dry-run runs 47821644061 and the in-session dry run), `eleven_v4`, 24 kHz mono WAV.
  Awaiting the owner's listening approval before the vault update.
- 2026-12-08 — owner approved the three samples. Vault **v6** `a2f536d` = v5 + those 3 takes (+meta, ledger lines);
  all 328 v5 files byte-identical; 334 files. Vault check run 47958289247 passed (decrypt + checksums; both approval
  gates still pause for the owner). Pin updated to v6.
- 2026-12-08 — EP005 full narration: 13 more lines generated in session (1,209 characters, equal to the dry run),
  owner approved all 16 lines ("approve narration"). Vault **v7** `365660b` = v6 + 13 takes; all v6 files
  byte-identical; 360 files. Vault check run 47976029723 passed. Pushing v7 also confirmed the asset-vault ruleset
  bypass for the repository-admin account. Timing lock `src/episodes/timing/ep005-battery-sizing.timing.json`
  (16 lines, 140.5 s).
- 2026-12-08 — EP006 voice samples generated in session: `sunny-02`, `sunny-03` (Sunny), `narr-04` (narrator),
  293 characters (equals the approved dry run), `eleven_v4`. A first attempt without `--audio=elevenlabs` fell back
  to free mock voices and billed nothing; the commands above now include the flag.
- 2026-12-08 — EP006 full narration: remaining 14 lines, 1,294 characters (= dry run), total 1,587 / 17 lines,
  137.8 s. Packed into vault v9 `b42b19e` (v8 + 34 files), vault-check run 48008277185, pinned.
- 2026-12-08 — EP006 house-first re-cut: 4 opening lines (`narr-o1`–`narr-o3` narrator, `sunny-o1` Sunny) generated
  in session after the owner approved the narrative (233 characters, equal to the dry run). Timing lock now 19 lines,
  141.7 s. Vault **v10** `07c046c` = v9 + 4 takes + EP006 owner thumbnails (cover 2); 406 files; Vault check run
  48047902394 passed (both approval gates active); pinned. Note: the first v10 push (`b0f2381`) put the blob at the
  branch root by mistake; `07c046c` moved it under `vault/` (fast-forward, no rewrite). `b0f2381` was never pinned.
- 2026-12-15 — EP007: samples ton-o1, sunny-o1, narr-03, sunny-06 (361 characters incl. audio tags, owner-approved); then
  17 more lines (1,354 = dry run, owner-approved). 21 lines, 143.2 s; owner approved all 21 after listening. Vault **v11**
  `b882dca` = v10 + 21 takes (+meta) + EP007 thumbnails; all 405 other v10 files byte-identical, ledger append-only; 450
  files. Vault check run 49459792834 passed; pinned.
- 2026-12-16 — EP008: samples ton-o1, sunny-03, narr-05, sunny-04 (344 characters = dry run, D9); owner approved all 20
  remaining lines ("approve all 20 narration lines"): 1,152 characters billed (= dry run). 24 lines, 1,496 characters,
  131.8 s; timing lock `src/episodes/timing/ep008-inverter-comparison.timing.json`. Vault **v12** `6585d57` = v11 + 24 takes
  (+meta); all 450 v11 files byte-identical (ledger append-only); 498 files. Vault check run 49727865585 passed (both
  approval gates pause for the owner); pinned.
- 2026-12-17 — EP009: samples narr-o1, sunny-03, sunny-04, sunny-05 (323 characters = dry run, D11); owner approved the
  remaining 19 lines ("Approve 19 lines"): 1,250 characters billed (= dry run). 23 lines, 1,573 characters, 143.2 s;
  owner approved the narration after listening. Timing lock `src/episodes/timing/ep009-solar-sizing.timing.json`. Vault
  **v13** `841f261` = v12 + 23 takes (+meta); all 497 other v12 files byte-identical (ledger append-only); 544 files. Vault
  check run 49978010366 passed (both approval gates pause for the owner); pinned.
- 2026-12-23 — EP010: samples narr-o1, narr-01, narr-02, sunny-04, narr-08, sunny-07 (523 characters = dry run); owner
  approved the remaining 15 lines ("Approve 986 lines"): 986 characters billed (= dry run). 21 lines, 1,509 characters, 136.7 s;
  owner approved the narration after listening. Timing lock `src/episodes/timing/ep010-solar-savings-payback.timing.json`.
  Vault **v15** `a796b67` = v14 + 21 takes (+meta); all other v14 files byte-identical (ledger append-only); 588 files. Vault
  check run 51225180686 passed (both approval gates pause for the owner); pinned.
