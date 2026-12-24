# EP009 · บ้านเราควรติดโซลาร์เซลล์กี่ kW? — Stage 1 plan

`ep009-solar-sizing` · tag `Solar_Sizing` · presented 2026-12-17 · **APPROVED by the owner 2026-12-17 ("Approve Cover B": D1–D12, cover B)**. Stage 2 notes at the end.
Subtitle: เลือกขนาดระบบโซลาร์เซลล์ให้เหมาะกับการใช้ไฟ · English: How to Choose the Right Solar System Size for Your Home.
9:16 first (1080 × 1920), 16:9 second · 30 fps · Thai · target ≈ 110–140 s + branded outro.

No paid voice and no episode render happen before the owner approves this plan.

## 1 · Production readiness (checked 2026-12-17)

| Item | State |
|---|---|
| EP001–EP008 | Delivered in both formats; EP008 16:9 FINAL v01 delivered 2026-12-17 (run 49755320326) |
| House-first standard | `docs/house-first-storytelling.md`; camera moves `house-aerial`, `aerial-to-roof`, `roof-orbit`, `cutaway-reveal`, `house-zoom-out`, `house-to-characters` |
| Houses / panels | Approved `modern-thai-house`, `energy-cutaway-house`, `twin-solar-houses`, `twin-cutaway-houses`; approved solar panel model |
| Characters / voices | Sunny (face B) + Ton approved; Pat / Suwapoj / narrator clone (vault v12 `6585d57`, pinned) |
| Simulation | Rules engine (`scenario.ts`): export limit + curtailment (EP007), battery SOC (EP003/EP004), runtime (EP005), kW ↔ kWh maths (EP006), module-level PV (EP008) |
| Rendering | 4-machine parallel drafts + parallel audio, single-machine finals behind `final-approval`; encrypted delivery + in-session decryption |
| Gaps (Stage 1 prototypes built) | Panel count per house; three houses in one scene; per-house appliance switches; a 24-hour sizing / energy-balance model |

## 2 · Research (search-based, 2026-12-17 — every claim starts as `needs-human-review`)

| Topic | Finding | Source |
|---|---|---|
| Specific yield near Bangkok | Global Solar Atlas PVOUT ≈ 1,400–1,450 kWh/kWp/year ≈ **3.8–4.0 kWh/kWp/day** (Pak Kret study 1,452.6 → 3.98/day; GSA point 13°N 101°E 1,399.6 → 3.83/day). PVOUT already includes temperature and system losses. | [Global Solar Atlas](https://globalsolaratlas.info/detail?c=13%2C101%2C6&s=13%2C101) · [Pak Kret assessment](https://journals.e-palli.com/home/index.php/ajise/article/view/8726) · [World Bank Thailand PVOUT maps](https://datacatalog.worldbank.org/search/dataset/0041100/thailand-solar-irradiation-and-pv-power-potential-maps) |
| National irradiation | Thailand average daily global irradiation **18.2 MJ/m²/day ≈ 5.06 kWh/m²/day** (≈ 5 peak sun hours on a horizontal surface); 50.2 % of the country 18–19 MJ/m²/day | [EPPO / Ministry of Energy solar potential](https://eppo.go.th/images/Power/renewable-energy/19.pdf) |
| Losses / PR | PVWatts default total system losses 14 %; default DC/AC ratio 1.1; clipping small near ILR 1.2–1.25 | [NREL PVWatts docs](https://www.nrel.gov/docs/fy14osti/62641.pdf) · [NREL](https://www.nrel.gov/docs/fy22osti/82812.pdf) |
| Conflicting yield source | profileSOLAR (NASA POWER) shows 5.0–6.0 kWh/kW/day for Bangkok — far above GSA; **not used** | [profileSOLAR Bangkok](https://profilesolar.com/locations/Thailand/Bangkok/) |
| Module size | 500 Wp modules are ≈ 1.95–2.1 m × 1.13 m (≈ 2.2–2.4 m², ≈ 21–22.5 % efficiency) | [Trina Vertex N 500](https://shop.krannich-solar.com/en-au/VERTEX-N-TSM-500NEG18R.28/6656012) · [Luxen Series 5 datasheet](https://www.offgridtec.com/media/product_attachements/Luxen_Series5_490-510W_Datasheet.pdf) |
| ERC licensing | ERC notice (effective 4 Apr 2025): self-use generation below the licence threshold is **notified** to the ERC office instead of licensed; reports differ on the threshold (1,000 kVA vs 200 kVA) — no number on screen | [ERC media](https://www.erc.or.th/th/media/1307) · [Matichon](https://www.matichon.co.th/economy/news_5184557) · [Bangkokbiznews](https://www.bangkokbiznews.com/news/1251624) |
| MEA connection | Self-use generators apply online, are inspected and receive a connection certificate; installed capacity limited by the approved supply; reverse-power device above 15 % of transformer rating (MEA 10 Apr 2025, checked in EP007) | [MEA self-use generators](https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX) · [MEA people solar](https://peoplesolar.mea.or.th/) |
| PEA connection | Self-use connection requests via PPIM; 2569 household programme: surplus bought at 2.20 THB/kWh, ≤ 5 kW sold per household (news); installers being registered | [PEA PPIM](https://ppim.pea.co.th/app/v2/emr/project/parallel/DG-SELF) · [Thai PBS](https://www.thaipbs.or.th/news/content/558131) · [Thansettakij](https://www.thansettakij.com/economy/energy/669243) |
| Buyback programme | 2.20 THB/kWh; NEPC (2569) reported extending the contract from 10 to 20 years — ERC rules not yet verified; contract length conflicts across sources | [MGR Online](https://mgronline.com/business/detail/9690000091323) · [IEEFA Aug 2026](https://ieefa.org/sites/default/files/2026-08/IEEFA%20Report_Reforming%20Thailand's%20rooftop%20solar%20policy%20framework%20to%20reduce%20gas%20dependence_August%202026.pdf) |

**On screen:** only general, safe statements — the system must be designed and checked by qualified people, use
registered equipment, and be approved for connection by MEA / PEA. No thresholds, buyback rates, contract lengths,
prices or savings (savings and payback are EP010).

## 3 · Thai narrative

`scripts/episodes/ep009-lines.mjs` — **23 lines · 1,573 billable characters (incl. v4 audio tags) · ≈ 139 s** at the
measured EP008 pace (+ 8 s outro). Speech says "หน่วย" for kWh; captions show "1 หน่วย = 1 kWh" once (S02). Ton's S03
line (`ton-01`, 57 characters ≈ 5 s) can be dropped if the owner prefers ≈ 134 s.

## 4 · Storyboard (scene · camera · on screen)

| Scene | Time | Camera | Picture / overlays |
|---|---|---|---|
| A | 0–3 s | `house-aerial` along the row (9:16 stacked in depth; 16:9 side by side) | Three approved houses, 6 / 10 / 20 panels; tags 3 kWp · 5 kWp · 10 kWp. Narration at once. |
| B | 3–6 s | `aerial-to-roof` across the roofs C → A | Panel counts; hook "บ้านเราควรติดโซลาร์กี่ kW?" |
| C | 6–10 s | `cutaway-reveal` twin cutaway | House A: AC, laptop, TV on at midday · House B: only fridge + router. Tags "ใช้ไฟกลางวันมาก / กลางคืนมาก". |
| D | 10–15 s | `house-to-characters` | Sunny + Ton on the lawn. |
| S02 | ≈ 15–24 s | full house → cutaway | Ton's tablet bill card: **600 หน่วย/เดือน** → ÷ 30 → **20 หน่วย/วัน** (one value at a time); "1 หน่วย = 1 kWh"; "ดูย้อนหลังหลายเดือน" caption. |
| S03 | ≈ 24–46 s | twin cutaway, **day → night time-lapse** (midday-sun → golden-hour → evening → night) | **Main highlight:** clock 06:00 → 24:00; 24-hour graph per house: yellow PV curve + white load profile; overlap shaded = direct use; counters "ใช้ไฟโซลาร์โดยตรง" A 12.3 / B 3.7 หน่วย. Flows from the simulation. |
| S04 | ≈ 46–67 s | full house under moving sun → three houses | Net-yield card "1 kWp ≈ 4 หน่วย/วัน (ตัวอย่างสมมติ หักการสูญเสียแล้ว)"; small card "Peak Sun Hours ≠ ชั่วโมงที่มีแดด"; power curve "5 kWp ≠ 5 kW ทั้งวัน" (peak ≈ 3 kW); three counters 12 / 20 / 40 หน่วย. |
| S05 | ≈ 67–88 s | house A roof → `roof-orbit` | Calculator steps: 15 ÷ 4 = 3.75 kWp → 3,750 ÷ 500 = 7.5 → **8 แผง** → 4 kWp → ≈ 16 หน่วย/วัน; 8 panels highlight on the roof; card "ใช้โดยตรง ≈ 12 หน่วย ไม่ใช่ 15" from the simulation; "ประมาณการเบื้องต้น". |
| S06 | ≈ 88–104 s | three houses → per-house cards | Same load A, same sun, zero export, no battery: grid import 8.9 / 7.1 / 6.1 หน่วย; curtailed 0.9 / 7.1 / 26.1 หน่วย; available vs actual bars; no "best" badge. |
| S07 | ≈ 104–120 s | `roof-orbit` inspection with Sunny → driveway EV reveal → garage battery | Eight checkpoints with icons (area, direction + tilt, shade, structure, inverter/panel compatibility, service capacity, utility approval, future EV/battery); "ออกแบบและตรวจสอบโดยผู้เชี่ยวชาญ". |
| S08 | ≈ 120–139 s | golden-hour full house → `house-zoom-out` | Four summary cards; EP010 teaser; outro. |

Balance (estimated): house exterior + cutaways ≈ 42 %, equipment + flows ≈ 24 %, characters ≈ 19 %, graphics ≈ 15 %.

## 5 · Solar assumptions and calculations (engine `src/engine/energy-flow/sizing.ts`, 20 tests)

- **Method A (used):** net specific yield **4 kWh/kWp/day** — illustrative, inside the GSA range (3.8–4.0) for central
  Thailand; losses already included, so **no PR is applied**.
- **Method B (cross-check only):** 5 peak sun hours × PR 0.80 = 4.0 kWh/kWp/day. The engine refuses to mix methods.
- Daily energy: 3 / 5 / 10 kWp → **12 / 20 / 40 kWh/day**. Peak power of the illustrative clear-day curve ≈ 0.6 kW/kWp
  (a 5 kWp array peaks near 3 kW, never 5 kW all day).
- Sizing: 15 ÷ 4 = **3.75 kWp** → 3,750 ÷ 500 = 7.5 → **8 panels** → 8 × 500 = **4 kWp** → **16 kWh/day**.
- Load profiles (06:00–18:00 = day): A = 15 day + 5 night, B = 5 day + 15 night, both 20 kWh/day (hourly shapes in the engine).
- 24-hour simulation (15-min steps, direct use = min(PV, load) per step):

| Case | PV generated | Direct use | Export | Curtailed | Grid import | Self-sufficiency |
|---|---|---|---|---|---|---|
| A · 4 kWp · export allowed | 16.0 | 12.3 | 3.7 | 0 | 7.7 | 62 % |
| B · 4 kWp · export allowed | 16.0 | 3.7 | 12.3 | 0 | 16.3 | 18 % |
| A · 3 kWp · zero export | 11.1 (of 12.0) | 11.1 | 0 | 0.9 | 8.9 | 56 % |
| A · 5 kWp · zero export | 12.9 (of 20.0) | 12.9 | 0 | 7.1 | 7.1 | 65 % |
| A · 10 kWp · zero export | 13.9 (of 40.0) | 13.9 | 0 | 26.1 | 6.1 | 70 % |

Ratios: self-consumption = (direct + battery charge) ÷ PV generated; self-sufficiency = (direct + battery discharge) ÷
load. Under zero export self-consumption is 100 % by definition, so S06 shows "available vs actually generated" instead.

## 6 · Assets

**Reused (unchanged):** modern-thai-house, energy-cutaway-house (+ twin layouts), Sunny, Ton, solar panel, inverters,
battery stack, EV + EV charger, utility meter, appliances, clock badge, power/energy cards, V3 flows, lighting
presets (midday-sun, golden-hour, evening, night, cloud-cover), camera presets, export-limit engine, SceneCover.

**New (Stage 1 prototypes, opt-in, defaults unchanged for EP001–EP008):** `triple-solar-houses` environment;
`ModernSolarHouse` option `pvPanels` (6 / 8 / 10 / 20 via `solarHouseRacks`: upper roof, lower roof, garage roof);
`CutawayHouse` option `switches` (per-house appliance switches); `sizing.ts` engine.

**Stage 2 components:** monthly bill card, 24-hour load + PV graph with overlap shading (day/night clock sync), sizing
calculator steps, panel-count highlight on the roof, three-system comparison cards (available / actual / import /
curtailed), roof checklist icons, summary cards. All values from `sizing.ts`.

## 7 · Frames and covers

`node scripts/episodes/build-ep009-reference.mjs` → `renders/ep009-reference/` (opening 9:16 + 16:9, cover sources).
Covers composed with `SceneCover9x16` → `renders/ep009-covers/` (A three houses · B day/night split · C Sunny's guide).

Roof plausibility: 20 real 500 Wp modules need ≈ 45–48 m² plus row spacing; the house offers ≈ 30 m² (upper roof) +
12 m² (lower roof) + 28 m² (garage roof). The model's panels are slightly smaller than real 500 Wp modules (stylised).

## 8 · Estimates

- Duration ≈ 139 s + 8 s outro (≈ 134 s without `ton-01`).
- Voice: samples ≈ 323 credits (narr-o1, sunny-03, sunny-04, sunny-05: กิโลวัตต์พีก, numbers, ซีโร่เอ็กซ์ปอร์ต); remaining
  ≈ 1,250; total ≈ 1,573 (exact count from the free dry run in Stage 2).
- Render: 9:16 draft ≈ 8–10 min (4 machines); 9:16 final ≈ 50–65 min; 16:9 final ≈ 60–80 min (three houses ≈ +10–20 %
  over EP008).

## 9 · Decisions for the owner

| ID | Decision | Proposal |
|---|---|---|
| D1 | Narrative | 23 lines, 1,573 characters, ≈ 139 s (option: drop ton-01 → ≈ 134 s) |
| D2 | Pronunciation | กิโลวัตต์พีก · "หน่วย" for kWh (1 หน่วย = 1 kWh on screen; กิโลวัตต์ชั่วโมง not voiced) · ซีโร่เอ็กซ์ปอร์ต · Peak Sun Hours on a caption card only (voiced line optional, ≈ +90 characters) |
| D3 | Yield | 4 kWh/kWp/day net (Method A), labelled "ตัวอย่างสมมติ ไม่ใช่ค่าการผลิตที่รับประกัน" |
| D4 | Load profiles | 15/5 vs 5/15 kWh, day = 06:00–18:00, illustrative hourly shapes |
| D5 | S03 array | Same 4 kWp for both houses (links to the S05 result) |
| D6 | S06 case | Zero export, no battery, same load A (the brief's Sunny line); alternative: export allowed |
| D7 | House C roof | 20 panels on three roof surfaces of the same approved house |
| D8 | S07 | Approved EV on the driveway + battery stack in the garage; no wiring shown |
| D9 | Regulatory wording | General only (design by qualified people, registered equipment, MEA/PEA approval); no thresholds or rates |
| D10 | Cover | A, B or C |
| D11 | Voice samples | 4 lines ≈ 323 credits after the free dry run |
| D12 | Highlight | Optional 30–45 s cut of S03 (day vs night) — proposal only, not rendered |

## Stage 2 (2026-12-17)

- **Overlays (generic, opt-in):** `day-profile` — a 24 h PV curve against hourly load bars; direct use = min(PV, load)
  is filled; the cursor follows the overlay `countdown` clock; `showLoad: false` shows PV only. `sizing-compare` — several
  array sizes under the same load and sun: available, actual, curtailed and imported energy per day.
  Both use `src/components/SolarSizingOverlays.tsx` and the `sizing` field; every number comes from `sizing.ts`.
- **Per-house states:** `houseState` lets twin layouts switch appliances per house (`a:tv`, `b:ac-bedroom`).
  Unprefixed keys stay shared, so EP008 is unchanged.
- **Episode:** `scripts/episodes/build-ep009.mjs`, 11 scenes, 23 lines.
  - S03 runs 06:00 → 23:59 at 24 frames per simulated hour. The clock badge, both graphs, the hourly electrical
    keyframes, the per-house appliances and the lighting all follow it.
  - Same 4 kWp on both houses: direct use A ≈ 12.3 kWh vs B ≈ 3.7 kWh.
  - S06 zero export, 3 / 5 / 10 kWp:
    - import 8.86 / 7.09 / 6.07 kWh
    - curtailed 0.86 / 7.09 / 26.07 kWh
- **Tests:** `tests/ep009.test.ts` (22) + `tests/ep009-sizing.test.ts` (20).
- **Voice samples (D11):** narr-o1, sunny-03, sunny-04, sunny-05. Dry run 323 characters = billed 323.
  The owner listens before the remaining 19 lines.
