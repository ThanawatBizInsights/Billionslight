# CLAUDE.md — Billionslight Animation Studio project rules

These rules are persistent. Follow them in every session. Update this file
whenever a new reusable asset or capability is approved.

## Current phase

**Phase 1 — provisionally approved (2026-11-27).**
**Sunny's face: variant B ("Cinematic low-poly") APPROVED** (owner,
2026-11-27) and set as `SUNNY.defaultVariant`. Variants v1/A/C are kept for
comparison only; do not use them in episodes. Do not change the approved
face without permission (see `docs/sunny-eye-review.md`).
**Phase 2 — APPROVED by the owner (2026-11-27).** Approved assets are locked:
do not modify them without permission — add variants instead.
**Phase 3 — animation engine: APPROVED by the owner (2026-11-28).**
**Phase 4 — audio, dialogue sync, Thai subtitles, music, SFX: APPROVED by the
owner (2026-11-28)** (voices, pacing and subtitles). Any paid ElevenLabs
generation still needs the owner's explicit approval per run.
**Phase 5 — demo episode: APPROVED by the owner (2026-11-28)** — visual,
audio and technical review passed; the owner approved ALL episodes and verified
their claims (references kept general by the owner's decision). The schema now
refuses `approved`/`published` episodes with unverified claims, claims without a
named reviewer, or no approval history entry.
**Format priority (owner, 2026-11-28):** 9:16 vertical for Reels and YouTube
Shorts first; 16:9 comes later as separate work. **Deliverables (owner, 2026-12-01):** ONE
full-resolution final MP4 per approved aspect ratio (standard mix — no −14 LUFS copy), plus the
Thai `.srt` and the thumbnail as separate files. Owner thumbnails:
`public/assets/thumbnails/<episodeId>_<9x16|16x9>.jpg` (private, in the asset vault).
**Cloud rendering: APPROVED (2026-11-29); simplified 2026-11-30 — NO Google Drive / external
storage; delivery = GitHub Actions artifacts** — see "Cloud production" below.
**Phase 6 (renumbered by the owner 2026-12-06): rendering workflow audit + optimisation.** Stage A audit
done; Stage B (security + reproducibility) and Stage C (benchmarks) approved 2026-12-06 with decisions D1–D6
(see "Phase 6 hardening" below). **Owner approvals 2026-12-07:** 4-machine parallel rendering + parallel audio are the production default for
drafts/previews (finals stay single-machine). Git history REWRITTEN 2026-12-08 after the owner's "confirm history rewrite";
branch protection follows (D3).
The Studio UI comes later.
**Energy-flow style V3 (travelling pulse, Variant B): APPROVED** by the owner
(2026-11-27) as the permanent style, and its implementation previews
(`renders/energy-flow-review/v3/`) are APPROVED. Equipment indicator LEDs were
migrated to the shared tokens (owner-approved, 2026-11-27); the old energy
palette is retired. Existing videos with energy flows were regenerated.

| Phase | Scope | Gate |
|---|---|---|
| 1 | Foundation, schema, 3D test render | ⏸ owner approval |
| 2 | Sunny + Homeowner prototypes, house + living room, solar equipment, lighting, identity sheets | ⏸ **visual approval** |
| 3 | Animation engine, expressions, cameras, transitions, equipment states, energy visualisation | |
| 4 | ElevenLabs, audio cache, dialogue sync, Thai subtitles, music, SFX | |
| 5 | Demo episode "ไฟดับตอนแดดแรง โซลาร์ยังจ่ายไฟให้บ้านไหม?" | ⏸ technical + visual review |
| 6 | Studio UI | |
| 7 | Script→storyboard, templates, batch rendering | |

## House-first visual storytelling (owner, 2026-12-08 — permanent, EP006 onward)

- Spec: `docs/house-first-storytelling.md`. The house + rooftop solar are the primary subject; Sunny and Ton support.
- **Mandatory opening:** 0–3 s whole house + panels (`house-aerial`, no logo intro, narration at once) · 3–6 s move to
  the relevant part + Thai hook (`aerial-to-roof` / `roof-orbit`) · 6–10 s system reveal (`cutaway-reveal`, live V3
  flows) · 10–15 s `house-to-characters`, then straight into the explanation. Narration/camera/lighting/states are data.
- **Camera moves** (`moveShot` in `shots.ts`): `house-aerial`, `aerial-to-roof`, `roof-orbit`, `front-exterior`,
  `cutaway-reveal`, `house-zoom-out`, `house-to-characters`; `params.start` / `end` / `lookLift`; chain shots by
  starting each with the previous end framing.
- **Information in the scene:** `world-tag` overlays pin Thai labels to anchors / points; `value` reads the simulation
  (`pvKw`, `pvRatedKw`, `houseKw`, `inverterKw`, `gridKw`, `batteryKw`, `batterySoc`) — never typed numbers.
- **Targets (flexible):** house exterior + cutaways ≈ 40 %, equipment + flows ≈ 25 %, characters ≈ 20 %, graphics ≈ 15 %;
  return to the full house regularly; one visual change per concept; never lengthen the episode.
- **Covers:** full house or cutaway, panels prominent, short Thai headline, official logo, characters never cover the
  house; 9:16 / 4:5 / 16:9 composed separately inside safe areas (`SceneCover`).
- **Performance tracking** (dashboard): only real YouTube Studio data from the owner; compare house-first vs
  character-first; never invent metrics. EP001–EP005 are not re-rendered unless the owner asks.

## Claude-first production workflow (owner, 2026-12-01 — permanent)

- **Claude is the owner's production workspace; GitHub is the backend** (source, version control,
  tests, cloud rendering, temporary artifacts). The owner works from MacBook or iPad and must never
  have to search GitHub branches, commits, folders or workflow runs for plans or deliverables.
- **Present everything in Claude:** plans, storyboards (real rendered frames), voice dry runs, audio
  samples, draft/preview/final videos — as playable previews or file attachments (SendUserFile), plus
  the private **Episode Production Dashboard** artifact (navy / yellow / white). A repo path or branch
  name alone is never enough.
- **Verified links only:** never claim a file is available unless it exists and was checked. Artifact
  links must be real (GitHub artifact URL), or the exact run URL as a labelled fallback.
- **Dashboard:** "BILLIONSLIGHT Animation Studio — Episode Production Dashboard". Shows status
  (completed / in progress / awaiting approval / failed) from verified results only. No fake progress,
  no fake download links, no approval buttons that cannot reach the workflow — approvals happen in
  the Claude conversation. Private cloned-narrator audio is never put on an artifact page; it is
  delivered as a session attachment.
- **Manual approval gates stay:** plan → (Stage 2: engine, data, voice dry run) → paid narration →
  full draft 480p → owner approves the draft → full final 1080p (`final-approval` environment). **Default sequence
  (owner, 2026-12-08): 480p draft → 1080p final; the 720p full preview is OPTIONAL** (only on explicit request, for
  visual changes across several scenes). One- or two-scene questions use a short 1080p scene check
  (`quality=preview scope=<scene>|<first>+<last> resolution=1080x1920`). A final never needs a preview job or artifact.
- **Cloud-only rendering** (GitHub Actions). No Google Drive or other external storage; the owner's
  MacBook never renders. Approved visual, audio and electrical standards always apply.
- **Delivery rule (owner, 2026-12-07 — all episodes):** an episode is "delivered" ONLY when the owner has
  usable decrypted files in Claude. Artifacts stay BLENC-encrypted on GitHub; Claude downloads them, decrypts in
  this session with `.secrets/ARTIFACT_PASSPHRASE.txt` (never printed/logged/committed), validates (GCM auth,
  ffprobe, full decode, REPORT QC + SHA-256), sends normal MP4/JPG/SRT/MD via SendUserFile, then deletes the
  decrypted temp copies. Never disable encryption. Fallback: offline `tools/decrypt/Billionslight-Decrypt.html`
  (Mac/iPad Safari: choose ZIP, enter passphrase). See `docs/production-workflow.md` "Delivery rule".
- **Final delivery = one consolidated message:** final MP4(s) per aspect, covers (4:5 1080×1350,
  9:16 1080×1920, 16:9 1920×1080), Thai `.srt`, Thai captions, render quality summary, artifact
  expiry date, direct links.

## Identity & branding

- **Preserve approved character identities.** Sunny's official character sheet
  (`public/assets/characters/sunny/`) is authoritative. Do not redesign Sunny,
  or change any approved character, without explicit approval.
- **Sunny** (`sunny`, face variant B approved): golden-orange squirrel mascot, 1.35 m incl. hard hat
  (≈79% of Ton). Large head, compact body, short limbs, large purple eyes,
  cream cheeks/muzzle, pink inner ears, small brown nose, soft faceted bushy
  tail, PURE WHITE ridged hard hat between the ears, navy + bright-blue
  uniform with yellow details and a sun emblem, navy safety boots. Never a
  child in a costume. Tablet / solar panel are removable props.
- **Ton (ต้น)** (`homeowner_male_01`): board 01 is authoritative. 1.70 m,
  stylized adult proportions, cream short-sleeved shirt, navy trousers, white
  casual shoes, dark-brown geometric hair, warm skin tone. Curious, friendly,
  occasionally humorous; represents the audience.
- **May (เมย์)** `homeowner_female_01` is RESERVED (not built).
- **Planned characters (owner, 2026-11-29) — NOT production-ready, no approved
  models:** **Lumi** (Lighting Guide) and **Nutty** (Tools, Electrical Equipment
  and Energy Storage Guide). No assets or models exist yet; they will be
  introduced after separate character development and visual approval. Do not
  build, render or introduce them in episodes before that. Sunny (Solar Energy
  Guide) remains the primary approved mascot. No other squirrel teammates.
  **Exception (owner, 2026-11-30): Lumi and Nutty are approved in the owner's branded
  outro / end card only** (9:16 original + the 16:9 recomposition). Sunny and Ton carry
  the episode stories.
- Art direction: board 01 — deep navy `#0F2747`, solar yellow `#FBBF24`, warm
  amber light, muted blue shadows, wood, cream interiors, subtle greenery;
  natural architectural colours in daytime (not everything navy).
- Style: one cinematic low-poly world — soft facets, matte materials, warm
  practical light. Avoid photoreal fur, voxel-blocky characters, glossy
  plastic, high-poly geometry, inconsistent proportions.
- `temp-engineer` is a TEMPORARY placeholder. Never present it as Sunny.
- Reference images are design guides; final assets must be genuine,
  reusable, programmable 3D assets (procedural rigs/meshes, or GLB later).
- **Preserve official Billionslight branding.** Use the supplied logo files
  only; never redraw, recolour, re-typeset or change proportions. Do not invent
  brand colours — take them from official files.
- Official logo colours (designer brand sheet / final.pdf): orange `#FF5E1F`,
  blue `#1B28CE`; wordmark navy `#21409A` (measured from the PNG). No approved
  tagline-free lock-up exists yet. The boards' sun/arc
  header mark is NOT the official logo.
- Original visual style only: do not reproduce the reference creator's
  characters, branding or environments.
- Third-party brand logos and vendor product branding must not appear in
  animations without the owner's explicit permission.
- Logo placement: full official logo for openings/closings/large placements;
  a tagline-free version only if an approved one exists, otherwise use the
  full logo at a suitable size or omit. Never remove the tagline or redraw.
- Equipment: the garage/service area is the default STORYTELLING location,
  not an installation recommendation. Batteries are optional, never default;
  on-grid and hybrid are separate configurations.

## Asset manifest & references

- Every reusable asset is registered in `src/assets/asset-manifest.json`
  (validated by `src/schemas/asset-manifest.ts`; `npm run manifest` writes
  `docs/asset-manifest.md`). Add/update an entry whenever an asset or
  capability is introduced. Status `approved` is set only on the owner's word.
- **The GitHub repo is PUBLIC.** Reference copies live in
  `public/assets/references/drive/` (git-ignored). Never commit reference
  images, logo files, vendor material, quotations or Google Drive IDs/links.
- The owner's reference Drive folder is the source of truth for REFERENCE images (read-only, via
  the Google Drive connector). It is not production storage.

## Engineering rules

- **Deterministic, frame-based animation only.** Everything is a pure function
  of `useCurrentFrame()` + data. No `useFrame()`, no `Math.random()`, no
  `Date.now()`, no self-running shaders. Use `rand()/noise1()` from
  `src/engine/animation/core.ts` with explicit seeds.
- **No episode-specific logic in the engine.** Episodes are JSON validated by
  `src/schemas/episode.ts`. New episodes = new data + existing asset IDs.
  If an episode needs a new capability, add it to the engine generically.
- **Reuse assets** via the registries (characters, clips, environments,
  lighting, camera presets). Asset IDs are kebab-case.
- **Do not modify approved assets without permission.** Add variants instead.
- Inside `<ThreeCanvas>`, any `<Sequence>` needs `layout="none"`.
- **Keep rendering practical for an Intel MacBook:** low-poly geometry, flat
  shading, small instance counts, configurable shadow map size, no heavy
  post-processing by default. Use quality presets (draft/preview/final).
- Run `npm run typecheck && npm test` before committing.
- Never claim a render succeeded unless `scripts/render.mjs` verification
  (ffprobe) passed and the file exists.

## Electrical accuracy (see docs/electrical-accuracy.md)

- Energy flows are **derived** from the electrical scenario
  (`src/engine/energy-flow/scenario.ts`), never hand-animated decoration.
- Grid-tied inverters stop supplying during a grid outage (anti-islanding).
- A hybrid inverter does not automatically mean whole-house backup: backup
  needs a configured backup output, grid isolation and loads on the backup
  circuit, within inverter/battery power limits.
- Distinguish kW (power) from kWh (energy). Export is never assumed.
- Never present electrical work as DIY. Models are simplified and are not
  installation or wiring instructions.
- **Energy-flow standard (permanent):** colours come ONLY from
  `ENERGY_FLOW_COLORS` in `src/config/energy-flow.ts` — never hard-code them.
  Educational visualisation colours, NOT conductor identification colours:
  yellow `#FBBF24` solar DC · blue `#3B82F6` utility grid AC (import or export)
  · green `#22C55E` battery DC (charge or discharge) · cyan `#22D3EE` inverter
  AC output · white `#F8FAFC` household loads after distribution (dark
  outline) · grey `#64748B` inactive/isolated · red `#EF4444` faults/warnings
  only. On-grid and hybrid are configurations, never a colour.
- **Approved animation (V3):** one thin coloured line + ONE travelling pulse
  per connection — bright leading edge (always facing the destination), long
  fading tail. No arrowheads, particles, density, multiple pulses, lightning
  or bloom. Pulse 35 % of the cable, 1.2 s source→destination (0.8–1.5 s),
  linear seamless loop, base line 30 %, constant thickness. Speed, length,
  brightness and thickness NEVER depend on kW — show kW in labels instead.
- Import/export share the blue grid path and charge/discharge share the green
  battery path — the pulse DIRECTION distinguishes them. Inactive = static
  grey; warning = stopped line + red indicator on the affected connection only.
  Pair colour with Thai labels (with kW), icons and equipment indicators.
- Flows come from `deriveFlowLinks` (rules engine) only. On-grid blackout:
  sunlight may show, but no usable power flows. Hybrid backup: grid isolated
  (red warning), only backup circuits supplied. Never a decorative flow.
- Do not invent Thai utility regulations, installation requirements, savings
  figures or product specs. Every technical claim needs a `referenceIds` entry;
  uncertain claims stay `needs-human-review`. Episodes cannot be `approved`
  until claims are verified by a human.

## Paid services

- **No ElevenLabs credits during Phase 2** (owner instruction, 2026-11-27).
  Phase 2 tests are silent (or temporary audio).
- **Avoid unnecessary paid API calls.** ElevenLabs is only called when
  `ELEVENLABS_API_KEY` is set AND `ELEVENLABS_ALLOW_PAID_CALLS=true`, and only
  with the owner's approval. Development/testing uses mock or imported audio.
  Cache every generated line; regenerate single lines only on request.
- Secrets live in `.env` (git-ignored). Never commit keys or print them.

## Content

- Audience-facing text is natural Thai unless configured otherwise. Use the
  bundled Noto Sans Thai (or an approved brand font). Keep text inside the
  9:16 safe area (`SAFE_AREA_9_16`) and do not overcrowd the frame.
- Background music stays below dialogue (ducking). Only original or properly
  licensed audio.

## Cloud production (approved 2026-11-29, simplified 2026-11-30)

Docs: `docs/cloud-rendering.md`, `docs/storage-and-security.md`, `docs/production-workflow.md`,
`docs/render-benchmarks.md`. (`docs/deprecated/google-drive-integration.md` is history only.)

- **No Google Drive and no other external storage** (owner, 2026-11-30). Do not add a storage
  service without the owner's decision. Never delete the owner's Drive files or change their sharing.
- Renders run in **GitHub Actions** (`.github/workflows/render-episode.yml`), **manual trigger only**.
  The Intel MacBook is not needed. Finals wait for the owner in the `final-approval` environment.
- **Delivery = GitHub Actions artifacts** (`actions/upload-artifact@v6`), named
  `BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01` (versions never reused), plus a `…_REPORT` artifact.
  Retention (owner D4, 2026-12-06): test 3 · draft 7 · preview 14 · final 90 · reports 90 · parallel segments 1
  day. Artifacts are temporary; show the real expiry (production manifest) on the dashboard.
  After each run, report: run URL, artifact link, duration, size, render time, peak RAM, Actions
  minutes, expiry date and warnings.
- Presets: draft 480×854, preview 720×1280 (optional), final 1080×1920 (16:9: 854×480 / 1280×720 /
  1920×1080). Identical frames and timing. 30 fps H.264/AAC. Finals deliver MP4 + `.th.srt` + thumbnail (no −14 LUFS copy).
- **Final renders wait for the owner's approval** in the `final-approval` environment (owner adds
  himself as required reviewer, 2026-12-01). Never bypass it.
- `RENDER_CONCURRENCY=2` by default; ONE retry at 1, only after an out-of-memory failure.
- Drafts and previews without the voice cache use placeholder voices at the approved length (timing lock
  `src/episodes/timing/<id>.timing.json`). Finals use approved voices only.
- **Public repository:** artifacts are downloadable by anyone signed in to GitHub. Media containing
  the cloned narrator is encrypted with `ARTIFACT_PASSPHRASE`, or withheld. Never put the voice
  cache in `actions/cache`. Never commit MP4/WAV/cloned-voice audio.
- Names: `src/cloud/naming.ts`. Episode identities: `src/episodes/episode-codes.json`. Internal IDs are never renamed.
- **EP001** = `phase5-blackout-sunny-day` (tag `OnGrid_Blackout`). **EP002** = `ep002-ongrid-basics`
  (tag `OnGrid_Basics`, planned).
- Custom outro: local export path `scripts/edit/append-outro.mjs` (see `docs/production-workflow.md`).
- **Encrypted asset vault (owner, 2026-11-30):** approved voices, logo PNGs and the owner's outro
  reach runners as ONE encrypted file on the orphan branch `asset-vault` (`scripts/cloud/vault.mjs`,
  key from `ARTIFACT_PASSPHRASE`); the render workflow decrypts + checksum-verifies it before
  rendering; `vault-check.yml` verifies only. Re-pack after new approved voices (new commit, never
  rewrite the branch). Never pack the uncensored building photo.
- **Branded outro:** render input `outro=brand` (`src/config/brand-outro.ts`). 9:16 = the owner's
  ORIGINAL outro, unchanged (owner, 2026-11-30: a replacement comes later; it shows an incorrect
  phone number on the AI sign — do not edit it); 16:9 = `BrandOutroLandscape` (correct phone
  062-156-6632). EP001 stays as delivered.
- Stop for the owner only for: account authorization, expanded permissions, paid services,
  pull-request merging, final-render approval, storage decisions, git-history rewrites, secret rotation,
  repository visibility, branch-protection changes, production-default changes.

## Phase 6 hardening (owner D1–D6, 2026-12-06)

- **Actions pinned to commit SHAs** (`# vN` comment); workflows read-only; `tests/workflow-security.test.ts`
  enforces pins, no write permission, no ElevenLabs key in render workflows, pinned vault, no tracked media.
- **Pinned vault:** renders restore ONLY the commit in `src/cloud/vault-pin.json` via
  `scripts/cloud/vault-fetch.mjs` (after `npm ci` + tests). Vault v15 `a796b67` (2026-12-23) = v14 + EP010 narration (21 takes, 1,509 characters; vault-check run 51225180686); v14 `f4c935e` (2026-12-18) = v13 + EP009 owner thumbnails (cover B 9:16 / 16:9; vault-check run 50220285857); v13 `841f261` (2026-12-17) = v12 + EP009 narration (23 takes, 1,573 characters; vault-check run 49978010366); v12 `6585d57` (2026-12-16) = v11 + EP008 narration (24 takes, 1,496 characters; vault-check run 49727865585); v11 `b882dca` (2026-12-15) = v10 + EP007 narration (21 takes, 1,715 characters) + EP007 thumbnails (vault-check run 49459792834); v10 `07c046c` (2026-12-08) = v9 + EP006 house-first opening takes + EP006 thumbnails (vault-check run 48047902394); v9 `b42b19e` = v8 + EP006 narration, 17 takes (vault-check run 48008277185); v8 `b59a21f` = v7 + EP005 owner thumbnails (vault-check run 47995500957); v7 `365660b` = v6 `a2f536d` + the EP005
  full narration (vault-check run 47976029723); v6 = v5 + EP005 samples; v5 = BLENC2 re-wrap of v4. Change the pin only after `vault-check.yml` (input `commit`) passed. Never delete old
  vault commits; never rewrite `asset-vault`.
- **Encryption BLENC2:** scrypt N=2^17, authenticated header + context label (vault `billionslight-vault`,
  artifacts = file name). BLENC1 still decrypts. Passphrase unchanged; never rotate without approval.
- **Approval gates fail closed:** `scripts/cloud/check-approval-gate.mjs` runs before finals
  (`final-approval`) and paid voices (`voice-approval`). Verify the gate (Vault check reports it) before
  any final. Never bypass.
- **Paid voices are generated IN THE CLAUDE SESSION (owner, 2026-12-08)** via the session's ElevenLabs connection
  (connector check → dry run → owner approves the exact count → `--confirm-paid --max-characters` → owner listens →
  approved takes packed into a NEW `asset-vault` commit → Vault check → pin). The four GitHub ElevenLabs secrets
  stay UNSET; `voice-generate.yml` is for free dry-run/gate-test only. Render workflows never spend credits and
  have no voice-approval gate. Guide: `docs/voice-generation.md`.
- **Production manifest** (`scripts/cloud/production-manifest.mjs`) in every REPORT artifact: source SHA,
  vault commit, episode/timing-lock/audio checksums, versions, params, output SHA-256, QC, run/artifact IDs,
  approval, real expiry. Public-safe (refuses to write voice IDs / secrets).
- **Parallel rendering (owner D1, 2026-12-07):** `render-episode.yml` input `engine` (auto | single). auto =
  full-episode drafts/previews on 4 free runners via `render-parallel.yml` (`plan` → `parallel`); finals, scene
  tests, custom resolutions and `end_before_scene` stay single-machine. Failed segments are re-rendered
  automatically (`segment-retry`, missing `SEG_` artifacts only); if parallel fails, the single-machine `render`
  job runs as the fallback. No paid runners, no external render services.
- **Parallel audio (owner, 2026-12-07 — OFFICIAL DEFAULT):** every parallel draft/preview renders the soundtrack
  on its own runner (`render-job.ts --audio-leg`) from the timing lock + cached approved voices (never ElevenLabs);
  `--assemble --audio-from` uses it only if the timed-episode checksum, file checksum and duration match, else the
  assembler renders the audio itself (automatic fallback). EP004 preview: 12 min 9 s vs 23 min 37 s, audio
  bit-identical, 15/15 QC (`docs/render-benchmarks.md`). Record time + job-minutes for every render.
- **CI:** `ci.yml` (job `test`: typecheck + tests) on PRs and pushes; required check for `main` once protected.
- **Usage:** `node scripts/cloud/actions-usage.mjs --gh --days=7`.
- **Git history: REWRITTEN 2026-12-08** (owner confirmed). Old `d2c7689` (now `f1867b7`) held 9 WAVs incl.
  ≈ 2.4 s of the cloned narrator; they are gone from every branch and PR ref (old → new map:
  `docs/security/history-rewrite-sha-map.md`). Pending: owner's GitHub Support purge request. Background:
  `docs/security/git-history-audio.md`, `docs/security/history-remediation-plan.md` (execution log). Any FURTHER
  rewrite or force-push needs a new explicit owner confirmation.
- **Branch protection (owner D3):** rulesets in `docs/security/branch-protection.md` — applied only AFTER the
  history rewrite; then read back and verify. Do not weaken protections without approval.
- **Approval environments:** `final-approval` and `voice-approval` configured by the owner; Vault check reports
  both. Live-tested 2026-12-07: a real final (run 47747636726) and `voice-generate.yml mode=gate-test` (run
  47747639696, free: waits in the gate, generates nothing, no key) both paused until the owner approved.
  Always give the owner the exact run URL to approve; never approve on the owner's behalf.
- **Network (owner D4, 2026-12-07):** limited access only; artifact downloads use the exact hosts
  `productionresultssa0…40.blob.core.windows.net` (GitHub artifact storage). Never a wildcard or unrestricted
  access; if a new shard is refused, propose that one exact host. See `docs/storage-and-security.md`.

## Useful commands

```
npm run doctor                 # environment check
npm run studio                 # Remotion Studio preview
npm run render:test:draft      # 360×640 draft
npm run render:test            # 1080×1920 final
node scripts/render.mjs Episode --episode=src/episodes/<id>.episode.json --quality=preview
node scripts/plan-shot.mjs '<json>'   # numeric camera framing
npx tsx scripts/audio/prepare-episode-audio.ts <episode> --audio=mock   # voices/timing/subtitles
npx tsx scripts/audio/synth-library.ts                                  # original music + SFX
npm run manifest               # regenerate docs/asset-manifest.md
npm test && npm run typecheck
npx tsx scripts/cloud/render-job.ts --episode=<id> --quality=draft --scope=<scene>   # cloud job, locally
npx tsx scripts/cloud/quality-check.ts out
node scripts/cloud/package-artifact.mjs out --version=1                             # artifact layout locally
```

On Linux/CI without a GPU set `RENDER_GL=swangle`; if Remotion cannot download
its browser, set `BROWSER_EXECUTABLE` to a Chrome Headless Shell binary.

## Engine capabilities (Phase 2)

- Body plans on one shared rig: `squirrel-mascot` (ears + 5-joint tail),
  `stylized-human`. Height calibrated per plan (`NATURAL_HEIGHT`).
- Expression presets (`expressions.ts`) on a per-character `expression`
  track; clips layer on top. Eyelids close fully (blink, wink, laugh).
- Clips receive body dimensions (e.g. `sit` works for both characters);
  gestures mirror with `params.hand`.
- `props` track attaches removable props to joints for a time range.
- Camera keyframes with `easing: "hold"` are exact-frame hard cuts.
- `environment.states` animates environment values (power, lights, tv, ac);
  `lighting.transitions` blends presets (e.g. evening → power-outage).
- Environments may compute cable routes from options (garage on-grid/hybrid).
- Sunny face variants: `CharacterDefinition.defaultVariant` (= "B",
  approved) + per-cast `variant` override ("v1" | "A" | "B" | "C" — review only). New face lives in
  `src/engine/characters/sunny/` (head geometry, SunnyEye, iris texture).
  Eye review pack: `node scripts/review/build-sunny-eye-review.mjs`.
- Review pipeline: `node scripts/review/build-review-episodes.mjs` →
  `node scripts/render-stills.mjs renders/phase-2-review/stills-plan.json` →
  `python3 scripts/review/contact_sheet.py` (optional, Pillow).
- Plan camera framing numerically with `scripts/plan-shot.mjs` (remember it
  ignores character facing — check which way characters look).

## Engine capabilities (Phase 3, approved)

- Locomotion: characters walk automatically while keyframes move them (gait
  synced to distance; `autoWalk: false` opts out); `faceMovement: true` turns
  them toward the direction of travel.
- Interaction clips: `reach`, `operate-switch`, `check-equipment`,
  `shade-eyes`, `scratch-head`; `params.target` = anchor name, point or
  `{castId}` (resolved by the scene).
- Cameras: `camera.shots[]` = subject-aware presets from
  `src/engine/cameras/shots.ts` with hard cuts on `from`; subjects are
  `{castId}`, anchor names or points. Keyframes still override.
- Transitions: `transitionIn` cut / fade (overlaps the previous scene) /
  dip-to-navy.
- `energy-cutaway-house`: appliances powered from the derived electrical state;
  backup loads via `options.backupLoads` (hybrid only); white consumption flows
  via `load:house:*` / `load:backup:*` cable IDs; states `dbDoor`, `clouds`,
  per-appliance switches.
- Showcase: `node scripts/review/build-phase3-showcase.mjs`, stills plan in
  `renders/phase-3-review/stills-plan.json`.

## Energy-flow standard (V3 approved style)

- Spec: `docs/energy-flow-standard.md`; tokens `ENERGY_FLOW_COLORS` and
  `ENERGY_FLOW_PULSE` in `src/config/energy-flow.ts`; maths `pulse.ts`;
  renderer `EnergyFlowPath` (gradient shader on the cable tube); links
  `links.ts`; labels/legend `FlowLabels.tsx`.
- Scene option `energyFlow`: `labels`, `legend` (opt-in), `hidden`,
  `pathScale`, `pulseSeconds`. Deprecated `style: "legacy"` migrates to the
  approved style; `referenceKw` is ignored.
- Environments may define `flowLabelAnchors` and `loadWeights`.
- Thai labels: `ENERGY_FLOW_LABELS_TH` (พลังงานแสงอาทิตย์, ไฟฟ้าจากการไฟฟ้า,
  กำลังชาร์จแบตเตอรี่, กำลังจ่ายไฟจากแบตเตอรี่, ไฟฟ้าจากอินเวอร์เตอร์,
  การใช้ไฟฟ้าภายในบ้าน, ส่งไฟฟ้ากลับเข้าระบบ, หยุดจ่ายไฟ, ระบบไฟสำรอง).
- Review: `node scripts/review/build-energy-flow-review.mjs`; compositions
  `EnergyFlowReference`, `EnergyFlowCableTest`; output
  `renders/energy-flow-review/v3/`.
- Equipment LEDs/displays use `EQUIPMENT_INDICATOR_COLORS` (built from the
  same tokens): inverter running/output + backup supply = cyan, battery =
  green, meter import/export = blue, PV = yellow, powered appliance = white,
  idle = grey, fault = red. The old energy palette is retired (a test fails if
  it reappears).

## Phase 4 audio (approved — see docs/audio-pipeline.md)

- Pipeline: `scripts/audio/prepare-episode-audio.ts` (imported → voice cache →
  paid ElevenLabs only with key + `ELEVENLABS_ALLOW_PAID_CALLS=true` +
  `--confirm-paid` + `--max-characters` budget + owner approval → mock).
  ALWAYS `--dry-run` first and report the billable characters to the owner.
- `render.mjs` never makes paid calls: `--audio=mock` (default) | `cache` | `none`;
  it writes `<video>.th.srt` beside the MP4.
- Voice cache `public/assets/audio/cache/` (git-ignored): never regenerate a
  cached line unless asked (`--regenerate=<lineId>`); ledger.jsonl logs billing.
- Dialogue: `text` = subtitles, `speak` (or unit-normalised text) = voice;
  timing follows real audio (lines pushed, scenes grown, never shortened);
  `camera.shots[].onLine` cuts on speech; lip sync from the loudness envelope.
- Thai subtitles: word-boundary, balanced, glossary-protected wrapping
  (`src/engine/subtitles/thai.ts`), 26 visual chars × 2 lines, safe area.
- Sound library (`src/engine/audio/library.ts`): original, procedurally
  synthesised music bed, room tone and SFX; music ducks under speech.
- Owner's ElevenLabs plan (2026-11-28): Creator, 144,577 credits/month,
  ~1 credit per character on multilingual v2; no extra cost inside the
  allowance.
- **Voice cast (owner-approved recast, 2026-11-28):** model `eleven_v4`,
  `language_code: "th"`. Sunny = "Pat – Warm Thai Storyteller"
  (6x3qYeG3xkaxgXoc66dE, cheerful/expressive, ผม/ครับ); Ton (`homeowner`) =
  "Suwapoj – ไทย Podcast" (vSL3G4iIBh54RFkRCXHj, warm/grounded); narrator =
  owner's cloned voice "Thanawat" (ID only in `.env`; re-cloned by the owner 2026-12-02 — new voice ID,
  approved for EP003 onward; EP001/EP002 keep their cached takes of the earlier clone). Songkran/Kirin and
  `eleven_multilingual_v2` (no Thai support) are retired.
- Direction: write `speak` as people talk, with v4 audio tags (`[curious]`,
  `[excited]`, `[warmly]`, `[cheerful]`) and pauses (…); captions (`text`) keep
  the written form ("3 kW" captioned, "สามกิโลวัตต์" spoken). Shorten wording or
  adjust the cut instead of speeding up a voice.
- Levels: one static gain per character (≤ 0 dB, matched to the quietest
  voice), never per-line levelling or compression.
- Clips, expression keys and camera shots can start `onLine` (+ `offset`).
- Auditions: `scripts/audio/audition.ts` (paid-guarded; loudness-matched
  dialogue-only previews). Rendered audio is git-ignored.
- Cloud sessions: environment "Billionslight" holds the key as a proxy
  credential for api.elevenlabs.io; run with `ELEVENLABS_API_KEY=proxy-injected`.
- First paid run (2026-11-28, approved): phase4-dialogue-test, 7 lines,
  292 characters.

## Engine capabilities (EP002, 2026-11-30 — generic, reusable)

- **Line anchors:** `onLine` + `offset` on electrical keyframes, lighting transitions,
  environment states, overlays and scene sound cues (resolved by
  `src/engine/scene/anchors.ts` before rendering, so state changes follow the real audio).
  Overlays also take `untilLine`. Dialogue `from` values must increase in script order
  (the timing layout sorts lines by `from`).
- **`energy-balance` overlay:** rows `solar`, `solarAvailable`, `solarActual`, `house`,
  `grid`, `gridImport`, `gridExport`, `curtailed`. Values are DERIVED per frame from the
  rules engine and blend between states (`src/components/EnergyBalance.tsx`).
- **`energyFlow.labelText`:** per-scene wording for a link (e.g. DC / AC), added on top of the
  approved labels; kW is still appended.
- **Formats:** an episode lists extra aspects in `formats` (e.g. `["16:9"]`). Scenes override
  the camera per aspect (`formats["16:9"].camera`); overlays override anchors
  (`layouts["16:9"]`). Render with `--aspect=16:9`. Landscape is recomposed, never cropped.
- **Flow-label placement:** `energyFlow.labelAnchors` (scene) and `formats[aspect].labelAnchors`
  (per aspect) move a link's label to a world point on the visible part of its cable (no leader
  line); `camera.shots[].labels: false` hides flow labels during a shot (character close-ups).
  Environment defaults (`flowLabelAnchors`) stay untouched for approved episodes.
- **`cloud-cover` lighting:** soft daytime cloud look — APPROVED as a reusable preset (owner, 2026-12-01).
- **`BrandOutroLandscape`** composition: native 16:9 recomposition of the owner's outro
  (official logo PNG, Thai CTA, contact). Audio is added by `scripts/edit/append-outro.mjs`,
  which also has an outro-only mode.
- **EP003** `ep003-hybrid-basics` (tag `Hybrid_Basics`) — plan approved 2026-12-01 with decisions:
  D1 one Sunny line on kW (power) vs kWh (energy); D2 illustrative battery 10 kWh nominal, SOC 20–100 %,
  charge/discharge 5 kW, 95 % / 95 % efficiency, self-use, export disabled (labelled as an example,
  not a product); D3 simulated clock + SOC computed from story time, power and efficiency; D4
  `cloud-cover` APPROVED as a reusable preset; D5 paid voices ≈ 1,390 characters only after the owner
  approves the dry run and samples; D6 research access (ERC/MEA/PEA/manufacturers); D7 reusable
  battery gauge, clock badge, summary cards, cable-following camera, SOC over time, day-to-night
  transitions; D8 covers from real EP003 3D renders after the visuals are approved.
- **EP004** `ep004-hybrid-blackout` (tag `Hybrid_Blackout`) — Stage 2 decisions D1–D10 approved 2026-12-04;
  built by `scripts/episodes/build-ep004.mjs`, validated by `tests/ep004.test.ts` (SOC timeline 12:55 50 % →
  16:16 100 % → reserve 20 % at 01:36; grid check 03:00 → reconnect 03:05). Generic engine additions
  (backward compatible, EP001–EP003 states and frames verified identical): backup output limit, reserve SOC,
  overload + recovery (`overloadRecoveryFrames`), essential/whole-house wiring, grid restoring +
  `reconnectDelayMinutes`, transfer gap (`transferFrames`), `afterLine` anchors, scene `tailFrames`,
  overlays `grid-status`/`backup-badge`/`backup-capacity`/`power-cards`/`load-groups`/`runtime-card`
  (`src/components/BackupOverlays.tsx`), props router / water heater / fan / essential-load board
  (`BackupProps.tsx`), `neighbours` + `backupRooms` street option, `SceneCover` compositions. All
  approved by the owner 2026-12-05 (voices, visuals, covers v2). Real voices: 18 lines, 1,723 characters,
  153.5 s (timing lock + vault v4). Scene `lighting.overrides` now apply (numbers replace, objects merge).
  EP004 9:16: draft approved 2026-12-06, preview v01 approved, FINAL v01 delivered 2026-12-06 (run 47600788444,
  161.4 s incl. outro, artifact until 2027-01-05); social copy `docs/episodes/ep004-social.md`; owner thumbnails =
  approved covers. EP004 16:9: preview v01 (run 47754476525) → 3 layout fixes (battery label, stacked load-groups
  via generic `stacked` overlay option, runtime card) → FINAL v01 approved + delivered 2026-12-07 (run 47759978023,
  1920×1080, 161.4 s, artifact until 2027-03-07; thumbnail = approved `SceneCover16x9`).
- **EP005** `ep005-battery-sizing` (tag `Battery_Sizing`) — built by `scripts/episodes/build-ep005.mjs`, tests
  `tests/ep005.test.ts`; generic additions: `estimateRuntime` (`src/engine/energy-flow/runtime.ts`), overlays
  `battery-scenarios` / `energy-breakdown` / `calc-steps` (`src/components/SizingOverlays.tsx`), power cards in W.
  Voices generated in session (16 lines, 1,535 characters, 140.5 s; vault v7). 9:16: draft v01 + preview v01 approved
  2026-12-08; FINAL v01 delivered 2026-12-08 (run 47980924595, 1080×1920, 148.5 s incl. outro, 15/15 QC, artifact
  until 2027-03-08). Covers approved 2026-12-08 (owner thumbnails in vault v8). 16:9: draft v01 (run 47996444794) approved; FINAL v01 delivered 2026-12-08 (run 47997425777, 1920×1080, 148.5 s, 15/15 QC, artifact until 2027-03-08). Next: social copy; claims stay needs-human-review.
- **EP006** `ep006-power-vs-energy` (tag `Power_vs_Energy`) — Stage 1 plan presented 2026-12-08 (`docs/episodes/ep006-stage1-plan.md`, reference frames `scripts/episodes/build-ep006-reference.mjs`); Stage 1 APPROVED 2026-12-08 (D1–D11). Stage 2 built: `src/engine/energy-flow/energy.ts` (W↔kW, kWh = kW × h, Σ P × Δt, consumption, illustrative cost), overlays `power-meter` / `energy-counter` / `power-time-graph` / `equal-energy` / `bill-card` (`src/components/EnergyOverlays.tsx`), power-cards opt-in `totalUnit`, builder `scripts/episodes/build-ep006.mjs`, tests `tests/ep006.test.ts`, frames `renders/ep006-stage2/`. Voices generated in session 2026-12-08: samples 293 + remaining 14 lines 1,294 = 1,587 characters, 17 lines, 137.8 s (timing lock + vault v9). 9:16 draft v01 approved 2026-12-08 (run 48008449787); FINAL v01 delivered 2026-12-08 (run 48010010120, 1080×1920, 145.7 s incl. outro, 15/15 QC, artifact until 2027-03-08) — S03 graph covers Ton's close-up for ~4 s (fixed in data, commit 7220236; v02 on the owner's decision). Next: covers, social copy, 16:9. **House-first re-cut (owner-approved 2026-12-08: narrative, camera plan, cover 2 cutaway):** opening A–D
  (`build-ep006-house-first.mjs`) replaces S01 (ton-01 / sunny-01 retired); S03 in the cutaway, S05 at the meter pillar;
  4 new lines generated in session (233 characters = dry run), 19 lines, 141.7 s (timing lock); vault v10 `07c046c`
  (v9 + 4 takes + EP006 thumbnails = cover 2). 9:16 DRAFT v02 delivered 2026-12-08 (run 48049736202, 480×854, 149.6 s incl. outro, 15/15 QC, 4-machine parallel 8 min 40 s, artifact until 2026-12-15) — APPROVED by the owner 2026-12-08; FINAL v02 delivered 2026-12-08 (run 48079318845, approved by the owner in final-approval, 1080×1920, 149.6 s incl. outro, 15/15 QC, single machine 41 min 47 s, artifact until 2027-03-08). 16:9 recomposed (commit 8eab0b2: landscape cameras D/S02/S03/S05/S07/S08, panels in a left column, same timing lock); 16:9 DRAFT v01 delivered 2026-12-14 (run 49206739771, 854×480, 149.6 s incl. 16:9 outro, 15/15 QC, 4-machine parallel 9 min 22 s, artifact until 2026-12-21) — APPROVED by the owner 2026-12-14; 16:9 FINAL v01 delivered 2026-12-14 (run 49208564628, approved by the owner in final-approval, 1920×1080, 149.6 s incl. outro, 15/15 QC, single machine 71 min, artifact until 2027-03-14). Next: social copy.
- **EP007** `ep007-zero-export` (tag `Zero_Export`) — Stage 1 APPROVED by the owner 2026-12-14 (D1–D10; cover concept
  not yet chosen). Stage 2 built: engine `exportLimitKw` (export cap at the grid connection point, warning
  `export-limited`) + `EnergyState.gridPointKw` (+ import / − export); world values `pvAvailableKw`, `pvActualKw`,
  `pvCurtailedKw`, `gridPointKw`; overlays `pv-capacity` / `grid-point` / `priority-card` / `compare-cards` (`cases`
  derived per scenario) in `src/components/ExportOverlays.tsx`; cutaway option `ctSensor` (CT clamp prop
  `src/engine/equipment/ExportProps.tsx`, anchor `ctSensor`); builder `scripts/episodes/build-ep007.mjs` (lines
  `ep007-lines.mjs`), tests `tests/ep007.test.ts`, stills `renders/ep007-stage2/`. Billable characters INCLUDE the v4
  audio tags. Owner approved samples (361) + cover concept 2, then full narration: 21 lines, 1,715 characters billed
  (= dry runs), 143.2 s (timing lock), approved 2026-12-15; vault v11 `b882dca` pinned. 9:16 DRAFT v01 delivered 2026-12-15 (run 49459957627, 480×854, 151.1 s incl. outro,
  15/15 QC, 4-machine parallel 8 min 33 s, artifact until 2026-12-22) — APPROVED by the owner 2026-12-15; 9:16 FINAL v01 delivered 2026-12-15 (run 49463424617,
  approved by the owner in final-approval, 1080×1920, 151.1 s incl. outro, 15/15 QC, single machine 44 min 32 s, artifact
  until 2027-03-15). 16:9 recomposed (commit 58010cc: landscape cameras, panels in a left column, same timing lock);
  16:9 DRAFT v01 delivered 2026-12-15 (run 49483307952, 854×480, 151.1 s incl. 16:9 outro, 15/15 QC, 4-machine parallel
  7 min 49 s, artifact until 2026-12-22) — APPROVED by the owner 2026-12-15; 16:9 FINAL v01 delivered 2026-12-15 (run 49492302335, approved by
  the owner in final-approval, 1920×1080, 151.1 s incl. outro, 14/15 QC + 1 warning = intended static-camera holds in S05/S06,
  single machine 38 min 28 s, artifact until 2027-03-15). Social copy drafted 2026-12-16 (`docs/episodes/ep007-social.md`,
  awaiting owner approval). Claims stay needs-human-review.
- **EP008** `ep008-inverter-comparison` (tag `Inverter_Comparison`) — Stage 1 presented 2026-12-16
  (`docs/episodes/ep008-stage1-plan.md`, D1–D9 awaiting the owner). Narrative `scripts/episodes/ep008-lines.mjs` (24 lines,
  1,496 billable characters, ≈ 126 s). Prototype (opt-in, unapproved) engine additions: `Microinverter` + `RoofPanel`
  lift-to-reveal (`src/engine/equipment/InverterProps.tsx`); `ModernSolarHouse` options `microinverters` / `revealPanel` /
  `backdrop`; `CutawayHouse` options `pvCols` / `microinverters` / `revealPanel` / `centralInverter`; environments
  `twin-solar-houses` (24 m apart, anchors suffixed A/B + `between`, optional `trees`) and `twin-cutaway-houses` (19 m).
  Defaults unchanged for EP001–EP007. Reference frames + covers: `scripts/episodes/build-ep008-reference.mjs`.
  **Stage 1 APPROVED 2026-12-16 ("approve, Cover A": D1–D9, cover A).** Stage 2 built (generic, opt-in): module-level
  PV model `src/engine/energy-flow/pv-array.ts` (bypass diodes, global MPPT, string/optimizer/micro, units, shading from a
  moving roof shadow) via `scenario.pvArray`; per-house simulations via electrical keyframe `systems` (twin cutaway cables
  prefixed `a/` `b/`); `twin-solar-houses` `roofShadow` + state `shadow`; overlays `module-grid` / `monitor-card`
  (`src/components/InverterOverlays.tsx`); builder `scripts/episodes/build-ep008.mjs` (run with `npx tsx`), tests
  `tests/ep008.test.ts`, stills `renders/ep008-stage2/`, cover A 9:16/4:5/16:9 (`build-ep008-cover-scenes.mjs`).
  No technician model (D7 shown with captions). Samples generated in session: 4 lines, 344 characters (= dry run); owner
  approved the remaining 20 lines 2026-12-16: 1,152 characters billed (= dry run), 24 lines, 1,496 characters, 131.8 s
  (timing lock). Vault **v12** `6585d57` = v11 + 24 EP008 takes (vault-check run 49727865585), pinned. 9:16 DRAFT v01 delivered 2026-12-16
  (run 49728251502, 480×854, 139.8 s incl. outro, 15/15 QC, 4-machine parallel 7 min 32 s, artifact until 2026-12-23) — APPROVED
  by the owner 2026-12-16; 9:16 FINAL v01 delivered 2026-12-16 (run 49730977148, approved by the owner in final-approval,
  1080×1920, 139.8 s incl. outro, 15/15 QC, single machine 47 min 42 s, artifact until 2027-03-16). 16:9 recomposed (commits 658cb01 +
  c77b1ed: front/landscape cameras, panels in a left column or above each house, S03 note moved above the subtitles;
  cover A 16:9 v2 along the street); 16:9 DRAFT v01 delivered 2026-12-16 (run 49749926493, 854×480, 139.8 s incl. 16:9
  outro, 15/15 QC, 9 min 26 s; audio leg failed on an apt 403, assembler fallback rendered the audio) — APPROVED by the
  owner 2026-12-16; 16:9 FINAL v01 delivered 2026-12-17 (run 49755320326, approved by the owner in final-approval,
  1920×1080, 139.8 s incl. outro, 15/15 QC, single machine 74 min, peak RAM 5.7 GB, artifact until 2027-03-16; thumbnail
  = video frame, no owner 16:9 thumbnail in the vault). Next: social copy. Claims stay needs-human-review.
- **EP009** `ep009-solar-sizing` (tag `Solar_Sizing`) — Stage 1 presented 2026-12-17 (`docs/episodes/ep009-stage1-plan.md`,
  D1–D12 awaiting the owner). Narrative `scripts/episodes/ep009-lines.mjs` (23 lines, 1,573 billable characters, ≈ 139 s).
  Generic sizing engine `src/engine/energy-flow/sizing.ts` (Method A net yield vs Method B PSH × PR — never combined;
  panel rounding; 24-hour simulation in 15-min steps: direct = min(PV, load), export limit, curtailment kept separate,
  optional battery; tests `tests/ep009-sizing.test.ts`). Prototype (opt-in, unapproved): `ModernSolarHouse` `pvPanels`
  (6/8/10/20 via `solarHouseRacks`), environment `triple-solar-houses` (22 m apart, anchors A/B/C + `middle`),
  `CutawayHouse` `options.switches` (per-house appliances). Illustrative yield 4 kWh/kWp/day (GSA ≈ 3.8–4.0). Reference
  frames + covers A/B/C: `scripts/episodes/build-ep009-reference.mjs`. **Stage 1 APPROVED 2026-12-17 ("Approve Cover B": D1–D12, cover B).**
  Stage 2 built (generic, opt-in): overlays `day-profile` (24 h PV curve vs hourly load, direct use = min(PV, load) filled,
  cursor on the `countdown` clock; `showLoad: false` = PV only) and `sizing-compare` (cases under the same load and sun:
  available / actual / curtailed / import) in `src/components/SolarSizingOverlays.tsx`, overlay field `sizing`;
  `houseState` (twin layouts: `"<house>:<id>"` environment states override shared keys per house; unprefixed keys stay
  shared). Builder `scripts/episodes/build-ep009.mjs` (run with `npx tsx`; 11 scenes, S03 time-lapse 24 frames per
  simulated hour shared by clock, graphs, keyframes and lighting), tests `tests/ep009.test.ts`, stills
  `renders/ep009-stage2/` (`ep009-stage2-stills.mjs`). EP009 registered in `episode-codes.json`. Samples generated in
  session 2026-12-17: narr-o1, sunny-03, sunny-04, sunny-05 = 323 characters billed (= dry run); owner approved the
  remaining 19 lines 2026-12-17: 1,250 characters billed (= dry run), 23 lines, 1,573 characters, 143.2 s timed (≈ 3 s over
  the 140 s brief target); narration APPROVED by the owner 2026-12-17; timing lock
  `src/episodes/timing/ep009-solar-sizing.timing.json`; vault **v13** `841f261` (vault-check run 49978010366), pinned. 9:16 DRAFT v01 delivered 2026-12-17
  (run 49978259649, 480×854, 151.2 s incl. outro, 15/15 QC, 4-machine parallel 8 min 52 s, artifact until 2026-12-24) —
  APPROVED by the owner 2026-12-17; 9:16 FINAL v01 delivered 2026-12-17 (run 49981430184,
  approved by the owner in final-approval, 1080×1920, 151.2 s incl. outro, 14/15 QC + 1 warning = intended S04 graph hold
  47.4–51.9 s, single machine 51 min 28 s, peak RAM 12.1 GB, artifact until 2027-03-17). 16:9 recomposed (commit f729f85: front
  cameras A/B/C left → right, graphs and cards in a left column, S03 cutaway on the right, same timing lock); 16:9 DRAFT v01
  delivered 2026-12-17 (run 49995554976, 854×480, 151.2 s incl. 16:9 outro, 15/15 QC, 4-machine parallel 8 min 10 s, artifact
  until 2026-12-24) — APPROVED by the owner 2026-12-17; 16:9 FINAL v01 delivered 2026-12-17 (run 49997924972, approved by the owner in final-approval,
  1920×1080, 151.2 s incl. 16:9 outro, 14/15 QC + 1 warning = intended S04 graph hold, single machine 78 min, peak RAM
  12.4 GB, artifact until 2027-03-17). Cover B 4:5 / 9:16 / 16:9 composed 2026-12-18 (`build-ep009-cover-scenes.mjs` +
  `scripts/review/day-night-split.py`, props `EP009_COVER` in `SceneCover.tsx`; 9:16 = the approved Stage 1 frame) —
  APPROVED by the owner 2026-12-18; owner thumbnails `ep009-solar-sizing_<9x16|16x9>.jpg` in vault v14. Social copy drafted 2026-12-18
  (`docs/episodes/ep009-social.md`), APPROVED by the owner 2026-12-18. EP009 complete apart from the optional highlight (not
  rendered without approval). Claims stay needs-human-review.
- **EP010** `ep010-solar-savings-payback` (tag `Solar_Savings_Payback`) — Stage 1 presented 2026-12-22
  (`docs/episodes/ep010-stage1-plan.md`). Narrative `scripts/episodes/ep010-lines.mjs` (21 lines,
  1,509 billable characters, ≈ 139 s). Generic finance engine `src/engine/energy-flow/finance.ts` (tests
  `tests/ep010-finance.test.ts`): Mode A `simpleSavings` / `compareUtilisation` / `energyOnlyBill` (used × avoided rate +
  eligible paid export, net = gross − maintenance, payback only when net > 0); Mode B `monthlyBill` (progressive / TOU, Ft,
  service charge, VAT), `billBeforeAfter`, `cashFlow` (degradation, escalation, maintenance, replacements, discount rate,
  NPV, ROI, IRR, simple + discounted payback, "not reached"; financing separate via `loanSchedule`). Reference tariff
  `TH_RESIDENTIAL_2026_09` (PEA 11 Sep 2026 blocks, Ft 0.1623; service charge unverified) is calculator data only — never
  "the official tariff" on screen. Standard scenario: 5 kWp, 4 kWh/kWp/day, ฿150,000, ฿4.50/kWh illustrative, ฿1,500/yr,
  70 % → ฿63/day, ฿22,995/yr, ฿1,916.25/month, net ฿21,495, payback 6.98 yr; S06 40/70/100 % → 12.89 / 6.98 / 4.78 yr.
  Opt-in prototypes: `pvPanels: 0` (house before solar), `pvPanels` on `twin-solar-houses`. Reference frames + covers A/B/C:
  `scripts/episodes/build-ep010-reference.mjs`. Dashboard v70: EP010 section with the savings & payback calculator. **Stage 1 APPROVED 2026-12-22 ("Approve Cover C": D1–D14, cover C).**
  Stage 2 built (generic, opt-in): overlays `use-bar` / `savings-calc` / `bill-compare` / `payback-timeline` /
  `payback-compare` (`src/components/FinanceOverlays.tsx`, fields `finance` + `financeRows`; values computed by `finance.ts`,
  rates shown as 4.50), per-house state on `triple-solar-houses`; builder `scripts/episodes/build-ep010.mjs` (`npx tsx`, 10
  scenes), tests `tests/ep010.test.ts`, stills `renders/ep010-stage2/`. Free dry run: samples 523 · full 1,509 characters. Samples generated in session 2026-12-23 (owner approved 523): narr-o1, narr-01, narr-02, sunny-04,
  narr-08, sunny-07 = 523 characters billed (= dry run); owner approved the remaining 15 lines 2026-12-23:
  986 characters billed (= dry run); 21 lines, 1,509 characters, 136.7 s timed; narration APPROVED by the owner 2026-12-23; timing lock
  `src/episodes/timing/ep010-solar-savings-payback.timing.json`; vault **v15** `a796b67` (vault-check run 51225180686), pinned. 9:16 DRAFT v01 delivered 2026-12-23 (run 51225453847,
  480×854, 144.7 s incl. outro, 14/15 QC + 1 warning = S02 wide cutaway hold 20.8–25.0 s, 4-machine parallel 6 min 31 s, artifact
  until 2026-12-30) — APPROVED by the owner 2026-12-23; 9:16 FINAL v01 delivered 2026-12-23 (run 51228436898,
  approved by the owner in final-approval, 1080×1920, 144.7 s incl. outro, 14/15 QC + 1 warning = intended S02 cutaway holds
  21.0–25.1 s / 28.1–32.2 s, single machine 47 min, peak RAM 7.7 GB, artifact until 2027-03-23). 16:9 recomposed (commit cde87c8: finance panels in a left column, cameras
  re-aimed right, same timing lock; stills `renders/ep010-16x9/`); 16:9 DRAFT v01 delivered 2026-12-23 (run 51248252681, 854×480,
  144.7 s incl. 16:9 outro, 14/15 QC + 1 warning = intended S02 holds, 4-machine parallel 10 min 34 s, artifact until 2026-12-30) —
  APPROVED by the owner 2026-12-24; 16:9 FINAL v01 delivered 2026-12-24 (run 51484047702, approved by the owner in
  final-approval, 1920×1080, 144.7 s incl. 16:9 outro, 14/15 QC + 1 warning = intended S02 holds, single machine 52 min, peak RAM
  7.6 GB, artifact until 2027-03-24). Cover C 4:5 / 9:16 / 16:9 composed 2026-12-28 (`build-ep010-cover-scenes.mjs`, props
  `EP010_COVER` in `SceneCover.tsx`; no inset) — awaiting the owner's review; owner thumbnails → vault v16 after approval (needs the
  passphrase file, missing in the 2026-12-28 container). Next: social copy.
- **16:9 finals (2026-12-05):** EP001 (82.9 s) and EP002 (110.6 s) 1080p with the branded outro, delivered after
  the owner approved both previews. Environment network allows the GitHub artifact blob hosts productionresultssa0–sa40
  (download + decrypt for delivery in Claude).
- **EP002** `ep002-ongrid-basics`: built by `scripts/episodes/build-ep002.mjs`; timing lock
  in `src/episodes/timing/`. Final v01 (9:16) approved by the owner 2026-12-01 and delivered as is.
  Claims stay `needs-human-review` until the owner reviews `docs/episodes/ep002-claims-review.md`.
  The next 9:16 revision includes the S03 / cutaway label fixes (already in the episode data).

## Approved reusable assets & capabilities

Approved (owner, 2026-11-27): `scene-palette`, the design decisions in
`docs/design-decisions-phase-2.md`, Sunny face variant B, and the whole Phase 2
review pack (characters, environments, equipment, lighting, props, clips,
expressions). Full register: `docs/asset-manifest.md`.

| ID | Type | Status |
|---|---|---|
| `sunny` (face B), `homeowner_male_01` | characters | approved |
| `homeowner_female_01` | character | reserved |
| `temp-engineer` | character | superseded (Phase 1 test only) |
| `modern-thai-house`, `living-room`, `garage-service-area` | environments | approved |
| `gable-house-prototype` | environment | superseded (Phase 1 test only) |
| `review-studio` | environment | internal review set |
| `midday-sun`, `golden-hour`, `evening`, `night`, `power-outage` | lighting | approved |
| on-grid/hybrid inverter, battery stack, distribution board, EV charger, EV, utility meter, socket, switch | equipment | approved |
| `tablet`, `demo-solar-panel`, `coffee-mug` | props | approved |
| `energy-flow-standard` (V3 travelling pulse) + equipment indicator colours | visual language | approved |
| 20 animation clips, 11 expression presets | animation | approved |
