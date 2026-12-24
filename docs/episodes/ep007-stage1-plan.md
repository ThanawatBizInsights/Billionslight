# EP007 — Stage 1 production plan (APPROVED 2026-12-14, D1–D10)

**Episode:** EP007 · `Zero_Export` · id `ep007-zero-export`
**Thai title:** ไฟโซลาร์ส่วนเกินไปไหน? · subtitle: รู้จักระบบ Zero Export และการป้องกันไฟไหลย้อน
**English:** Understanding Zero Export and Excess Solar Energy
**Status:** Stage 1 presented in the Claude dashboard on 2026-12-14. Stage 2 (engine, components, voice samples)
does not start until the owner approves. No paid voice, no episode render.

## Reference frames

`scripts/episodes/build-ep007-reference.mjs` → `src/episodes/review/ep007-reference.json` (9 single-shot scenes) and
`src/episodes/review/ep007-cover-scenes.json` (3 cover sources). Approved assets and today's engine only.
Render: `node scripts/render-stills.mjs renders/ep007-reference/stills-plan.json` (+ `cover-stills-plan.json`);
covers composed with `SceneCover9x16` (official logo PNG). Output is git-ignored.

## Research (checked 2026-12-14; every claim starts `needs-human-review`)

1. **Zero Export vs anti-islanding.** Zero Export is a control function during normal grid-connected operation: a CT or
   smart meter at the grid connection point measures import/export, and the inverter/EMS reduces PV output (or
   charges the battery) to keep steady-state export at about 0 kW. Anti-islanding is protection: grid-tied inverters
   stop supplying when the grid fails. They are separate engine branches.
   [Sungrow — Zero export](https://info-support.sungrowpower.com/product-materials/ef49ce80-425a-4a13-b805-b90bd2271866/GUID-95D9D42B-B7B3-4A78-8F0B-1B3CE881F779.html) ·
   [Huawei SUN2000 — export limitation](https://support.huawei.com/enterprise/en/doc/EDOC1100059932/67bed395/setting-export-limitation-parameters)
   (grid-connection-point meter, total or per phase, fail-safe threshold when meter data is lost).
2. **MEA (official page, notice 10 Apr 2025).** Self-use generators in parallel (no sale) apply online (MyEnergy) →
   document check → fee → inspection → connection certificate → parallel-operation contract. At low voltage, a
   reverse-power device ("Zero Export Controller หรือ Reverse Power Relay 32", MEA-verified) is required when the
   aggregate generation on the distribution transformer exceeds 15 % of its rating. PV size is limited by the approved
   meter size. Inverters and zero-export controllers must be on MEA's registered lists. Self-use systems ≤ 1,000 kVA
   need no separate ERC exemption upload.
   [MEA — generator for self-use](https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX)
3. **PEA.** Grid connection code 2569 (2026): self-use connections are designed not to export, with protection at
   least as specified by PEA; application through PPIM (DG-SELF). No 15 % figure was found in the PEA documents
   searched → the episode states no threshold. [PEA regulations](https://www.pea.co.th/business-partner/regulation) ·
   [PPIM DG-SELF](https://ppim.pea.co.th/app/v2/emr/project/parallel/DG-SELF)
4. **Selling power.** Residential buyback 2.20 baht/unit reported as NEPC-approved (Apr 2026; draft: ≤ 5 kW per
   meter, 10 years); final ERC rules not verified → no rate on screen; the script only says export ≠ automatic income.
   [ThaiPublica, Apr 2026](https://thaipublica.org/2026/04/nepc-solar-rooftop-buyback-rate-2-20-baht/)
5. Not fetched from this session (DNS refused): Bangkok Greener guide, two installer sites. Not used as sources.

## Power balance (AC basis, one connection point; engine rules)

`actual + import + discharge = house + charge + export` · `available = actual + curtailed` (curtailed is unused
potential, never generated energy, never a flow) · no simultaneous import and export.

| Scene | Available | Actual | House | Import | Export | Charge | Unused |
|---|---|---|---|---|---|---|---|
| Opening | 5 | 2 | 2 | 0 | 0 | — | (question) |
| S02 | 2 | 2 | 2 | 0 | 0 | — | 0 |
| S03 export permitted | 5 | 5 | 2 | 0 | 3 | — | 0 |
| S04 zero export | 5 | 2 | 2 | 0 | 0 | — | 3 |
| S05 A / B / C | 5 | 2 / 4 / 5 | 2 / 4 / 6 | 0 / 0 / 1 | 0 | — | 3 / 1 / 0 |
| S06 hybrid (SOC 60 %) | 5 | 5 | 2 | 0 | 0 | 3 (stored 2.85) | 0 |
| S07 battery full | 5 | 2 | 2 | 0 | 0 | 0 | 3 |

Battery (reused EP003 illustration): 10 kWh, 5 kW charge, 95 % charge efficiency, SOC 20–100 %. From 60 %:
4 kWh ÷ 2.85 kW ≈ 1.4 h to full (S07 time-lapse 12:40 → 14:05, midday light).

## Narrative

21 lines, 1,613 billable characters ≈ 126 s + 8 s outro — `scripts/episodes/ep007-lines.mjs` (run it to print counts).
Pronunciation in `speak`: ซีโร่ เอ็กซ์พอร์ต · ซีที · สมาร์ตมิเตอร์ · ไฮบริด · กิโลวัตต์.

## Stage 2 scope (generic engine work)

- Scenario: optional `exportLimitKw` (cap when export is permitted; zero export = not permitted); derived
  `gridPointKw` (CT reading, + import / − export); warning `export-limited`.
- World values: `pvAvailableKw`, `pvActualKw`, `pvCurtailedKw`, `gridPointKw` (today `pvKw` = actual output).
- Visuals: CT clamp prop, grid-point display, zero-export chip, available-vs-actual generation meter, dynamic load list,
  charging-priority card, three comparison cards.
- Tests: balance, available = actual + curtailed, export limit, zero export, load steps, charge limit, max SOC, 95 %
  stored rate, no simultaneous import/export, anti-islanding separation, EP001–EP006 regressions.

## Estimates

Voice: samples 330 characters (4 lines) + 1,283 remaining = 1,613. Render (EP006 measured): 9:16 draft ≈ 8–9 min on
4 machines; 9:16 final ≈ 38 min; 16:9 draft ≈ 9 min; 16:9 final ≈ 65 min.

## Decisions for the owner (D1–D10)

D1 narrative + length · D2 permission line (no thresholds on screen) · D3 no buyback rate · D4 S05-B shows 1 kW unused ·
D5 opening shows solar → house only, "ผลิตได้ถึง 5 kW" · D6 battery example · D7 midday light throughout ·
D8 cover concept (1 / 2 / 3) · D9 paid voice samples 330 characters · D10 EP008 teaser (String vs Microinverter).

## Stage 2 log (2026-12-14)

- Owner approved Stage 1 ("approve Stage 1"); cover concept (D8) still to choose.
- Built: engine export limit + grid-point power, world values, 4 overlays, CT clamp prop, episode builder, 14 tests
  (power-balance table, grid-point sign, export limit, zero export ≠ anti-islanding, S04 switch, S07 battery fills).
- Voice dry run (free): the 4 sample lines bill **361** characters and the full narration **1,715** — the Stage 1
  figures (330 / 1,613) left out the v4 audio tags, which ElevenLabs bills. Samples NOT generated: they exceed the
  approved 330; waiting for the owner.

### 2026-12-15 — voice samples + cover concept 2
- Owner approved 361 credits and cover concept 2. Samples generated in session: ton-o1 3.76 s, sunny-o1 6.40 s,
  narr-03 8.96 s, sunny-06 7.28 s (billed 361 = approved); sent for listening.
- Cover sources: `scripts/episodes/build-ep007-cover-scenes.mjs` (cutaway, zero-export state, "3 kW ?" at the pole,
  Sunny on open ground at the lower right, never in front of the house); composed with SceneCover 9:16 / 4:5 / 16:9.
- Waiting for the owner: samples + covers approval, then full narration (remaining 17 lines, 1,354 credits, dry run first).
- Narration: 17 more lines (1,354 = dry run); owner approved all 21 lines. Timing lock 143.2 s. Vault v11 `b882dca`
  (vault-check run 49459792834), pinned.
- 9:16 DRAFT v01: run 49459957627 (4 machines + parallel audio, 8 min 33 s wall), 480×854, 151.1 s incl. outro, 15/15 QC,
  SHA-256 matches the production manifest; delivered decrypted in Claude 2026-12-15; artifact until 2026-12-22.
- Draft v01 approved by the owner 2026-12-15. 9:16 FINAL v01: run 49463424617 (owner approved final-approval), single machine
  44 min 32 s, peak RAM 8.4 GB, 1080×1920, 151.1 s incl. outro, 15/15 QC, SHA-256 matches; delivered decrypted in Claude
  2026-12-15 with covers 9:16 / 4:5 / 16:9; artifact until 2027-03-15.
- 16:9 recomposition (commit 58010cc): landscape cameras shifted so the house sits right of the panels column; same
  timing lock. 16:9 DRAFT v01: run 49483307952 (4 machines + parallel audio, 7 min 49 s wall), 854×480, 151.1 s incl.
  16:9 outro, 15/15 QC, SHA-256 matches; delivered decrypted in Claude 2026-12-15; artifact until 2026-12-22.
- 16:9 draft approved by the owner 2026-12-15. 16:9 FINAL v01: run 49492302335 (owner approved final-approval), single
  machine 38 min 28 s (render 2,082.5 s), peak RAM 8.4 GB, 1920×1080, 151.1 s incl. 16:9 outro, SHA-256 matches; QC 14/15
  with one warning (frozen-frames 86.7–90.8 s and 106.3–110.8 s = intended static-camera holds with live flows, clock and
  SOC); delivered decrypted in Claude 2026-12-15 with the three covers; artifact 16865408008 until 2027-03-15.
