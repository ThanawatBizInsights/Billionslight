# EP005 — Stage 1 production plan (awaiting owner approval)

**Episode:** EP005 · `Battery_Sizing` · proposed id `ep005-battery-sizing`
**Thai title:** แบตเตอรี่ 10 kWh ใช้ไฟได้นานกี่ชั่วโมง? · subtitle: เลือกแบตเตอรี่ให้เหมาะกับการใช้ไฟในบ้าน
**English:** How Long Can a 10 kWh Solar Battery Power Your Home?
**Status:** Stage 1 (research, narrative, storyboard) presented in the Claude dashboard on 2026-12-07.
Stage 2 (engine, data, components, voice dry run) does not start until the owner approves.

## Reference frames

`scripts/episodes/build-ep005-reference.mjs` → `src/episodes/review/ep005-reference.json` (9 single-shot scenes,
approved assets and today's engine/overlays only; new components are HTML mock-ups until Stage 2).
Render with `node scripts/render-stills.mjs` (output git-ignored).

## Illustrative system (same as EP003/EP004 — an example, not a product)

| Item | Value |
|---|---|
| Battery | 10 kWh nominal, start SOC 100 %, minimum reserve 20 %, discharge efficiency 95 % (charge 95 %) |
| Battery / backup output | 5 kW each (AC-side convention of the EP003/EP004 engine) |
| Condition | night outage: no PV, no grid; each scenario starts independently at 100 % |

## Calculations (constant load)

Available stored energy = nominal × (start SOC − minimum SOC) · Deliverable AC = stored × discharge efficiency ·
Runtime = deliverable ÷ average AC load (only when the load is within the battery and inverter limits).

| Case | Stored available | Reserve (kept) | Losses | Deliverable AC | Load | Runtime |
|---|---|---|---|---|---|---|
| 10 kWh | 8.0 kWh | 2.0 kWh | 0.4 kWh | 7.6 kWh | 0.5 kW (A) | 15.2 h = 15 h 12 min |
| 10 kWh | 8.0 | 2.0 | 0.4 | 7.6 | 1.0 kW (B) | 7.6 h = 7 h 36 min |
| 10 kWh | 8.0 | 2.0 | 0.4 | 7.6 | 2.0 kW (C) | 3.8 h = 3 h 48 min |
| 5 kWh | 4.0 | 1.0 | 0.2 | 3.8 | 1.0 kW | 3 h 48 min |
| 15 kWh | 12.0 | 3.0 | 0.6 | 11.4 | 1.0 kW | 11 h 24 min |
| 10 kWh | — | — | — | — | 6.0 kW requested > 5 kW limit | no valid runtime (EP004 overload behaviour) |

Charging efficiency is not applied (start SOC is given). The reserve stays in the battery; it is not lost.

## Narrative (revised, 16 lines; captions = `text`, voice = `speak`)

| Scene | Line | Caption | Spoken (v4 tags) |
|---|---|---|---|
| S01 | ton-01 | ซันนี่ ถ้าบ้านเรามีแบตเตอรี่ขนาด 10 kWh จะใช้ไฟได้นานแค่ไหนเหรอ? | [curious] ซันนี่… ถ้าบ้านเรามีแบตเตอรี่ขนาดสิบกิโลวัตต์ชั่วโมง จะใช้ไฟได้นานแค่ไหนเหรอ? |
| S01 | sunny-01 | ขึ้นอยู่กับว่าเราใช้ไฟมากแค่ไหนครับ! แบตเตอรี่เท่ากัน แต่ใช้ไฟต่างกัน ก็ใช้ได้นานไม่เท่ากัน | [cheerful] ขึ้นอยู่กับว่าเราใช้ไฟมากแค่ไหนครับ! แบตเตอรี่เท่ากัน แต่ใช้ไฟต่างกัน… ก็ใช้ได้นานไม่เท่ากัน |
| S02 | narr-01 | ความจุแบตเตอรี่มีหน่วยเป็นกิโลวัตต์ชั่วโมง (kWh) บอกว่าแบตเตอรี่เก็บพลังงานไว้ได้มากแค่ไหน | [warmly] ความจุแบตเตอรี่ มีหน่วยเป็นกิโลวัตต์ชั่วโมง… บอกว่าแบตเตอรี่เก็บพลังงานไว้ได้มากแค่ไหน |
| S02 | sunny-02 | ส่วน kW คือกำลังไฟฟ้าที่เครื่องใช้ไฟฟ้ากำลังใช้อยู่ในขณะนั้นครับ | ส่วนกิโลวัตต์ คือกำลังไฟฟ้า ที่เครื่องใช้ไฟฟ้ากำลังใช้อยู่ในขณะนั้นครับ |
| S03 | narr-02 | ถ้าแบตเตอรี่ 10 kWh ถูกตั้งค่าให้เก็บพลังงานสำรองไว้ 20% เราจะนำพลังงานมาใช้ได้ 8 kWh | ถ้าแบตเตอรี่สิบกิโลวัตต์ชั่วโมง ถูกตั้งค่าให้เก็บพลังงานสำรองไว้ยี่สิบเปอร์เซ็นต์… เราจะนำพลังงานมาใช้ได้แปดกิโลวัตต์ชั่วโมง |
| S03 | sunny-03 | เมื่อหักการสูญเสียระหว่างจ่ายไฟ ในตัวอย่างนี้จะเหลือพลังงานสำหรับเครื่องใช้ไฟฟ้าประมาณ 7.6 kWh ครับ | เมื่อหักการสูญเสียระหว่างจ่ายไฟ… ในตัวอย่างนี้ จะเหลือพลังงานให้เครื่องใช้ไฟฟ้า ประมาณเจ็ดจุดหกกิโลวัตต์ชั่วโมงครับ |
| S04 | narr-03 | เมื่อใช้ไฟเฉลี่ย 500 วัตต์ แบตเตอรี่อาจจ่ายไฟได้นานประมาณ 15 ชั่วโมง แต่ถ้าใช้ไฟเพิ่มเป็น 2,000 วัตต์ ระยะเวลาจะลดลงเหลือไม่ถึง 4 ชั่วโมง | เมื่อใช้ไฟเฉลี่ยห้าร้อยวัตต์ แบตเตอรี่อาจจ่ายไฟได้นานประมาณสิบห้าชั่วโมง… แต่ถ้าใช้ไฟเพิ่มเป็นสองพันวัตต์ ระยะเวลาจะลดลง เหลือไม่ถึงสี่ชั่วโมง |
| S04 | sunny-04 | ยิ่งใช้ไฟมาก พลังงานในแบตเตอรี่ก็ยิ่งหมดเร็วครับ | [warmly] ยิ่งใช้ไฟมาก… พลังงานในแบตเตอรี่ก็ยิ่งหมดเร็วครับ |
| S05 | ton-02 | แล้วถ้าผมอยากรู้ว่าแบตเตอรี่จะใช้ได้นานแค่ไหน ต้องคำนวณยังไง? | [curious] แล้วถ้าผมอยากรู้ว่าแบตเตอรี่จะใช้ได้นานแค่ไหน… ต้องคำนวณยังไง? |
| S05 | sunny-05 | เอาพลังงานที่แบตเตอรี่จ่ายให้เครื่องใช้ไฟฟ้าได้ มาหารด้วยกำลังไฟฟ้าที่ใช้เฉลี่ยครับ | [cheerful] เอาพลังงานที่แบตเตอรี่จ่ายให้เครื่องใช้ไฟฟ้าได้… มาหารด้วยกำลังไฟฟ้าที่ใช้เฉลี่ยครับ |
| S06 | ton-03 | ถ้าอย่างนั้น ซื้อแบตเตอรี่ความจุเยอะ ๆ ก็เปิดเครื่องใช้ไฟฟ้าพร้อมกันได้หมดเลยใช่ไหม? | [excited] ถ้าอย่างนั้น… ซื้อแบตเตอรี่ความจุเยอะ ๆ ก็เปิดเครื่องใช้ไฟฟ้าพร้อมกันได้หมดเลยใช่ไหม? |
| S06 | sunny-06 | ไม่เสมอไปครับ! นอกจากความจุแล้ว ต้องดูด้วยว่าแบตเตอรี่และอินเวอร์เตอร์จ่ายกำลังไฟฟ้าได้สูงสุดเท่าไร | ไม่เสมอไปครับ! นอกจากความจุแล้ว… ต้องดูด้วยว่าแบตเตอรี่และอินเวอร์เตอร์ จ่ายกำลังไฟฟ้าได้สูงสุดเท่าไร |
| S07 | narr-04 | ก่อนเลือกแบตเตอรี่ ควรสำรวจว่าเครื่องใช้ไฟฟ้าที่จำเป็นมีอะไรบ้าง ใช้ไฟเฉลี่ยเท่าไร และต้องการไฟสำรองนานกี่ชั่วโมง | ก่อนเลือกแบตเตอรี่… ควรสำรวจว่าเครื่องใช้ไฟฟ้าที่จำเป็นมีอะไรบ้าง ใช้ไฟเฉลี่ยเท่าไร และต้องการไฟสำรองนานกี่ชั่วโมง |
| S07 | sunny-07 | แบตเตอรี่ที่เหมาะสม ไม่จำเป็นต้องใหญ่ที่สุด แต่ต้องเหมาะกับการใช้งานของบ้านเราครับ | [warmly] แบตเตอรี่ที่เหมาะสม ไม่จำเป็นต้องใหญ่ที่สุด… แต่ต้องเหมาะกับการใช้งานของบ้านเราครับ |
| S08 | ton-04 | เข้าใจแล้ว! ต้องรู้ก่อนว่าบ้านเราใช้ไฟเท่าไร และอยากให้ไฟอยู่ได้นานแค่ไหน | [excited] เข้าใจแล้ว! ต้องรู้ก่อนว่าบ้านเราใช้ไฟเท่าไร… และอยากให้ไฟอยู่ได้นานแค่ไหน |
| S08 | sunny-08 | ถูกต้องครับ! ตอนหน้า เรามาเจาะลึกเรื่อง kW กับ kWh กันครับ | [cheerful] ถูกต้องครับ! ตอนหน้า… เรามาเจาะลึกเรื่องกิโลวัตต์ กับกิโลวัตต์ชั่วโมงกันครับ |

Estimates: 1,535 billable characters (Sunny 772 · Ton 323 · narrator 440 — approx.), ≈ 111 s speech, ≈ 135–140 s
episode + outro (EP004 speech rates: Ton 13.7, Sunny 13.1, narrator 12.4 chars/s).

## Research findings (sources from search excerpts; re-check each datasheet before a claim is verified)

1. **Nominal vs usable.** Datasheets differ: some state usable energy directly (Huawei LUNA2000-S0 5/10/15 kWh usable;
   Tesla Powerwall 13.5 kWh usable), others nominal + DoD (SolaX T-BAT H 5.8: nominal 5.8 kWh, usable 5.1 kWh). A
   "10 kWh" label may or may not already be usable energy → EP005 calls its 10 kWh "nominal, example".
   [Huawei S0](https://solar.huawei.com/en/products/LUNA2000-5-10-15-S0/specs/) ·
   [Huawei S1](https://solar.huawei.com/en/products/luna2000-7-14-21-s1/specs/) ·
   [SolaX DoD](https://us.solaxpower.com/blogs/depth-of-discharge.html) ·
   [Penn State AE868](https://courses.ems.psu.edu/ae868/book/export/html/896)
2. **Efficiency.** Manufacturers quote round-trip efficiency at 25 °C, beginning of life (Powerwall 2: 90 %; Powerwall 3:
   89 % solar-to-battery-to-grid). 95 % one-way × 95 % ≈ 90 % round-trip, so the illustrative value is plausible but
   is not a product figure.
   [Powerwall 2 specs](https://service.tesla.com/docs/Public/Energy/Powerwall/Powerwall-2-Backup-Gateway-2-Installation-Manual-NA-EN/GUID-05D2F038-D8E2-45AF-9F8C-7A3076858433.html) ·
   [Powerwall 3 specs](https://service.tesla.com/docs/Public/Energy/Powerwall/Powerwall-3-with-Gateway-3-Installation-Manual-NA-EN/GUID-EC527BC7-4750-4425-BBC4-DB8C000339B3.html)
3. **Capacity ≠ power.** Huawei LUNA2000-S0: 10 kWh and 15 kWh both max 5 kW output; 5 kWh only 2.5 kW. Powerwall 2:
   5 kW continuous on-grid / 7 kW off-grid. → S06/S07 must not imply "bigger kWh = more kW".
4. **Short peaks.** Peak output is rated for seconds (Huawei 7 kW / 10 s; Powerwall 2 10 kW / 10 s): motor appliances'
   start-up power matters (qualitative only; no surge figures claimed).
5. **Conditions vary.** Values change with temperature, ageing, software and settings (Huawei datasheet disclaimer;
   [CSIRO Batteries for homes](https://research.csiro.au/infratech/wp-content/uploads/sites/38/2024/12/4379_BatteriesforHomes_WCAG.pdf)).
6. **Energy = power × time** (Thai explainer: [Schneider Electric TH](https://www.se.com/th/en/faqs/FA381531));
   backup sizing from critical loads × hours ([NREL 83132](https://nrel.gov/docs/fy23osti/83132.pdf)).
7. **Thai authorities:** no MEA/PEA/ERC page on battery sizing was confirmed in this session — EP005 makes no
   regulatory claim. Appliance wattages in Thai articles vary widely (e.g. refrigerator figures differ by 10×), so the
   episode labels every load as "ค่าเฉลี่ยตัวอย่าง" and never as an appliance rating.

All EP005 claims start as `needs-human-review`; no brand or product appears on screen.

## New reusable components (Stage 2)

| Component | Purpose | Reuses |
|---|---|---|
| `battery-scenarios` overlay | 2–3 independent batteries (capacity / start SOC / reserve / η / load) discharging on synchronized clocks; runtime countdown; reserve marker; invalid when load > limit | `simulateBattery` (pure), battery-gauge styling, clock |
| `energy-breakdown` overlay | stacked bar: deliverable (green) · losses (separate hatched) · reserve kept (amber) with the step-by-step sum | runtime-card maths (`backupRuntime`) |
| `calc-steps` overlay | generic animated formula cards (line-anchored steps) | runtime-card, summary-cards |
| power-cards option `unit: "W"` | show small loads as watts (200 W) so rounding cannot break the total | power-cards |
| engine: `estimateRuntime()` | pure helper: stored, deliverable, runtime, reserve-reached time, invalid (zero load, no energy, over limit) + tests | backup params, SOC |

## Estimates

- Voice: dry run 3 lines ≈ 330 credits; full narration ≈ 1,535 credits (eleven_v4, ≈ 1 credit/char; plan allowance 144,577/month).
- Rendering (from real runs): draft 480p ≈ 8–10 min and preview 720p ≈ 11–12 min (4 machines + parallel audio);
  final 1080p ≈ 40 min per aspect (one machine) + approval wait.
