# EP006 — Stage 1 production plan (awaiting owner approval)

**Episode:** EP006 · `Power_vs_Energy` · proposed id `ep006-power-vs-energy`
**Thai title:** kW กับ kWh ต่างกันอย่างไร? · subtitle: เข้าใจหน่วยไฟฟ้า ก่อนเลือกติดตั้งโซลาร์เซลล์
**English:** Understanding Electrical Power and Energy
**Status:** Stage 1 (research, narrative, storyboard) presented in the Claude dashboard on 2026-12-08.
Stage 2 (engine, data, components, voice dry run) does not start until the owner approves. No paid voice, no episode render.

## Reference frames

`scripts/episodes/build-ep006-reference.mjs` → `src/episodes/review/ep006-reference.json` (8 single-shot scenes, approved
assets and today's engine/overlays only; new components are HTML mock-ups in the dashboard until Stage 2).
Render: `node scripts/render-stills.mjs renders/ep006-reference/stills-plan.json` (output git-ignored).

## Research findings (re-check each source before a claim is verified; all claims start `needs-human-review`)

1. **SI units.** Watt = joule per second (power); 1 kWh = 1 kW × 3,600 s = 3.6 MJ (energy). [BIPM SI Brochure 9th ed.](https://www.bipm.org/en/si-brochure-9) · [NIST SP 330](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication330e2008.pdf)
2. **Bill unit.** Thai utilities bill energy in หน่วย = kWh; formula units = W × hours ÷ 1,000. [Schneider Electric TH](https://www.se.com/th/en/faqs/FA381531) · [PEA tariff document](https://www.pea.co.th/sites/default/files/documents/tariff/EN_Electricity_Tariffs_May_2023.pdf)
3. **Bill structure.** Residential bill = tiered energy charge + Ft + monthly service charge + 7 % VAT; Ft is set by the ERC (กกพ.) every 4 months. MEA residential tiers were revised in 2026 (energy charge 2.35–4.36 baht/unit before Ft/service/VAT; start date reported differently by sources). → EP006 shows **no official rate**; 4.50 baht/unit is labelled "ตัวอย่างสมมติ". [ERC FAQ](https://www.erc.or.th/) · [Nation Thailand (MEA 2026)](https://www.nationthailand.com/news/policy/40071023) · [Midea TH — Ft](https://www.midea.com/th/news/what-is-ft-in-electric-bill)
4. **kWp.** Module/array rated power at Standard Test Conditions (1,000 W/m², 25 °C cell, AM1.5); real output is usually lower (heat, shading, orientation, soiling, losses) and changes through the day. [pv.de FAQ](https://content.pv.de/en/photovoltaics/faq/definitions/what-does-the-unit-kilowatt-peak-kwp-mean/) · [Enel — rated vs actual](https://www.enel.it/en-us/blog/guide/potenza-nominale-effettiva-fotovoltaico) · [Sunsynk — why panels don't reach kWp](https://sunsynk.freshdesk.com/support/solutions/articles/103000360602-why-solar-panels-aren-t-reaching-kilowatt-peak-kwp-)
5. **Thai solar yield.** Published Thai studies: ≈ 1,300–1,600 kWh/kWp/year (≈ 3.6–4.4 kWh/kWp/day); one measured 3.5 kWp rooftop averaged 3.81 kWh/kWp/day. → the brief's 24 kWh/day from 5 kWp (= 4.8 kWh/kWp/day) is above typical; recommend 20 kWh (= 4.0) — decision D2. [IEEFA Thailand rooftop 2026](https://ieefa.org/sites/default/files/2026-08/IEEFA%20Report_Reforming%20Thailand%27s%20rooftop%20solar%20policy%20framework%20to%20reduce%20gas%20dependence_August%202026.pdf) · [IEA-PVPS Thailand](https://iea-pvps.org/wp-content/uploads/2020/01/National_Survey_Report_of_PV_Power_Applications_in_Thailand_-_2015.pdf) · [IJSIT measured yield](https://ph01.tci-thaijo.org/index.php/IJSIT/article/download/268562/176134/1077861)
6. **Inverter kW / battery kWh** — rated AC output vs stored energy (EP003–EP005 sources: Huawei LUNA2000, Tesla Powerwall datasheets) — reused, no new product claim.
7. **Appliance power** varies widely by model; EP006 labels 10 / 50 / 1,000 / 3,500 W as "ค่าตัวอย่าง" (an inverter AC cycles; the 1 kW constant load is a simplification).
8. **No MEA/PEA/ERC page** was confirmed to define kWp or inverter sizing; EP006 makes no regulatory claim.

## Calculations (engine: E = Σ Pᵢ × Δtᵢ, P in kW, t in h)

| Item | Calculation | Result |
|---|---|---|
| W → kW | 10 / 50 / 1,000 / 3,500 W ÷ 1,000 | 0.01 / 0.05 / 1 / 3.5 kW (all on = 4.56 kW) |
| Constant load | 1 kW × 1 h · 1 kW × 3 h | 1 kWh · 3 kWh |
| Equal energy | 1 × 1 · 0.5 × 2 · 0.1 × 10 | 1 kWh each (graph areas equal) |
| Daily / monthly | 1 kW × 8 h · 8 × 30 | 8 kWh/day · 240 kWh/month |
| Illustrative cost | 240 × 4.50 baht (assumed) | 1,080 baht energy-only example |
| Solar day (recommended, D2) | 2 h × (0.75 + 2.5 + 3.5 + 2.5 + 0.75) kW | 1.5 + 5 + 7 + 5 + 1.5 = **20 kWh** (4.0 kWh/kWp) |
| Solar day (brief) | 2 h × (1 + 3 + 4 + 3 + 1) kW | 2 + 6 + 8 + 6 + 2 = 24 kWh (4.8 kWh/kWp) |

## Narrative (revised, 17 lines; captions = `text`, voice = `speak`)

| Scene | Line | Caption (`text`) | Spoken (`speak`, v4 tags) | Chars |
|---|---|---|---|---|
| S01 | ton-01 | ซันนี่ ทำไมแผงโซลาร์เซลล์ใช้หน่วย kW แต่แบตเตอรี่กับค่าไฟกลับใช้หน่วย kWh ล่ะ? | [curious] ซันนี่… ทำไมแผงโซลาร์เซลล์ใช้หน่วยกิโลวัตต์ แต่แบตเตอรี่กับค่าไฟ กลับใช้กิโลวัตต์ชั่วโมงล่ะ? | 102 |
| S01 | sunny-01 | สองหน่วยนี้ดูคล้ายกัน แต่ความหมายต่างกันครับ! ถ้าเข้าใจผิด อาจเลือกขนาดระบบไม่เหมาะกับบ้านได้ | [cheerful] สองหน่วยนี้ดูคล้ายกัน แต่ความหมายต่างกันครับ! ถ้าเข้าใจผิด… อาจเลือกขนาดระบบไม่เหมาะกับบ้านได้ | 105 |
| S02 | narr-01 | กิโลวัตต์ (kW) คือหน่วยกำลังไฟฟ้า บอกอัตราการใช้หรือผลิตพลังงานไฟฟ้า ณ ขณะนั้น | [warmly] กิโลวัตต์ คือหน่วยกำลังไฟฟ้า… บอกอัตราการใช้ หรือผลิตพลังงานไฟฟ้า ณ ขณะนั้น | 84 |
| S02 | sunny-02 | 1 kW เท่ากับ 1,000 W ครับ | หนึ่งกิโลวัตต์ เท่ากับหนึ่งพันวัตต์ครับ | 39 |
| S03 | narr-02 | ส่วนกิโลวัตต์ชั่วโมง (kWh) คือหน่วยพลังงานไฟฟ้า บอกว่าใช้หรือผลิตพลังงานไปเท่าไรในช่วงเวลาหนึ่ง | ส่วนกิโลวัตต์ชั่วโมง คือหน่วยพลังงานไฟฟ้า… บอกว่าใช้หรือผลิตพลังงานไปเท่าไร ในช่วงเวลาหนึ่ง | 91 |
| S03 | sunny-03 | ใช้กำลังไฟคงที่ 1 kW นาน 1 ชั่วโมง ก็ใช้พลังงาน 1 kWh ครับ เปิด 3 ชั่วโมง ก็ 3 kWh | ใช้กำลังไฟคงที่หนึ่งกิโลวัตต์ นานหนึ่งชั่วโมง ก็ใช้พลังงานหนึ่งกิโลวัตต์ชั่วโมงครับ… เปิดสามชั่วโมง ก็สามกิโลวัตต์ชั่วโมง | 121 |
| S04 | ton-02 | อ้าว! เครื่องใช้ไฟฟ้าที่กำลังไฟต่างกัน ก็ใช้พลังงานเท่ากันได้เหรอ? | [surprised] อ้าว! เครื่องใช้ไฟฟ้าที่กำลังไฟต่างกัน… ก็ใช้พลังงานเท่ากันได้เหรอ? | 79 |
| S04 | sunny-04 | ได้ครับ เพราะพลังงานไม่ได้ขึ้นอยู่กับกำลังไฟอย่างเดียว แต่ขึ้นอยู่กับเวลาที่ใช้งานด้วย | ได้ครับ! เพราะพลังงานไม่ได้ขึ้นอยู่กับกำลังไฟอย่างเดียว… แต่ขึ้นอยู่กับเวลาที่ใช้งานด้วย | 88 |
| S05 | ton-03 | ถ้าอย่างนั้น หน่วยไฟในบิลค่าไฟ ก็คือ kWh ใช่ไหม? | [curious] ถ้าอย่างนั้น… หน่วยไฟในบิลค่าไฟ ก็คือกิโลวัตต์ชั่วโมงใช่ไหม? | 70 |
| S05 | sunny-05 | ถูกต้องครับ! ไฟฟ้า 1 หน่วย เท่ากับ 1 kWh | [cheerful] ถูกต้องครับ! ไฟฟ้าหนึ่งหน่วย เท่ากับหนึ่งกิโลวัตต์ชั่วโมง | 68 |
| S05 | narr-03 | เช่น เครื่องใช้ไฟฟ้า 1 kW เปิดวันละ 8 ชั่วโมง 30 วัน ใช้ไฟ 240 หน่วย บิลจริงยังมีค่า Ft ค่าบริการ และภาษีมูลค่าเพิ่มด้วย | เช่น เครื่องใช้ไฟฟ้าหนึ่งกิโลวัตต์ เปิดวันละแปดชั่วโมง สามสิบวัน… ใช้ไฟสองร้อยสี่สิบหน่วย บิลจริงยังมีค่าเอฟที ค่าบริการ และภาษีมูลค่าเพิ่มด้วย | 143 |
| S06 | narr-04 | แผงโซลาร์บอกกำลังพิกัดเป็น kWp อินเวอร์เตอร์บอกกำลังจ่ายไฟเป็น kW แบตเตอรี่บอกความจุพลังงานเป็น kWh | ในระบบโซลาร์… แผงบอกกำลังพิกัดเป็นกิโลวัตต์พีค อินเวอร์เตอร์บอกกำลังจ่ายไฟเป็นกิโลวัตต์ แบตเตอรี่บอกความจุพลังงานเป็นกิโลวัตต์ชั่วโมง | 133 |
| S06 | sunny-06 | แต่ละตัวเลขบอกคนละเรื่อง เทียบกันตรง ๆ ไม่ได้ครับ แผง 5 kWp ไม่ได้ผลิตไฟ 5 kW ตลอดวัน | แต่ละตัวเลขบอกคนละเรื่อง… เทียบกันตรง ๆ ไม่ได้ครับ แผงห้ากิโลวัตต์พีค ไม่ได้ผลิตไฟห้ากิโลวัตต์ตลอดวัน | 101 |
| S07 | narr-05 | กำลังไฟจากแผงโซลาร์เปลี่ยนไปตลอดวัน รวมพลังงานของแต่ละช่วงเวลา ก็ได้พลังงานทั้งวัน | กำลังไฟจากแผงโซลาร์ เปลี่ยนไปตลอดทั้งวัน… รวมพลังงานของแต่ละช่วงเวลา ก็ได้พลังงานทั้งวัน | 88 |
| S07 | sunny-07 | ในตัวอย่างจำลองนี้ ระบบผลิตพลังงานได้รวมประมาณ 20 kWh ครับ | [cheerful] ในตัวอย่างจำลองนี้ ระบบผลิตพลังงานได้รวมประมาณยี่สิบกิโลวัตต์ชั่วโมงครับ | 83 |
| S08 | ton-04 | เข้าใจแล้ว! kW บอกกำลังไฟ ส่วน kWh บอกพลังงานที่ใช้หรือผลิตได้ | [excited] เข้าใจแล้ว! กิโลวัตต์บอกกำลังไฟ… ส่วนกิโลวัตต์ชั่วโมง บอกพลังงานที่ใช้หรือผลิตได้ | 91 |
| S08 | sunny-08 | ถูกต้องครับ! แล้วถ้าโซลาร์ผลิตไฟได้มากกว่าที่บ้านใช้ ไฟส่วนเกินจะไปไหน? ติดตามตอนหน้าครับ | [cheerful] ถูกต้องครับ! แล้วถ้าโซลาร์ผลิตไฟได้มากกว่าที่บ้านใช้… ไฟส่วนเกินจะไปไหน? ติดตามตอนหน้าครับ | 101 |
| | | | **Total (17 lines)** | **1587** |

Revisions vs the brief: kWp called "กำลังพิกัด" (rated, at STC) instead of "กำลังสูงสุด" (a module can briefly exceed kWp);
S05 adds the spoken monthly example + bill disclaimer (Ft / service / VAT, tiered); S06 adds "5 kWp does not mean 5 kW all
day"; S07 says "ตัวอย่างจำลอง"; several lines shortened for pacing. Pronunciation: kWp spoken "กิโลวัตต์พีค", Ft "เอฟที",
numbers spelled out in `speak`.

## Storyboard (8 scenes)

| Scene | Location / camera | Visual | New components |
|---|---|---|---|
| S01 Hook | Living room, push-in two-shot → whip to cards | Ton with bill + quotation; "kW ≠ kWh"; three floating cards (panel 5 kWp · battery 10 kWh · bill 240 หน่วย) | unit-cards (summary-cards) |
| S02 kW | Cutaway house, crane down to appliances | Appliances switch on one by one; power meter jumps 0.01 → 4.56 kW; W→kW cards | **power-meter**, power-cards (W) |
| S03 kWh | Living room AC, locked medium → slow push | AC on; meter stays at 1.00 kW while the energy counter climbs 0 → 1 → 3 kWh; simulated clock 13:00 → 16:00 | **energy-counter**, **power-time graph**, clock-badge |
| S04 Same energy | Living room two-shot → graphic hold | Three graphs (1 kW × 1 h, 0.5 × 2, 0.1 × 10): different shapes, equal shaded area, independent clocks; "เวลาจำลอง" | **equal-energy comparison** |
| S05 Bill | Ton medium (bill in hand) | Illustrative bill: 1 หน่วย = 1 kWh; 1 × 8 × 30 = 240 kWh; 240 × 4.50 = 1,080 บาท*; footnote Ft / service / VAT / tiered | **illustrative bill** |
| S06 System units | Cutaway hybrid, labelled flows | kWp / kW / kWh cards on panel, inverter, battery; "5 kWp ≠ 5 kW ตลอดวัน" | unit-cards, V3 flows |
| S07 Solar day | Exterior sunrise → sunset (lighting transitions + clock 07:00 → 17:00) | Generation profile bars (interval averages) + accumulating energy 0 → 20 kWh, sun/meter/clock in sync | **solar-profile chart**, energy-counter |
| S08 Summary | Exterior golden hour, two-shot | Four cards kW / kWh / kWp / 1 หน่วย; EP007 teaser; branded outro | summary-cards |

## New reusable components (Stage 2, generic)

| Component | Purpose |
|---|---|
| engine `energy.ts` | `wToKw`, `energyKwh(kW, h)`, `integrateProfile(segments, tHours)` (piecewise-constant power over simulated time), daily/monthly, illustrative cost; pure + tests |
| `power-meter` overlay | instantaneous kW from scene electrical/appliance state (W/kW auto units) |
| `energy-counter` overlay | accumulated kWh = integral of the scene's power profile over the simulated clock (never resets unless the scene says) |
| `power-time-graph` overlay | step graph of a profile with a moving cursor; shaded area = counter value |
| `equal-energy` overlay | 2–3 independent power-time graphs on their own simulated clocks |
| `bill-card` overlay | illustrative bill lines driven by the energy helper; "ตัวอย่างสมมติ" footnote mandatory |
| solar profile | `power-time-graph` in interval-bar mode + counter (same maths) |

## Estimates

- Duration: ≈ 140–150 s body (1,587 chars; EP005 ratio 0.0915 s/char) + 8 s outro — above the 100–130 s target (D1).
- Voice: dry run sunny-02 + sunny-03 + narr-04 = 293 credits (covers วัตต์, กิโลวัตต์, กิโลวัตต์ชั่วโมง, กิโลวัตต์พีค, อินเวอร์เตอร์);
  full ≈ 1,587 credits (1,294 after the samples are cached).
- Rendering (real runs): 480p draft ≈ 6–10 min (4 machines + parallel audio); 1080p final ≈ 35–40 min per aspect.

## Decisions for the owner

D1 duration (~145 s vs 100–130 s) · D2 solar day 20 kWh (rec.) vs 24 kWh · D3 kWp = "กำลังพิกัด" wording · D4 bill example
spoken + footnote, no official rate · D5 illustrative appliance watts · D6 compressed simulated time ("เวลาจำลอง") ·
D7 EP007 teaser wording · D8 voice dry run 293 credits · D9 sequence 480p draft → 1080p final (720p optional) per the
2026-12-08 default · D10 covers/social after visual approval; 16:9 after 9:16 · D11 claims stay needs-human-review.
