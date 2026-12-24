# EP008 — Stage 1 production plan (presented 2026-12-16, awaiting owner approval)

**Episode:** EP008 · `Inverter_Comparison` · id `ep008-inverter-comparison`
**Thai title:** String Inverter กับ Microinverter ต่างกันอย่างไร? · subtitle: เลือกอินเวอร์เตอร์แบบไหนให้เหมาะกับบ้านของเรา
**English:** String Inverter vs Microinverter · 9:16 first (1080×1920), then 16:9 · 30 fps · target 110–140 s + outro
**Status:** Stage 1 presented in Claude on 2026-12-16. No paid voice, no episode render until the owner approves.

## 1. Production readiness (verified 2026-12-16)

- EP001–EP007 delivered (EP007 9:16 + 16:9 finals 2026-12-15; social copy awaiting the owner). Nothing approved was
  changed: the new options default off; `npm run typecheck && npm test` → 30 files, 350 tests pass.
- Pipeline unchanged: 4-machine parallel drafts + parallel audio, single-machine finals behind `final-approval`,
  vault v11 pinned, BLENC2 artifacts, decrypt-and-deliver in Claude.
- Voices: Sunny "Pat", Ton "Suwapoj", narrator = owner clone (eleven_v4, th). Paid lines generated in session only.
- Reused today for the reference frames: `modern-thai-house`, `energy-cutaway-house`, Sunny (face B), `midday-sun`,
  camera presets `house-aerial` / `roof-orbit` / `cutaway-reveal`, `world-tag` overlays, `SceneCover`.

## 2. Research (search-based, 2026-12-16; every claim starts `needs-human-review`)

Read from search summaries; the Stage 2 claims file will cite pages read in full.

1. **What an inverter does / DC → AC.** PV modules produce DC; most household loads use AC.
   [Energy.gov Building America PV case study](https://www.energy.gov/eere/buildings/articles/building-america-technology-solutions-case-study-photovoltaic-systems)
2. **Partial shade is configuration-dependent.** Modules typically have 3 bypass diodes; a shaded cell group is bypassed,
   which makes a multi-peak P-V curve. Global MPPT (e.g. SMA ShadeFix, Fronius Dynamic Peak Manager) finds the higher
   peak; it reduces but does not remove mismatch loss. Shading one module does NOT normally stop the string.
   [Aurora — Global MPPT and bypass diodes](https://help.aurorasolar.com/hc/en-us/articles/115001339907-Global-MPPT-and-Bypass-Diodes) ·
   [SMA ShadeFix](https://www.sma.de/en/shadefix) ·
   [Fronius Dynamic Peak Manager](https://www.fronius.com/en/solar-energy/solar-solutions/dynamic-peak-manager)
3. **Measured MLPE benefit is modest and conditional.** NREL side-by-side 8 kW test: microinverter gains of about
   3.7 / 7.8 / 12.3 % under light / moderate / heavy shade, in that specific setup; NREL fleet work: MLPE recovered
   roughly a third of partial-shade loss. A Dutch field study found the string system ahead in 2 of 3 shade cases.
   → numbers are NOT shown on screen (brief: no arbitrary percentages).
   [NREL TP-5200-54876](https://www.nrel.gov/docs/fy12osti/54876.pdf) ·
   [NREL partial-shade evaluation](https://research-hub.nrel.gov/en/publications/partial-shade-evaluation-of-distributed-power-electronics-for-pho-2/)
4. **Microinverters are not always one per panel.** 1-, 2- and 4-module units exist, with one or several MPPT inputs
   (e.g. Hoymiles HMS-…-4T quad unit, APsystems dual/quad). Specs differ per product.
   [Hoymiles HMS-1600/1800/2000-4T datasheet](https://www.hoymiles.com/wp-content/uploads/2022/06/Datasheet_HMS-160018002000-4T_NA_EN_V202301.pdf) ·
   [pv magazine — quad microinverter](https://www.pv-magazine.com/2023/11/01/hoymiles-introduces-quad-module-three-phase-solar-microinvertera)
5. **DC optimizers ≠ microinverters.** Optimizers do module-level MPPT/monitoring on DC; a string inverter still does
   DC → AC. [Energy Sage — string, optimizers, micro compared](https://www.energysage.com/solar/string-inverters-power-optimizers-microinverters-compared/)
6. **Monitoring.** Many microinverter (and optimizer) systems report per-module data; conventional string inverters
   report system / string / MPPT-input level — equipment-dependent.
7. **Efficiency.** Datasheet weighted efficiencies are in the high-90s % for both types (e.g. Enphase IQ8 CEC ≈ 97 %;
   string-inverter datasheets to be checked in Stage 2); no universal winner → not claimed.
   [Enphase IQ8 datasheet](https://www.santansolar.com/wp-content/uploads/Enphase-IQ8-Microinverter-Datasheet.pdf)
8. **Clipping.** When DC power exceeds the inverter's AC rating, output is capped (DC:AC ratio). Modelled in Stage 2 for
   both systems; not a scene topic.
   [NREL — impact of inverter clipping](https://research-hub.nrel.gov/en/publications/quantifying-the-impact-of-inverter-clipping-on-photovoltaic-perfo/)
9. **Batteries.** DC-coupled storage needs a compatible hybrid inverter (not every string inverter); microinverter
   systems normally use compatible AC-coupled storage. Backup depends on the whole system (EP003/EP004 rules).
   [Enphase — AC vs DC coupled](https://enphase.com/stories/ac-coupled-vs-dc-coupled-batteries-which-better?page=0) ·
   [Hoymiles — DC vs AC vs hybrid storage](https://www.hoymiles.com/tech-pro/dc-coupled-vs-ac-coupled-vs-hybrid-solar-battery-storage-which-is-best-for-your-home.html)
10. **Cost / warranty.** Secondary sources generally put microinverters at a higher equipment cost; NREL cost benchmarks
    do not give a universal per-type figure; warranties vary by product → "มัก" (often) wording only, no numbers.
11. **Thailand.** Both technologies need utility connection approval and registered equipment. PEA SmartList inverter
    registration lists IEC 62109-2 among documents; MEA/PEA grid codes; IEC 61727 / 62116 appear in MEA test reports;
    MEA/PEA 2026 installer + equipment registration window 3 Aug – 30 Sep 2026. Official registered list not found.
    [PEA SmartList inverter documents](https://smartlist.pea.co.th/storage/documents/9618/รายการเอกสารขอขึ้นทะเบียนผลิตภัณฑ์-Inverter.pdf) ·
    [PEA grid code](https://www.pea.co.th/about-pea/sgi/der-integration/gridcode) ·
    [MEA self-use generator](https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX) ·
    [pv magazine — Thailand registration](https://www.pv-magazine.com/2026/08/05/thailand-registers-solar-installers-equipment-ahead-of-rooftop-pv-expansion/)

**Brief rules applied:** no "one shaded panel stops the string"; no "micro eliminates shading loss"; no "always one
panel per micro"; no "micro always more / safer"; optimizers named separately; inverter ≠ battery architecture; no cost,
efficiency or warranty numbers; no "string can't do batteries" / "micro can't do batteries".

## 3. Thai narrative (polished from the brief)

`scripts/episodes/ep008-lines.mjs` (run it for counts). 24 lines · **1,496 billable characters (incl. v4 tags)** ·
≈ 126 s of speech at EP007 pace. Changes vs the brief: shorter lines so the 0–15 s opening fits; S03's "actual
wiring depends on specs" becomes an on-screen note; Sunny's S04 line says one unit may serve one or several panels;
S05 adds the bypass-diode / MPPT dependency and the multi-MPPT / optimizer note; S07 battery detail
(DC- vs AC-coupled) is shown on cards, not narrated.

| Scene | Who | Caption |
|---|---|---|
| A 0–3 s | Narrator | บ้านสองหลังนี้ ติดแผงโซลาร์เหมือนกันทุกอย่าง |
| B 3–6 s | Narrator | 10 แผง รวม 5 kWp แดดเท่ากัน |
| C 6–10 s | Narrator | แต่ใช้อินเวอร์เตอร์ต่างกัน |
| D 10–15 s | Ton | String Inverter กับ Microinverter ต่างกันยังไง? |
| D | Sunny | ไปดูกันครับ! |
| S02 | Narrator | แผงโซลาร์ผลิตไฟ DC แต่เครื่องใช้ไฟฟ้าในบ้านส่วนใหญ่ใช้ไฟ AC |
| S02 | Sunny | อินเวอร์เตอร์จึงทำหน้าที่เปลี่ยน DC เป็น AC ครับ |
| S03 | Narrator | บ้าน A ต่อแผงหลายแผงเป็นชุด เรียกว่า String แล้วส่งไฟ DC ไปที่อินเวอร์เตอร์ส่วนกลาง |
| S04 | Narrator | บ้าน B มี Microinverter ใต้แผง เปลี่ยนเป็น AC ตั้งแต่บนหลังคา |
| S04 | Sunny | หนึ่งตัวอาจดูแลหนึ่งแผง หรือหลายแผง แล้วแต่รุ่นครับ |
| S05 | Ton | ถ้ามีเงาต้นไม้บังบางแผงล่ะ? |
| S05 | Sunny | แผงที่โดนเงาผลิตไฟได้น้อยลงครับ แต่จะกระทบแผงอื่นแค่ไหน ขึ้นกับการต่อแผง Bypass Diode และ MPPT |
| S05 | Narrator | Microinverter มักช่วยลดผลกระทบนี้ได้ แต่แผงในเงาก็ยังผลิตได้น้อยกว่า |
| S05 | Narrator | String Inverter ที่มีหลาย MPPT หรือใช้ Optimizer ก็ช่วยได้เช่นกัน |
| S06 | Ton | แล้วถ้าแผงไหนมีปัญหา จะรู้ได้ยังไง? |
| S06 | Sunny | Microinverter หลายรุ่นดูได้รายแผงครับ ส่วน String Inverter มักดูได้ระดับระบบหรือระดับ String |
| S06 | Narrator | แต่อินเวอร์เตอร์ส่วนกลาง เข้าถึงเพื่อดูแลได้ง่ายกว่าอุปกรณ์บนหลังคา |
| S07 | Narrator | String Inverter มักมีต้นทุนเริ่มต้นต่ำกว่า เหมาะกับหลังคาที่แดดสม่ำเสมอ |
| S07 | Sunny | Microinverter อาจเหมาะกับหลังคาหลายทิศ หรือมีเงาบางช่วงครับ |
| S07 | Ton | แล้วถ้าอยากเพิ่มแบตเตอรี่ล่ะ? |
| S07 | Sunny | ต้องเช็กว่าอินเวอร์เตอร์กับแบตเตอรี่เข้ากันได้ครับ แต่ละระบบต่อแบตเตอรี่ต่างกัน |
| S08 | Ton | เข้าใจแล้ว! ไม่มีแบบไหนดีที่สุด ต้องเลือกให้เหมาะกับบ้านเรา |
| S08 | Sunny | ถูกต้องครับ! ต้องออกแบบตามหลังคาและการใช้ไฟของแต่ละบ้าน |
| S08 | Narrator | แล้วบ้านเราควรติดโซลาร์กี่ kW? ติดตามตอนหน้าครับ |

Pronunciation in `speak`: สตริงอินเวอร์เตอร์ · ไมโครอินเวอร์เตอร์ · ดีซี · เอซี · เอ็มพีพีที · บายพาสไดโอด ·
ออปติไมเซอร์ · บ้านเอ / บ้านบี · ห้ากิโลวัตต์.

## 4. Storyboard

| Scene | Time | Visual (house-first) | Data shown |
|---|---|---|---|
| A | 0–3 s | Both houses, elevated ¾ aerial, morning/midday sun, tags "บ้าน A" / "บ้าน B" | — |
| B | 3–6 s | Push in over both roofs; hook "แผงเหมือนกัน อินเวอร์เตอร์ต่างกัน!"; "10 แผง × 500 W" tags | rated kWp |
| C | 6–10 s | Twin cutaway: A = DC (yellow) down to the central inverter; B = one panel lifts to reveal the microinverter, cyan AC | live flows |
| D | 10–15 s | `house-to-characters`: Sunny + Ton on the lawn between the houses | — |
| S02 | ~10 s | House B cutaway close: panel → inverter → appliances; DC / AC labels | pvKw, houseKw |
| S03 | ~9 s | House A: full house → roof → conceptual series links (dashed, "แนวคิด ไม่ใช่แบบติดตั้งจริง") → DC cable to the garage inverter → AC to the house | string DC kW |
| S04 | ~12 s | House B: full house → panel underside reveal → micro LED cyan → zoom out to roof AC trunk | module kW |
| S05 | ~26 s | Twin roofs; tree shadow sweeps the same 2 modules on both; module tiles dim; A: bypass-diode + "MPPT" chip, qualitative "ทั้งชุดอาจลดลง"; B: only shaded tiles dim; small card "หลาย MPPT / Optimizer ก็ช่วยได้" | qualitative only (D4) |
| S06 | ~19 s | Elevated twin view → two monitoring cards (A: system/string, B: per-module grid) → A's inverter in the garage at eye level; B technician with harness + hard hat at the roof edge (no DIY) | monitoring derived from the sim |
| S07 | ~24 s | Both houses; 3 cards: ต้นทุนเริ่มต้น · สภาพหลังคา · แบตเตอรี่ในอนาคต; battery stack: A "DC-coupled (Hybrid ที่รองรับ)", B "AC-coupled ที่รองรับ" | no numbers |
| S08 | ~16 s | Sunny + Ton between the houses; 4 decision cards (brief §S08); EP009 teaser; return to the wide twin view → outro | — |

Estimated balance: exterior/cutaway ≈ 42 % · equipment + flows ≈ 26 % · characters ≈ 18 % · graphics ≈ 14 %.

## 5. Dual-house composition

- **Environment `twin-solar-houses`** (new, prototype): two copies of the approved `modern-thai-house`, 24 m apart,
  identical roof, 10 panels each (2 × 5), anchors suffixed `A` / `B` plus `between`. House B adds microinverters.
  Optional canopy trees (reused `CanopyTree`) for the shading scene.
- **Environment `twin-cutaway-houses`** (new, prototype): two approved cutaway houses, 19 m apart, `pvCols: 5` (10 panels),
  House A keeps the central wall inverter; House B `centralInverter: false`, microinverters + one lifted panel.
- **9:16:** diagonal ¾ view (A front-left, B behind-right) keeps both roofs readable in one frame; single-house scenes
  (S03, S04) alternate full-width views of one house. **16:9:** side-by-side. Each aspect is composed, never cropped.

## 6. Camera plan

Reused presets with chained start/end framings: `house-aerial` (A) → `aerial-to-roof` (B) → `cutaway-reveal` (C) →
`house-to-characters` (D). New presets in Stage 2: `twin-aerial`, `twin-roofs`, `panel-underside-reveal`,
`roof-to-inverter` (follows the DC cable like the EP003 cable-follow), `module-closeup`, `shadow-timelapse` (static
camera, shadow moves), `monitoring-transition`, `twin-summary`.

## 7. Comparison methodology (Stage 2 engine)

- **Two independent system instances** with one shared environment (same irradiance, temperature, load).
- **Module level:** 10 modules × 500 Wp; per-module irradiance / shade fraction; each module split in 3 bypass-diode
  sub-strings.
- **House A:** one series string on one MPPT (option: 2 strings / 2 MPPTs); string power at the MPP of the summed I-V
  curve via a simple single-diode-free model (piecewise sub-string curves with bypass diodes) — only if the Stage 2
  tests show it is well-behaved; otherwise D4's qualitative mode is used and no kW is shown for shade.
- **House B:** each module (or 2/4-module unit, configurable) tracked independently.
- **Inverter:** DC → AC efficiency (illustrative 97 % both, labelled), AC rating and clipping per instance.
- **Outputs → visuals only:** module tiles, string/system cards, flows (from `deriveFlowLinks`), monitoring cards.
- **Tests:** identical unshaded output, independence, module generation, string config, shade inputs, MPPT grouping,
  output limit, efficiency, clipping, power balance, flow consistency, monitoring consistency, EP001–EP007 regressions.

## 8. Shading demonstration

Same moving tree shadow on both roofs (deterministic shadow path from frame number, `midday-sun` direction).
Module tiles show relative output (bright → dim). House A shows the bypass-diode chip on the shaded module and
a string-level card that dims a little; House B dims only the shaded tiles. Text: "ผลจริงขึ้นกับการต่อแผง Bypass Diode
และ MPPT". No percentage advantage on screen unless the owner approves a validated model (D4).

## 9. Assets reused

`modern-thai-house`, `energy-cutaway-house`, `SolarPanel`, `WallInverter` (central inverter), battery stack,
appliances, Sunny (face B), Ton, `midday-sun` / `golden-hour`, `CanopyTree`, V3 energy flows + Thai labels,
`world-tag`, `power-cards`, `compare-cards`, `SceneCover`, branded outro.

## 10. New reusable components

Built for Stage 1 (prototype, opt-in, unapproved): `Microinverter` + `RoofPanel` (lift-to-reveal) in
`src/engine/equipment/InverterProps.tsx`; `microinverters` / `revealPanel` / `backdrop` options on
`ModernSolarHouse`; `pvCols` / `microinverters` / `revealPanel` / `centralInverter` on `CutawayHouse`; the two twin
environments. Stage 2: module-level PV model, per-house simulation + flows, conceptual series links, rooftop AC trunk,
moving tree shadow, module shade tiles, MPPT grouping, system / module monitoring cards, comparison + roof-condition +
decision cards, technician harness prop (safety), new camera presets above.

## 11–12. Reference frames + covers

`scripts/episodes/build-ep008-reference.mjs` → `src/episodes/review/ep008-reference{,-16x9}.json` and
`ep008-cover-scenes.json`; stills plans in `renders/ep008-reference/` (images git-ignored). Opening frames f1 aerial,
f2 roofs + hook, f3 twin cutaway (+ 16:9 w1–w3). Covers (SceneCover 9:16, official logo):
A "String Inverter กับ Microinverter ต่างกันอย่างไร?" (two houses, Sunny pointing) · B "แผงโดนเงาบัง อินเวอร์เตอร์ไหน
รับมือได้ดีกว่า?" (trees beside both roofs) · C "โซลาร์เหมือนกัน ทำไมอินเวอร์เตอร์ต่างกัน?" (twin cutaway, lifted panel).

Known Stage 1 limits: no flows in the twin environments yet; the garage inverter is out of view at the f3 angle
(Stage 2 `roof-to-inverter` shot); cover B's tree shadows are not yet on the panels (Stage 2 moving shadow).

## 13–14. Estimates

- Duration ≈ 126 s speech + holds ≈ 130–138 s + 8 s outro.
- Voice: 24 lines, 1,496 billable characters (dry run will confirm). Suggested samples: ton-o1, sunny-03, narr-05,
  sunny-04 (pronunciation-heavy terms) ≈ 360 characters.
- Render (EP007 measured): 9:16 draft ≈ 8–9 min on 4 machines; final ≈ 45 min; 16:9 draft ≈ 8 min; final ≈ 40–70 min.
  Twin houses double the geometry: expect +10–25 % render time (measured on the first draft).

## 15. Decisions for the owner (D1–D9)

- **D1** Narrative: approve the polished 24-line script (≈ 126 s) instead of the brief's longer lines.
- **D2** Pronunciation: English terms spoken in Thai transliteration (list above); captions keep English.
- **D3** Twin layout: diagonal ¾ twin view for 9:16, side by side for 16:9, single-house full-width shots for S03/S04.
- **D4** Shading: qualitative only (no % or kW difference on screen); a numeric module model only if validated in Stage 2
  and approved by you.
- **D5** Microinverter depiction: one 1-module unit per panel on screen, with Sunny's line + a caption that units may
  serve several panels.
- **D6** Battery (S07): cards only (DC-coupled hybrid "ที่รองรับ" vs AC-coupled "ที่รองรับ"), no backup claims.
- **D7** Maintenance: technician with harness + hard hat at the roof edge, no tools in hand, no DIY.
- **D8** Cover concept: A, B or C.
- **D9** Voice samples ≈ 360 characters (4 lines) after the free dry run; full narration only after you approve samples.

## 16. Owner decision + Stage 2 log (2026-12-16)

**Owner: "approve, Cover A"** — D1–D9 approved, cover concept A.

Stage 2 built (generic, opt-in; EP001–EP007 unchanged — 371/371 tests incl. their regressions):
- `src/engine/energy-flow/pv-array.ts` — simplified module-level model: cell groups + bypass diodes, global MPPT over the
  stepped curve, `string` / `optimizer` / `micro` (units may serve several modules, own AC limit), temperature,
  one illustrative efficiency; `shadowAt` + `shadeFromEllipse` turn a moving roof shadow into shading inputs.
  Rules engine: `scenario.pvArray` replaces "irradiance × rating" (central inverter still clips at `inverterRatedKw`).
- Two independent systems under one environment: electrical keyframe `systems` (`a` / `b` patches); twin cutaway cables
  prefixed `a/` / `b/` draw each house's own derived flows (house B: short DC run on the roof, AC trunk down the wall).
- `twin-solar-houses` option `roofShadow` (path) driven by environment state `shadow` 0→1 — the same path generates the
  keyframe shading, so the picture and the numbers stay in step (tested).
- Overlays (`src/components/InverterOverlays.tsx`): `module-grid` (qualitative tiles: full / reduced / bypass diode, no
  kW — D4) and `monitor-card` (labelled "ตัวอย่างหน้าจอ": system / String level vs per module).
- Builder `scripts/episodes/build-ep008.mjs` (`npx tsx`), tests `tests/ep008.test.ts` (21), stills
  `scripts/episodes/ep008-stage2-stills.mjs` → `renders/ep008-stage2/`, cover A in 9:16 / 4:5 / 16:9
  (`scripts/episodes/build-ep008-cover-scenes.mjs`, `renders/ep008-covers/`).
- Illustrative values: both houses 10 × 500 W, same sun, same 4.85 kW load (= clear-sky AC of both, so no import),
  grid-tied, export never assumed. Under the tree shadow: house A (one String, one MPPT) loses more than house B; house B's
  shaded modules still produce less. Monitoring scene uses one example underperforming module (7).
- **D7 deviation:** no approved technician model exists (`temp-engineer` must not be used), so S06b shows the access
  difference with captions ("ให้ช่างผู้ชำนาญพร้อมอุปกรณ์ความปลอดภัยเท่านั้น") and no person on the roof. A technician
  needs a separate character approval.
- Voice: free dry run 1,496 characters (= plan). Samples generated in session under D9: ton-o1, sunny-03, narr-05,
  sunny-04 = **344 characters billed** (= dry run). Remaining 20 lines = 1,152 characters, awaiting approval.
