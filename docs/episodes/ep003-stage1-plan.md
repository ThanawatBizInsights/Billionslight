# EP003 — Stage 1: research and production plan (for owner approval)

**ระบบโซลาร์เซลล์ Hybrid ทำงานอย่างไร?** · *เก็บพลังงานจากแสงแดด ไว้ใช้ได้แม้ตอนกลางคืน*
How Does a Hybrid Solar System Work? · prepared 2026-12-01 · status: **awaiting owner approval**
(no episode data, audio or renders have been produced yet).

---

## 1. Repository and production readiness

| Area | State | Notes for EP003 |
|---|---|---|
| Characters | Sunny (face B) and Ton approved | Reused unchanged. No new characters. |
| Environments | `modern-thai-house`, `living-room`, `garage-service-area`, `energy-cutaway-house` approved | The cutaway and garage already support `system: "hybrid"`, `battery: true` (used in EP001). |
| Equipment | `hybrid-inverter`, `battery-storage` (BatteryStack, 5-LED charge display), meter, pole, DB **approved** | **No new 3D models needed.** One fix: the cutaway passes a fixed 70 % charge to the battery model; it must come from the rules engine. |
| Energy-flow standard (V3) | Approved; green battery path, direction = charge vs discharge (`links.ts`) | Already distinguishes charging (inverter → battery) and discharging (battery → inverter) on one green path. |
| Rules engine | `deriveEnergyState` handles hybrid + battery + backup and anti-islanding | **Gaps:** reserve fixed at 20 %, one shared power limit, no operating mode, no efficiency, no charge level over time (charge is a constant per keyframe). Details in §9. |
| Overlays | `energy-balance` (solar/house/grid rows), labels, title, flow labels | Needs battery rows, a battery gauge (% + kWh), a day/night + simulated-clock badge, summary cards. |
| Lighting | midday-sun, golden-hour, evening, night, power-outage approved; `cloud-cover` used in EP002 | `cloud-cover` is still marked "awaiting visual approval" (decision D4). |
| Audio | Approved cast: Sunny = Pat, Ton = Suwapoj, narrator = owner's clone; `eleven_v4`, `th` | Same identities and static gains. Paid run needs approval after a dry run (D5). |
| Cloud | `render-episode.yml` (manual), vault restore, `outro=brand`, encrypted artifacts, final-approval gate | Ready. Vault must be re-packed after the new voices are generated (new commit). |
| Outro | Owner's original 9:16 outro; 16:9 = `BrandOutroLandscape` | Appended with `outro=brand`. |

**Lessons from EP002 applied to EP003**
- Dialogue `from` values must increase in script order (EP002's first build put lines out of order) → builder enforces it and a test checks it.
- Flow labels can fall outside the 9:16 frame or behind overlay panels → plan label anchors per aspect from the start, `labels: false` on character close-ups, and check stills of every scene before the draft.
- The quality check flagged a ≥ 4 s near-static cutaway hold (S04) → keep slow camera motion (dolly/orbit) on long cutaway holds.
- Timings: draft 480p ≈ 7 min job; 1080p final ≈ 35–37 min at ≈ 1.5 fps, peak RAM ≈ 7 GB of 16 GB; concurrency 2 was enough with no out-of-memory retry.
- Artifacts containing the narrator are encrypted, so viewing needs the passphrase (or I render a review copy here).

## 2. Episode numbering (verified)

`src/episodes/episode-codes.json`: EP001 = `phase5-blackout-sunny-day` (OnGrid_Blackout), EP002 =
`ep002-ongrid-basics` (OnGrid_Basics). Neither EP003 nor any hybrid episode exists, so **EP003 is free**.
Proposed: internal ID `ep003-hybrid-basics`, code **EP003**, tag **Hybrid_Basics**, category Hybrid.
File names follow `src/cloud/naming.ts`, e.g. `BL_EP003_Hybrid_Basics_TH_9x16_DRAFT_v01.mp4`.
Topics covered so far: on-grid shutdown during an outage (EP001), on-grid normal operation, import,
export and zero export (EP002). EP003 adds storage. The outage behaviour of hybrid systems is left
for EP004, matching the teaser.

## 3. Research findings

**Method and limits.** Sources were found by web search. Two of them, the ERC article and the SolaX manual,
could not be opened in full: this session's network policy blocks `erc.or.th` and the manual's host.
The statements below are therefore kept general, and every one becomes a claim marked
`needs-human-review`, as for EP002.

| # | Finding (as used in the script) | Sources |
|---|---|---|
| F1 | In the common "self-use" mode, PV supplies the household loads first, surplus charges the battery, and only then is power exported (or curtailed if export is not allowed). When PV is not enough, the battery supplies the loads. | SolaX knowledge base (inverter working modes); SolaX X1/X3-Hybrid manuals; Sungrow and SMA manuals on self-consumption |
| F2 | The minimum charge level is a user/installer setting. Defaults differ by brand and model (10 %–50 % in the manuals found). At that level the battery stops discharging and the loads are supplied from the grid (priority loads > battery > grid). Some models instead go to standby, or charge back from the grid. | SolaX manuals ("the battery will not discharge when the SOC … reaches this value"); Schneider FAQ (reserve SOC default 50 %); SolaX Gen2/3 docs |
| F3 | Operating modes vary by manufacturer (self-use, feed-in priority, backup, time-of-use, zero export with a meter or CT), so the episode never implies every hybrid inverter behaves the same way. | Deye, SolaX, Hoymiles, Solis documentation |
| F4 | Backup power during a grid outage needs the right equipment and wiring: a backup (EPS) output, automatic grid isolation and loads on the backup circuit. Some brands need a separate backup unit (e.g. Huawei Backup Box / SmartGuard). Backup is **not** automatic just because the inverter is hybrid. | Huawei SmartGuard and LUNA2000 documentation; SolaX/Deye manuals (EPS port); already encoded in our engine (EP001) |
| F5 | Battery storage capacity is energy (kWh); charge and discharge limits are power (kW). Usable capacity is below the nominal figure; round-trip efficiency in LFP datasheets is about 89–98 % (≈ 90–95 % typical). | Battery datasheets: Pytes, BYD Battery-Box, Solwall, PVstar, LiHUB, FranklinWH (via EnergyPal), Fortress (via EnergySage) |
| F6 | Grid-connected inverters in Thailand must disconnect when the grid fails (anti-islanding), and connection is applied for with MEA (กฟน.) or PEA (กฟภ.). I found **no** MEA/PEA rule specific to home batteries. | ERC rooftop PV page; PEA PPIM connection portal; MEA myenergy portal (named in guides); vendor guides on PEA anti-islanding (secondary) |
| F7 | Thai context: batteries store daytime surplus for the evening peak, especially with TOU tariffs (reported from an ERC explanation). | Matichon (Dec 2025) and Posttoday news citing ERC; ERC article "เทรนด์การติดตั้งแบตเตอรี่คู่กับโซล่าร์ตามบ้านอยู่อาศัย" (title found, text not readable here) |

**Consequences for the script.**
- Every behaviour line says "ถ้าตั้งค่า…" (if configured) or "ขึ้นอยู่กับ…" (depends on).
- No Thai regulation, tariff, savings figure or product is named.
- Numbers are labelled as an example on screen.
- The outage question is only asked, not answered (EP004).

**References to record in the episode** (general, as in EP001 and EP002):
- `r-hybrid-modes`: manufacturers' hybrid inverter manuals on operating modes and minimum SOC (SolaX, Deye, Sungrow, SMA);
- `r-backup-config`: manufacturers' backup/EPS documentation (Huawei Backup Box/SmartGuard, SolaX EPS);
- `r-battery-datasheets`: LFP home battery datasheets (capacity in kWh, power in kW, efficiency);
- `r-iec-61727`, `r-ieee-1547`: existing interconnection standards;
- `r-thai-connection`: MEA/PEA connection portals and the ERC rooftop PV page;
- `r-bl-policy`: internal policy.

Source links are listed at the end of this document.

## 4. Refined Thai narrative (15 lines; captions shown; voice uses spoken forms)

Changes from the brief: shorter sentences for natural speech, "Hybrid"/"On-Grid" spoken as ไฮบริด/ออนกริด, and
"ถ้าตั้งค่า…" kept on every behaviour claim.
- **New line 2c (optional, D1):** one sentence that separates kWh from kW.
- **S06:** "หยุดหรือลด" ("stop or reduce") instead of "หยุดหรือจำกัด" ("stop or limit").

| Scene | Speaker | Caption (on screen) |
|---|---|---|
| S01 | Ton | ซันนี่ ถ้าตอนกลางวันโซลาร์ผลิตไฟได้มากกว่าที่เราใช้ เราเก็บไฟส่วนเกินไว้ใช้ตอนกลางคืนได้ไหม? |
| S01 | Sunny | ได้ครับ! ถ้าใช้ระบบ Hybrid ร่วมกับแบตเตอรี่ วันนี้ผมจะพาไปดูว่าระบบนี้ทำงานยังไงครับ |
| S02 | Narrator | ระบบโซลาร์เซลล์แบบ Hybrid ทำงานร่วมกันทั้งแผงโซลาร์เซลล์ แบตเตอรี่ และไฟจากการไฟฟ้า โดยมีไฮบริดอินเวอร์เตอร์คอยจัดการพลังงาน |
| S02 | Sunny | ต่างจากระบบ On-Grid ทั่วไปตรงที่ เราเพิ่มแบตเตอรี่ไว้เก็บพลังงานไว้ใช้ทีหลังได้ครับ |
| S02 | Sunny *(D1)* | ความจุแบตเตอรี่วัดเป็น kWh ส่วนกำลังชาร์จหรือจ่ายไฟ วัดเป็น kW ครับ |
| S03 | Narrator | ช่วงกลางวัน สมมติโซลาร์ผลิตไฟได้ 5 kW ขณะที่บ้านใช้ไฟเพียง 3 kW |
| S03 | Sunny | ส่วนที่เหลืออีก 2 kW ก็นำไปชาร์จแบตเตอรี่ได้ ถ้าแบตเตอรี่ยังไม่เต็ม และตั้งค่าให้ชาร์จไว้ครับ |
| S04 | Narrator | พอแสงแดดอ่อนลง โซลาร์ก็ผลิตไฟได้น้อยลง |
| S04 | Sunny | ถ้าตั้งค่าให้แบตเตอรี่ช่วยจ่ายไฟ และยังมีพลังงานพอ แบตเตอรี่ก็จะช่วยจ่ายไฟให้บ้านได้ครับ |
| S05 | Ton | ตอนกลางคืนไม่มีแดดแล้ว แต่เรายังใช้ไฟที่เก็บไว้ได้ใช่ไหม? |
| S05 | Sunny | ใช่ครับ แบตเตอรี่จะจ่ายพลังงานที่เก็บไว้ผ่านอินเวอร์เตอร์ ให้เครื่องใช้ไฟฟ้าในบ้านครับ |
| S06 | Narrator | เมื่อแบตเตอรี่ลดลงถึงระดับขั้นต่ำที่ตั้งไว้ ระบบจะหยุดหรือลดการจ่ายไฟจากแบตเตอรี่ แล้วใช้ไฟจากการไฟฟ้าแทน ถ้าไฟจากการไฟฟ้ายังใช้งานได้ตามปกติ |
| S06 | Sunny | ระบบจะเลือกใช้แหล่งพลังงานตามการตั้งค่าและการใช้งานของเราครับ |
| S07 | Ton | แล้วถ้าไฟจากการไฟฟ้าดับ ระบบ Hybrid จะยังจ่ายไฟให้บ้านได้ไหม? |
| S07 | Sunny | คำตอบขึ้นอยู่กับอุปกรณ์และการออกแบบระบบครับ ตอนหน้าเรามาหาคำตอบกัน! |

**On-screen notes (no voice):**
- S02 spec card: "ตัวอย่าง: แบตเตอรี่ 10 kWh · ชาร์จ/จ่ายสูงสุด 5 kW".
- From S03: "ตัวเลขเป็นตัวอย่างเพื่อความเข้าใจ".
- S04: "ขึ้นอยู่กับโหมดการทำงานที่ตั้งค่าไว้".
- S06: "ระดับสำรองขั้นต่ำ 20% (ตั้งค่าได้)".
- S07 cards:
  - "กลางวัน: ผลิตไฟและชาร์จแบตเตอรี่"
  - "กลางคืน: ใช้พลังงานที่เก็บไว้"
  - "พลังงานไม่พอ: ใช้ไฟจากการไฟฟ้า"
  - "ไฟสำรองตอนไฟดับ ต้องมีอุปกรณ์และการติดตั้งที่รองรับ"

**Voice estimate:** about 1,390 billable characters with line 2c (Sunny 728, narrator 422, Ton 241), or about 1,300
without it. That is about 1 % of the monthly allowance. EP002 had 1,290 characters and a 102.7 s timeline, so EP003 should
run **≈ 105–118 s plus the outro**. The real audio sets the timeline.

## 5. Visual storyboard (existing approved assets only)

| Scene | Environment / lighting | Picture |
|---|---|---|
| S01 Hook | `modern-thai-house`; midday-sun → golden-hour → evening (lighting transitions) | Ton looks up at the panels (`shade-eyes`), time-lapse to dusk, the house lights come on (`environment.states`), Ton turns to Sunny. |
| S02 Components | `energy-cutaway-house` (hybrid, battery), midday-sun | Slow dolly across the cutaway. Six equipment tags appear one by one, timed to the narrator's words: แผงโซลาร์เซลล์ · ไฮบริดอินเวอร์เตอร์ · แบตเตอรี่ · เครื่องใช้ไฟฟ้า · มิเตอร์ไฟฟ้า · ระบบไฟจากการไฟฟ้า. A spec card follows. |
| S03 Day charging | `garage-service-area` (hybrid, battery) close-ups, then cutaway; midday-sun | Orbit around the inverter and battery. The battery LEDs fill and the green pulse runs inverter → battery. Cutaway: balance panel (solar 5 / house 3 / battery charging 2 / grid 0) and battery gauge. Clock badge "กลางวัน · 10:00 → 13:00" with the charge level rising 30 % → 87 %. |
| S04 Clouds | cutaway, midday-sun → cloud-cover (D4) | Solar 5 → 1 kW. The battery pulse reverses (battery → inverter, discharging 2 kW). Clock 16:00 → 17:30, charge 87 % → 55 %. Mode note. |
| S05 Night | `living-room` night (Ton and Sunny, lamps on), then cutaway at night | Two-character shot for Ton's question. Cutaway: no PV flow (grey), battery → inverter → white loads. Badge "กลางคืน · 19:00 → 20:30", 55 % → 24 %. |
| S06 Reserve | cutaway night; close-up on battery | Gauge reaches the 20 % reserve marker, the battery line turns grey (static, **not** red: normal behaviour), the blue grid import starts (2 kW). Clock 20:40. |
| S07 Summary | `modern-thai-house` exterior night, wide | Three summary cards plus the backup note. Ton and Sunny two-shot for the teaser. Then the brand outro. |

## 6. Electrical operating states (illustrative, from the rules engine)

**System:** PV 5 kWp, hybrid inverter 5 kW, battery usable capacity **10 kWh**.
- Battery limits: minimum 20 %, maximum 100 %, charge and discharge each up to 5 kW.
- Efficiency: 95 % when charging and 95 % when discharging (≈ 90 % round trip).
- Mode: self-use. Grid connected throughout.
- Export: not permitted (zero export). Nothing is exported in any EP003 scene, but the rules and tests cover it.

| Scene | Story time | Solar | House | Battery | Grid | Charge level (start → end) | Engine check |
|---|---|---|---|---|---|---|---|
| S01 | 15:00 → 18:30 | 3 → 0 kW | 2 kW | — (not shown) | — | — | hook, no numbers |
| S02 | — | 3 kW | 2 kW | charging 1 kW | 0 | 30 % | intro |
| S03 | 10:00 → 13:00 | **5 kW** | **3 kW** | **charging 2 kW** | 0 | 30 % → **87 %** | 2 kW × 3 h × 0.95 = 5.7 kWh stored |
| S04 | 16:00 → 17:30 | **1 kW** | **3 kW** | **discharging 2 kW** | 0 | 87 % → **55 %** | 2 kW × 1.5 h ÷ 0.95 = 3.2 kWh drawn |
| S05 | 19:00 → 20:30 | **0** | **2 kW** | **discharging 2 kW** | 0 | 55 % → **24 %** | 3 kW·h ÷ 0.95 = 3.2 kWh |
| S06 | 20:30 → 21:00 | **0** | **2 kW** | discharging 2 kW → **0** at 20 % | 0 → **2 kW import** | 24 % → **20 %** (held) | at the reserve, no discharge |
| S07 | night | 0 | 2 kW | 0 | 2 kW import | 20 % | summary |

Balance in every row: solar + battery discharge + grid import = house + battery charge + grid export.
- **AC-equivalent reference.** All kW figures are AC-equivalent at the inverter. Losses are applied only to stored energy (kWh), never to the kW figures shown.
- **Story time vs screen time.** Scenes compress hours into seconds, and the clock badge shows the simulated time, so nothing implies charging in seconds. Between scenes (13:00–16:00, 17:30–19:00) the charge level is held, assuming solar roughly matches the load. This is stated in the documentation, not on screen.

## 7. New 3D models

None required. The approved hybrid inverter and battery (BatteryStack) are reused. The only visual change is
data-driven: the battery LEDs follow the engine's charge level.

## 8. Scene timeline and camera plan (≈ 105–118 s; final timing comes from the audio)

| Scene | ≈ s | Shots (existing presets; cuts on speech with `onLine`) |
|---|---|---|
| S01 | 12–14 | `establishing-wide` (house, light change) → `medium-character` Ton looking up → `two-character` |
| S02 | 18–22 | `isometric-house` cutaway + `slow-dolly-in` along the cables; tags on narration words |
| S03 | 15–17 | `orbit-around-equipment` (inverter + battery, labels off) → `interior-cutaway` wide with panel and gauge |
| S04 | 12–14 | cutaway wide with a slow push-in during the cloud transition (no static hold ≥ 4 s) |
| S05 | 13–15 | `two-character` living room at night → `equipment-close-up` battery → cutaway night |
| S06 | 14–16 | **new `follow-path` shot**: camera tracks along the battery → inverter → house cable, then `top-down-technical` with the gauge |
| S07 | 12–14 | `establishing-wide` night + summary cards → `two-character` teaser → outro |

16:9: recomposed with `formats["16:9"]` cameras and overlay `layouts`, as for EP002. The 16:9 final waits
for your approval of the 9:16 draft.

## 9. Required code changes (generic and reusable; earlier episodes unchanged)

1. **Schema (`ElectricalScenario.battery`)**, all optional, with defaults equal to today's behaviour:
   - `minSoc` (0.2), `maxSoc` (1);
   - `maxChargeKw` and `maxDischargeKw` (default `maxPowerKw`);
   - `chargeEfficiency` and `dischargeEfficiency` (0.95);
   - `mode`: `"self-use"` (default) | `"charge-only"` | `"feed-in-priority"`;
   - `exportLimitKw` for partial export limits.
   
   EP001 and EP002 keep identical states (regression test).
2. **Rules engine.** Charge and discharge are never simultaneous. There is no charging at the maximum level and no discharging at
   or below the minimum. Charge/discharge limits and the inverter limit apply. The reserve-reached state is a *normal* grey
   line, not a red warning. Export and zero export work as today, and the anti-islanding and backup rules are unchanged.
3. **Charge level over time.** A new pure function adds up battery power over **story time** (`clock` on electrical
   keyframes, interpolated across frames) with the efficiencies, and stops at the minimum and maximum. It is deterministic and
   frame-based. The builder sets each scene's starting charge from the previous scene's end, and a test checks the continuity.
4. **Overlays:**
   - `energy-balance` gains the rows `batteryCharge`, `batteryDischarge` and `batterySoc`;
   - new `battery-gauge` (%, kWh, minimum-reserve marker, charging/discharging state, one consistent design);
   - new `clock-badge` (กลางวัน/กลางคืน + simulated time);
   - new `summary-cards`.
   
   All have 9:16 and 16:9 layouts inside the safe area.
5. **Cutaway / garage.** The battery model takes its charge level from the engine instead of the fixed 0.7.
6. **Camera.** A new `follow-path` shot preset follows an environment cable route with a smooth easing and offset.
7. **Lighting.** Reuse `midday-sun → golden-hour → evening/night` transitions; check that a smooth dusk blend works on the house exterior.
8. **Episode.** `scripts/episodes/build-ep003.mjs` creates `src/episodes/ep003-hybrid-basics.episode.json`, plus the EP003 entry in `episode-codes.json`, claims and references, and the timing lock after the voices are generated.
9. **Tests:**
   - daytime solar and loads, charging and discharging, charge-level maths;
   - minimum reserve, full battery, power limits, night operation, grid import when the battery is insufficient;
   - export and zero export, the energy balance, flow direction;
   - schema, audio/subtitle sync, and EP001/EP002 regression.
10. **Docs.** Update `docs/electrical-accuracy.md`, the manifest and CLAUDE.md for the new capabilities. Add a claims-review sheet for EP003 as for EP002.

## 10. Estimated cloud rendering (GitHub Actions, public repo: 0 billed minutes)

| Output | Frames (≈ 115 s + 7.9 s outro) | Expected job time | Peak RAM | Retention |
|---|---|---|---|---|
| Draft 9:16 480p | ≈ 3,700 | ≈ 8–10 min | ≈ 6 GB | 7 days |
| Preview 9:16 720p (if needed) | ≈ 3,700 | ≈ 15–20 min | ≈ 6.5 GB | 14 days |
| Final 9:16 1080p | ≈ 3,700 | ≈ 40–45 min | ≈ 7 GB | 30 days |
| Final 16:9 1080p | ≈ 3,700 | ≈ 40–45 min | ≈ 7 GB | 30 days |

Concurrency 2, with one retry at 1 only after an out-of-memory failure. The runner limit is 150 min, well above these times.
Each delivery has one MP4, `.th.srt`, a thumbnail and a report; the media is encrypted because it contains the narrator.

## 11. Limitations and decisions for the owner

- **D1 — kWh/kW line.** Add Sunny's line 2c? About 90 characters and 4 s; it makes the kW/kWh distinction explicit. *Recommended: yes.*
- **D2 — Example battery.** 10 kWh usable, minimum 20 %, 5 kW, 95 %/95 %, self-use, zero export. All shown as an example. Approve, or give other figures.
- **D3 — Simulated clock.** Show the clock badge with charge levels over hours (table §6). *Recommended*: it avoids "charging in seconds".
- **D4 — `cloud-cover` lighting.** Approve it as a reusable preset (used in EP002 S04/S05 and EP003 S04)?
- **D5 — Paid voices (Stage 2).** About 1,390 characters (15 lines) with the approved cast. A dry run comes first, and generation waits for your approval of that run.
- **D6 — Network access for verification (optional).** `erc.or.th` and the manufacturer manual hosts are blocked here, so two sources are search-level only. Either allow those hosts for this environment, or accept the general references (claims stay `needs-human-review`).
- **D7 — New capabilities.** Charge level over time, battery gauge, clock badge, summary cards, the `follow-path` camera, and the battery LED driven by the engine. All are generic; nothing changes for EP001/EP002.
- **D8 — Marketing assets.** After the narrative and visuals are approved, I produce the 4:5, 9:16 and 16:9 covers as stills from the real 3D scenes (day/night split, house, Sunny, battery) with the headline "เก็บไฟจากแดด ไว้ใช้ตอนกลางคืนได้จริงไหม?", plus the Thai captions and hashtags. Your own thumbnail artwork, if you prefer it, goes in `public/assets/thumbnails/ep003-hybrid-basics_9x16.jpg`.
- **Known limitation.** Final 9:16 and 16:9 renders take about 40 min each and wait at the `final-approval` gate.

## Sources (found by web search, 2026-12-01)

- SolaX — inverter working modes: https://solaxpowerservice.zendesk.com/hc/en-001/articles/11119432003727-Inverter-working-mode-introduction ; https://kb.solaxpower.com/solution/detail/ff80808188eb4b9201891a3715d00284
- SolaX X1-Hybrid G4 manual: https://manuals.online/solax-power/inverter/x1-hybrid-g4-series/user-manual/1jwtd ; SolaX Gen4 modes: https://homeassistant-solax-modbus.readthedocs.io/en/latest/solax-G4-operation-modes/
- Sungrow product material (energy management): https://info-support.sungrowpower.com/product-materials/ef49ce80-425a-4a13-b805-b90bd2271866/GUID-DEFC11CF-0FE5-4677-956E-958FEF3C9A5C.html
- SMA — battery use for increased self-consumption: https://manuals.sma.de/SBSxx-10/en-US/4459049355.html
- Schneider Electric FAQ (reserve SOC): https://se.com/us/en/faqs/FAQ000266855
- Deye hybrid inverter manual SUN-5/8K-SG01LP1: https://www.deyeinverter.com/deyeinverter/2024/02/03/instructions_sun-5-8k-sg01lp1-us-eu_240203_en.pdf
- Hoymiles hybrid operation modes: https://www.hoymiles.com/resources/blog/how-hoymiles-hybrid-inverters-give-you-complete-control-explore-our-three-operation-modes/
- Solis — battery, storage and export settings: https://usservice.solisinverters.com/support/solutions/articles/73000670488-battery-energy-storage-export-power-settings-explained
- Huawei SmartGuard (whole-home backup device): https://solar.huawei.com/en/products/HUAWEI-SmartGuard/ ; LUNA2000 manual (Backup Box): https://manualslib.com/manual/2040774/Huawei-Luna2000.html?page=34
- Battery datasheets: Pytes https://victronenergy.com/live/_media/battery_compatibility:pytes_battery_datasheet.pdf ; BYD Battery-Box LVS https://bydbatterybox.com/uploads/downloads/BBOX_LVS_Datasheet_EN_V1.0_240626_L-668f94bd814fd.pdf ; Solwall https://cdn.enfsolar.com/z/pp/2026/4/464u2ph3vlf9/sw-lfp-5-eu.pdf ; LiHUB E5 https://cdn.enf.com.cn/z/pp/2023/9/wd9t351t57se/LiHUB-E5-data-sheet.pdf
- ERC rooftop PV: https://www.erc.or.th/th/rooftop-pv-system/ ; ERC article (title only): https://erc.or.th/th/energy-articles/2974
- PEA connection portal: https://ppim.pea.co.th/app/v2/emr/project/parallel/DG-SELF
- News citing ERC on solar + battery: https://www.matichon.co.th/economy/eco-report/news_5483084 ; https://www.posttoday.com/smart-city/751215
- PEA anti-islanding (secondary, vendor guide): https://capsolar.co.th/en/knowledge/solar-permit-approvals-thailand
