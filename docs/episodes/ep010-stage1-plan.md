# EP010 · ติดโซลาร์เซลล์ กี่ปีถึงจะคืนทุน? — Stage 1 plan

`ep010-solar-savings-payback` · tag `Solar_Savings_Payback` · presented 2026-12-22 · **Stage 1 APPROVED 2026-12-22 ("Approve Cover C": D1–D14 as proposed, cover C)**.

| | |
|---|---|
| Subtitle | คำนวณการประหยัดค่าไฟและความคุ้มค่าของระบบโซลาร์เซลล์ |
| English | Solar Savings, Return on Investment and Payback Period |
| Format | 9:16 first (1080 × 1920), 16:9 second · 30 fps · Thai |
| Length | 110–140 s + branded outro · house-first · continues EP009 |

No paid voice and no episode render happen before the owner approves this plan.

## 1 · Production readiness (checked 2026-12-22)

| Item | State |
|---|---|
| EP001–EP009 | Delivered in both formats. EP009 covers, thumbnails and social copy approved 2026-12-18 (vault v14 `f4c935e`, pinned) |
| Repository | Branch `claude/sleepy-hamilton-8kxdx4` clean and in sync. Tests 33 files / 416 passing before EP010 |
| Houses / panels | Approved `modern-thai-house` (`pvPanels` 10 = 5 kWp), `energy-cutaway-house`, `twin-solar-houses`, `triple-solar-houses` |
| Characters / voices | Sunny (face B) and Ton approved. Pat / Suwapoj / narrator clone in the vault |
| Simulation | Rules engine with export limit + curtailment (EP007), sizing + 24 h balance (EP009), kW ↔ kWh maths (EP006) |
| New in Stage 1 | Finance engine `src/engine/energy-flow/finance.ts` (Mode A + Mode B, 18 tests) |
| New prototypes (opt-in) | `pvPanels: 0` (the same house before solar); `pvPanels` passed through on `twin-solar-houses` |

## 2 · Research (search-based, 2026-12-22 — every claim starts as `needs-human-review`)

| Topic | Finding | Source (checked 2026-12-22) |
|---|---|---|
| Residential tariff from the Sept 2026 bill | ERC resolution of 5 Aug 2026; public-lighting cost removed from residential bills | [PEA news 11 Sep 2026](https://www.pea.co.th/news/corporate-news/2412) · [Thairath](https://www.thairath.co.th/news/local/2959562) |
| Rate 1.1.2 (households using > 150 kWh/month) | Units 1–200 **3.0000** · 201–400 **4.1584** · 401+ **4.3583** THB/kWh. Excludes service charge, Ft and VAT (verbatim on the PEA page) | [PEA news 11 Sep 2026](https://www.pea.co.th/news/corporate-news/2412) |
| Rate 1.1.1 (≤ 150 kWh/month) | 1–15: 2.3488 · 16–25: 2.9882 · 26–200: 3.0000 · 201–400: 4.1584 · 401+: 4.3583 | same |
| Ft | **16.23 satang/kWh** for Sep–Dec 2026 billing (ERC, 22 Jul 2026); Jan–Apr 2026 was 9.72 | [ERC Ft documents](https://www.erc.or.th/th/document-ft/) · [Springnews](https://www.springnews.co.th/news/hot-issue/864306) · [Kaohoon](https://www.kaohoon.com/news/local/848885) |
| Average retail price | ≈ 3.86 THB/kWh all categories after the restructure (excl. VAT) — an average, NOT a household's marginal rate | [PRD](https://www.prd.go.th/th/content/category/detail/id/33/iid/522305) |
| Service charge | 24.62 THB/month — **third-party figure only**; not found on the PEA page → needs verification | [thaiutility](https://thaiutility.com/en/electricity-bill-calculator/) · [capsolar](https://capsolar.co.th/en/knowledge/electricity-price-per-unit-thailand-2569) |
| TOU (MEA 1.3.2, < 12 kV) | On-peak 5.7982 · off-peak 2.6369 THB/kWh. On-peak = Mon–Fri 09:00–22:00. Service charge 24.62 (older documents show 38.22) | [MEA residential rates](https://www.mea.or.th/our-services/service-rates/other/D5xEaEwgU) · [ERC tariff](https://www.erc.or.th/th/tariff/1288) |
| VAT | 7 % on the bill | standard; in all bill guides |
| Export compensation | People's Solar 2569: 2.20 THB/kWh for surplus, 10 years, ≤ 5 kW per meter, 500 MW total, applications 1 Jul 2026 – 30 Nov 2027. Requires enrolment. Without it, export earns nothing (Zero Export) | [MGR Online](https://mgronline.com/business/detail/9690000061688) · [Thai PBS](https://www.thaipbs.or.th/news/content/507644) · [Thairath](https://www.thairath.co.th/news/politic/2944128) |
| Installation cost | 5 kWp: ≈ 130,000–215,000 THB reported (Thai PBS survey 130–135k for 5.3–5.9 kW; Krungsri 120–200k; Thairath 160–215k). **฿150,000 sits inside the range** | [Thai PBS](https://policywatch.thaipbs.or.th/article/economy-310) · [Krungsri](https://www.krungsri.com/th/krungsri-the-coach/loan/mortgages/solar-cell-reduce-electricity-bills) · [Thairath](https://www.thairath.co.th/money/personal_finance/financial_planning/2924771) |
| Tax / subsidy | 2569 personal income tax deduction for equipment + installation up to 200,000 THB (news). **Not used** in EP010 | [Thai PBS](https://policywatch.thaipbs.or.th/article/economy-310) |
| Degradation | NREL: median ≈ 0.5 %/yr (≈ 2,000 measured rates); warranties ≈ 80 % after 20–25 years; hot climates degrade faster | [NREL PV lifetime](https://www.nrel.gov/pv/lifetime.html) · [NREL 81172](https://www.nrel.gov/docs/fy22osti/81172.pdf) |
| Yield | 4 kWh/kWp/day net, inside the Global Solar Atlas range 3.8–4.0 for central Thailand (EP009 research). PVWatts default system losses 14 % | [Global Solar Atlas](https://globalsolaratlas.info/detail?c=13%2C101%2C6&s=13%2C101) · [NREL PVWatts](https://www.nrel.gov/docs/fy14osti/62641.pdf) |
| Inverter replacement | Commonly planned once in a 25-year life. **No verified Thai price found** — the plan uses an illustrative ฿30,000 in Mode B only | — (needs owner input) |
| DEDE | No DEDE page was reachable this session. DEDE solar data is covered via EPPO/Ministry of Energy (EP009) | [EPPO solar potential](https://eppo.go.th/images/Power/renewable-energy/19.pdf) |

**Validation of the brief's ฿4.50/kWh (illustrative avoided rate).** Marginal cost of one kWh on the Sep 2026 rate
1.1.2 (block + Ft 0.1623, × 1.07 VAT):

| Usage block | Marginal cost |
|---|---|
| Units 1–200 | ≈ 3.38 THB |
| Units 201–400 | ≈ 4.62 THB |
| Units 401+ | ≈ 4.84 THB |

So ฿4.50 is a fair, slightly conservative value for a home using 400–600 kWh/month. For a small home (≤ 200 kWh/month)
the avoided rate is only ≈ ฿3.38, and the payback is longer. On screen it is always labelled
"อัตราค่าไฟที่ลดได้ (ตัวอย่างสมมติ)". It is never presented as the official tariff.

**On screen:** no utility rate, Ft value, buyback rate, contract length, subsidy or tax figure. Export revenue = 0
(Zero Export). "ค่าไฟไม่ได้หายไปทั้งหมด" — the remaining energy, the service charge and VAT stay.

## 3 · Thai narrative

`scripts/episodes/ep010-lines.mjs` — **21 lines · 1,509 billable characters (incl. v4 audio tags) · ≈ 139 s** at the
measured EP009 pace (1,492 spoken characters → 143.2 s), plus 8 s outro.

| Scene | Line | Caption |
|---|---|---|
| A | narr-o1 | บ้านหลังนี้ติดโซลาร์ 5 kWp ต้นทุนการติดตั้ง 150,000 บาท |
| B | narr-o2 | แล้วกี่ปี ถึงจะคืนทุน? |
| C | ton-o1 | ติดแล้ว ค่าไฟจะหายไปเลยไหม? |
| D | sunny-o1 | ไม่หายทั้งหมดครับ! ประหยัดเท่าไร ขึ้นกับไฟโซลาร์ที่เราใช้ได้จริง |
| S02 | narr-01 | ตัวอย่างนี้ 5 kWp ผลิตได้ราววันละ 20 หน่วย (kWh) |
| S02 | sunny-01 | บ้านนี้ใช้ได้จริง 70% คือ 14 หน่วยต่อวันครับ |
| S02 | narr-02 | อีก 6 หน่วย ถ้าเป็น Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง *(voice adds: ไม่ได้ผลิตออกมาแล้วทิ้ง)* |
| S03 | ton-01 | แล้วประหยัดได้เท่าไรครับ? |
| S03 | sunny-02 | สมมติค่าไฟที่ลดได้หน่วยละ 4.50 บาท 14 หน่วย = วันละ 63 บาทครับ |
| S03 | narr-03 | ปีละ 22,995 บาท เฉลี่ยเดือนละราว 1,916 บาท |
| S04 | narr-04 | บ้านใช้ไฟเดือนละ 600 หน่วย โซลาร์แทนได้ 420 ยังต้องซื้ออีก 180 หน่วย |
| S04 | sunny-03 | คิดเฉพาะค่าพลังงาน 2,700 เหลือ 810 บาท ประหยัด 1,890 บาทครับ |
| S05 | narr-05 | หักค่าดูแลปีละ 1,500 บาท เหลือประหยัดสุทธิปีละ 21,495 บาท |
| S05 | sunny-04 | 150,000 ÷ 21,495 ≈ 7 ปี นี่คือระยะเวลาคืนทุนครับ |
| S06 | narr-06 | สามบ้าน ระบบ ราคา และแดดเท่ากัน แต่ใช้ไฟโซลาร์ได้จริง 40%, 70% และ 100% |
| S06 | sunny-05 | ระยะเวลาคืนทุนจึงต่างกัน ราว 13, 7 และ 5 ปีครับ |
| S07 | ton-03 | ถ้าเพิ่มแบตเตอรี่ จะคืนทุนเร็วขึ้นไหม? |
| S07 | sunny-06 | ไม่เสมอไปครับ แบตเตอรี่มีต้นทุนเพิ่ม ต้องคำนวณแยกให้ดี |
| S07 | narr-08 | ตัวเลขจริงยังขึ้นกับอัตราค่าไฟ ค่า Ft การเสื่อมของแผง และค่าเปลี่ยนอุปกรณ์ |
| S08 | sunny-07 | ผลตอบแทนจากการลงทุน ต้องดูทั้งต้นทุน ไฟที่ใช้ได้จริง และค่าใช้จ่ายตลอดอายุครับ |
| S08 | narr-09 | ตอนหน้า แผงโซลาร์มีกี่แบบ เลือกอย่างไรดี? ติดตามครับ |

Options:
- Ton's S06 reaction "ใช้ไฟตอนมีแดดได้มาก ก็คืนทุนเร็วขึ้น!" (+48 characters, ≈ +4 s) was cut to stay under 140 s.
- Dropping `ton-01` saves ≈ 3 s.

## 4 · Storyboard (scene · camera · on screen)

| Scene | Time | Camera | Picture / overlays |
|---|---|---|---|
| A | 0–3 s | `house-aerial` | Approved house, 10 panels; tag "5 kWp · 10 แผง". Narration at once. *(frame 1)* |
| B | 3–6 s | `aerial-to-roof` → `roof-orbit` | Hook "ลงทุน 150,000 บาท กี่ปีคืนทุน?" over the roof. *(frame 2)* |
| C | 6–10 s | `cutaway-reveal` | Live V3 flows; tags "ผลิตได้ ≈ 20 หน่วย/วัน", "ใช้ได้จริง 14 หน่วย", "Zero Export: ลดกำลังผลิต" at the inverter. *(frame 3)* |
| D | 10–15 s | `house-to-characters` | Sunny + Ton on the lawn. |
| S02 | ≈ 15–37 s | cutaway, midday | Bar: available 20 vs used 14. The 6 kWh segment is labelled **"กำลังผลิตที่ถูกจำกัด"** (dashed, grey), never "ไฟที่ทิ้ง". The inverter display shows reduced output (EP007 `exportLimitKw` = 0). Flows from the rules engine. |
| S03 | ≈ 37–55 s | utility meter pillar (EP006) | Calculator card: 14 × 4.50 = **฿63/วัน** → × 365 = **฿22,995/ปี** → ÷ 12 = **฿1,916.25/เดือน**, one value at a time. Tag "อัตราที่ลดได้ (ตัวอย่างสมมติ)". |
| S04 | ≈ 55–73 s | `twin-solar-houses`: house A without panels, house B with 5 kWp | Two bill cards on 600 หน่วย/30 วัน: 600 × 4.50 = ฿2,700 vs 180 × 4.50 = ฿810, saving ฿1,890. Note "คิดเฉพาะค่าพลังงาน (ไม่รวมค่าบริการ Ft และ VAT)". |
| S05 | ≈ 73–91 s | full house → `house-zoom-out` | Payback timeline 0–25 years. A cumulative cash-flow bar starts at −฿150,000 and rises ฿21,495/yr (net). The crossing is marked **≈ 7 ปี** (6.98). Caption "ตัวอย่างอย่างง่าย: ประหยัดเท่ากันทุกปี". |
| S06 | ≈ 91–110 s | `triple-solar-houses`, all 10 panels; **day → night time-lapse** (midday → golden hour → night) | **Highlight.** Same system, cost and sun. Cards per house: use/day 8 / 14 / 20, net/yr ฿11,640 / ฿21,495 / ฿31,350, payback **12.9 / 7.0 / 4.8 ปี**. House C is labelled "กรณีอุดมคติ". Window lights follow daytime vs evening use. No "best" badge. |
| S07 | ≈ 110–127 s | garage battery (approved stack), then cutaway | Card "แบตเตอรี่ ≠ คืนทุนเร็วขึ้นเสมอ": extra cost, round-trip losses, replacement. **No battery numbers** (D7). Factors chips: tariff · Ft · degradation · replacement · export conditions. |
| S08 | ≈ 127–139 s | golden-hour full house → `house-zoom-out` | Four summary cards: ต้นทุนการติดตั้ง / ปริมาณไฟที่นำมาใช้ได้จริง / ค่าไฟที่ประหยัดได้ / ค่าใช้จ่ายตลอดอายุการใช้งาน. EP011 teaser (solar panel technologies). Outro. |

Balance (estimated): house exterior + cutaways ≈ 42 %, equipment + flows ≈ 22 %, characters ≈ 18 %, graphics ≈ 18 %.

## 5 · Financial assumptions (Mode A, used in the episode)

| Item | Value | Status |
|---|---|---|
| Array | 5 kWp = 10 × 500 Wp | approved house model (`pvPanels: 10`) |
| Net yield | 4 kWh/kWp/day → 20 kWh/day, 7,300 kWh/yr | illustrative, inside the GSA range (EP009) |
| Installed cost | ฿150,000 | illustrative, inside the reported 130–215k range |
| System | grid-tied, no battery, Zero Export, export revenue 0 | brief |
| Avoided rate | ฿4.50/kWh | illustrative; validated against the Sep 2026 tariff (§ 2) |
| Maintenance | ฿1,500/yr | illustrative (cleaning + inspection) |
| Utilisation | 70 % (S06: 40 / 70 / 100 %) | illustrative; 100 % = idealised |
| Degradation / escalation / replacements / discounting | **not in Mode A** (stated on screen as a simplification) | Mode B only |

## 6 · Savings calculations (finance engine, `tests/ep010-finance.test.ts`)

| Step | Value |
|---|---|
| Used per day | 20 × 70 % = **14 kWh** (unused 6 kWh = curtailed potential) |
| Daily savings | 14 × 4.50 = **฿63** |
| Annual energy used | 14 × 365 = **5,110 kWh** |
| Annual gross | 5,110 × 4.50 = **฿22,995** |
| Monthly average | 22,995 ÷ 12 = **฿1,916.25** |
| Annual net | 22,995 − 1,500 = **฿21,495** |
| Payback | gross 150,000 ÷ 22,995 = **6.52 yr**; net 150,000 ÷ 21,495 = **6.98 yr ≈ 7 years** |
| S04 (energy charge only) | 600 kWh → 420 replaced (14 × 30), 180 remain; ฿2,700 → ฿810, saving **฿1,890** |
| S04 cross-check, full tariff (Mode B) | 600 kWh bill on rate 1.1.2 Sep 2026 with Ft, service charge and VAT: ฿2,595.11 → ฿635.40, saving ฿1,959.71 (≈ ฿4.67 per avoided kWh). Plan only, not on screen |

## 7 · Three-house payback comparison (S06)

Same 5 kWp system, ฿150,000 cost and 20 kWh/day sun for all three houses.

| House | Utilisation | Use/day | Gross/yr | Net/yr | Payback |
|---|---|---|---|---|---|
| A | 40 % | 8 kWh | ฿13,140 | ฿11,640 | **12.89 yr** |
| B | 70 % | 14 kWh | ฿22,995 | ฿21,495 | **6.98 yr** |
| C | 100 % (idealised) | 20 kWh | ฿32,850 | ฿31,350 | **4.78 yr** |

**Mode B (calculator and plan only).** Illustrative settings:
- 25 years
- degradation 0.5 %/yr
- 0 % price escalation
- 5 % discount rate
- inverter replacement in year 12, ฿30,000

| Case | Simple payback | Discounted payback | NPV at 5 % | IRR |
|---|---|---|---|---|
| House B | 7.1 yr | 9.0 yr | ≈ +฿121,000 | ≈ 12.5 % |
| House A | 16.1 yr | not reached in 25 yr | ≈ −฿11,000 | — |

House B's ROI over 25 years is 216 %. A low-utilisation home can fail to recover its cost once real-world factors are
included. This is why the episode never promises a payback.

## 8 · Calculator (dashboard)

An interactive savings and payback calculator is in the EP010 section of the Episode Production Dashboard. It runs the
same Mode A formulas.

- **Inputs:** kWp, yield, utilisation, avoided rate, cost, maintenance, export kWh and rate.
- **Mode B toggles:** degradation, escalation, discount rate, years, replacement.
- **Outputs:**
  - daily, monthly and annual savings
  - simple and discounted payback
  - NPV and ROI
  - a cumulative cash-flow chart
  - "ยังไม่คืนทุน" when payback is not reached

## 9 · Assets

**Reused (unchanged):**
- `modern-thai-house`, `energy-cutaway-house`, `twin-solar-houses`, `triple-solar-houses`
- Sunny, Ton
- solar panel, inverter, battery stack, utility meter, appliances
- V3 flows; EP007 export limit + curtailment
- clock badge (S06 time-lapse); EP006 `bill-card` / `energy-counter`; EP009 `sizing-compare` layout
- lighting presets (midday-sun, golden-hour, evening, night); camera moves; SceneCover

**New (generic, opt-in, defaults unchanged for EP001–EP009):**
- `finance.ts`:
  - Mode A: `simpleSavings`, `compareUtilisation`, `energyOnlyBill`
  - Mode B: `monthlyBill` (progressive / TOU, Ft, service charge, VAT), `billBeforeAfter`, `cashFlow` (degradation,
    escalation, maintenance, replacements, discounting, NPV, ROI, IRR, payback not reached), `loanSchedule` (kept
    separate)
- `pvPanels: 0` (same house before solar); `pvPanels` on `twin-solar-houses`

**Stage 2 components (all values from `finance.ts`):**
- `savings-calc` overlay (step-by-step multiplication card)
- `payback-timeline` (cumulative cash flow vs years, crossing marker)
- `bill-compare` (before / after, simplification note)
- `payback-compare` (three houses)
- `available-vs-used` bar with the curtailed segment
- summary cards

## 10 · Frames and covers

`node scripts/episodes/build-ep010-reference.mjs` → `renders/ep010-reference/`:
- three house-first opening frames (aerial · roof + hook · cutaway)
- cover sources

Covers are composed with `SceneCover9x16` → `renders/ep010-covers/`:

| Cover | Headline | Picture |
|---|---|---|
| A · investment payback | ติดโซลาร์ กี่ปีคืนทุน? | Golden-hour house, Sunny inset, callout "ลงทุน ฿150,000 · ประหยัด ≈ ฿1,916/เดือน*" |
| B · before / after bill | ค่าไฟ ฿2,700 เหลือ ฿810? | Same house without / with 5 kWp, energy-charge-only note |
| C · three houses | โซลาร์เหมือนกัน ทำไมคืนทุนไม่เท่ากัน? | Three identical houses, 40 / 70 / 100 %, callout "คืนทุน ≈ 13 · 7 · 5 ปี (ตัวอย่าง)" |

The chosen cover is then recomposed for 4:5 and 16:9.

## 11 · Estimates

- **Duration:** ≈ 139 s + 8 s outro.
- **Voice credits:**
  - samples ≈ 523 credits: narr-o1 (กิโลวัตต์พีก, ต้นทุนการติดตั้ง), narr-01 (กิโลวัตต์ชั่วโมง), narr-02 (ซีโร่เอ็กซ์ปอร์ต),
    sunny-04 (ระยะเวลาคืนทุน, large numbers), narr-08 (ค่าไฟฟ้าผันแปร), sunny-07 (ผลตอบแทนจากการลงทุน)
  - remaining ≈ 986
  - total ≈ 1,509 (exact count from the free dry run in Stage 2)
- **Render times:**
  - 9:16 draft ≈ 8–10 min (4 machines)
  - 9:16 final ≈ 50–60 min
  - 16:9 final ≈ 70–80 min (three-house time-lapse similar to EP009)

## 12 · Decisions for the owner

| ID | Decision | Proposal |
|---|---|---|
| D1 | Narrative | 21 lines, 1,509 characters, ≈ 139 s (Ton's S06 reaction cut; option: drop ton-01 → ≈ 136 s) |
| D2 | Avoided rate | ฿4.50/kWh labelled "ตัวอย่างสมมติ"; no official tariff on screen |
| D3 | Curtailment wording | "กำลังผลิตที่ถูกจำกัด / อินเวอร์เตอร์ลดกำลังผลิต" — never "ไฟที่ทิ้ง" |
| D4 | S04 | Energy-charge-only bill (฿2,700 → ฿810) with the note; full-tariff check stays in the plan |
| D5 | S05 | Simple payback ≈ 7 years with the caption "ประหยัดเท่ากันทุกปี (ตัวอย่างอย่างง่าย)" |
| D6 | S06 | 40 / 70 / 100 % on three identical houses, day → night time-lapse; C labelled "กรณีอุดมคติ"; rounded 13 / 7 / 5 years spoken, 12.9 / 7.0 / 4.8 on cards |
| D7 | S07 battery | Qualitative only (no battery numbers) |
| D8 | Real-world factors | Spoken in narr-08; Mode B results (degradation, inverter replacement, NPV) stay off screen |
| D9 | Export | Zero Export, revenue 0; the People's Solar 2.20 THB buyback is not mentioned on screen |
| D10 | Pronunciation | กิโลวัตต์พีก · "หน่วย" for kWh (กิโลวัตต์ชั่วโมง voiced once in narr-01) · ระยะเวลาคืนทุน · ต้นทุนการติดตั้ง · ค่าไฟฟ้าผันแปร (spoken for Ft; caption "ค่า Ft") · ผลตอบแทนจากการลงทุน · ซีโร่เอ็กซ์ปอร์ต |
| D11 | Cover | A, B or C (then 4:5 / 9:16 / 16:9) |
| D12 | Voice samples | 6 lines ≈ 523 credits after the free dry run |
| D13 | Calculator | Dashboard calculator, Mode A default with Mode B toggles (illustrative Mode B defaults: 0.5 %/yr, 5 %, inverter ฿30,000 in year 12) |
| D14 | Highlight | Optional 30–45 s cut of S06 (three houses, three payback periods) — proposal only, not rendered |

## 13 · Stage 2 (built 2026-12-22)

- Generic overlays (`src/components/FinanceOverlays.tsx`, schema fields `finance` + `financeRows`): `use-bar`,
  `savings-calc`, `bill-compare`, `payback-timeline`, `payback-compare`. They receive only the inputs and compute every
  value with `finance.ts`.
- Opt-in per-house state on `triple-solar-houses` (`"<house>:lights"`, as on the twin layouts).
- Builder `scripts/episodes/build-ep010.mjs` (run with `npx tsx`), 10 scenes; tests `tests/ep010.test.ts` (captions =
  computed values); stills `renders/ep010-stage2/` (`scripts/episodes/ep010-stage2-stills.mjs`).
- Free voice dry run: 6 samples = **523** characters; full narration = **1,509** characters (= Stage 1 estimate). No credits
  spent; paid samples wait for the owner.
- Voice samples generated 2026-12-23 after the owner approved 523: narr-o1, narr-01, narr-02, sunny-04, narr-08, sunny-07 —
  **523 characters billed (= dry run)**, sent in the conversation. Remaining 15 lines = 986 characters, awaiting approval.
- Remaining 15 lines generated 2026-12-23 after the owner approved 986: **986 characters billed (= dry run)**. All 21 lines,
  1,509 characters, 136.7 s timed (inside 110–140 s). Full dialogue-only listening copy + Thai .srt sent in the conversation.
