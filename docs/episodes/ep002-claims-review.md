# EP002 — technical claims for owner review

**Episode:** โซลาร์เซลล์ On-Grid ทำงานอย่างไร? (`ep002-ongrid-basics`) · **Status:** draft, all claims
`needs-human-review` (owner decision, 2026-12-01: keep until reviewed).
Times are from the approved final (9:16, 110.6 s). **Caption** = the on-screen subtitle text exactly as
shown; **Voice** = what the voice says (same words, spoken form). Numbers on screen are derived by
the electrical rules engine from the scene's scenario (PV 5 kW, inverter 5 kW, grid-tied, no battery).

## Claims in the register (10)

### C1 · `c-pv-dc` — panels produce DC
- **Narrator 0:11.7 (S02), caption:** “เมื่อแสงแดดตกกระทบแผงโซลาร์เซลล์ แผงจะเปลี่ยนพลังงานแสง เป็นไฟฟ้ากระแสตรง หรือ DC”
  (voice: “…หรือ ดีซี”)
- **On screen:** label “แผงโซลาร์เซลล์”; flow label “ไฟฟ้ากระแสตรง DC” on the panel → inverter line (yellow).
- **Source:** `r-iec-60904` — IEC 60904 series, Photovoltaic devices (general).
- **Note for review:** IEC 60904 covers *measurement* of PV devices; it shows PV output is DC but is an indirect source.

### C2 · `c-inverter-ac` — inverter converts DC to grid-synchronised AC
- **Narrator 0:24.9 (S03), caption:** “อินเวอร์เตอร์จะแปลงเป็นไฟฟ้ากระแสสลับ หรือ AC ให้สอดคล้องกับระบบไฟของการไฟฟ้า”
  (voice: “…หรือ เอซี…”)
- **On screen:** label “อินเวอร์เตอร์ · DC → AC”; flow labels “ไฟฟ้ากระแสตรง DC” (panel → inverter) and
  “ไฟฟ้ากระแสสลับ AC” (inverter → house).
- **Sources:** `r-iec-61727` — IEC 61727:2004, PV systems: characteristics of the utility interface;
  `r-ieee-1547` — IEEE Std 1547-2018, interconnection of distributed energy resources.

### C3 · `c-balance` — 3 kW load, 3 kW solar → almost no grid power
- **Narrator 0:37.6 (S04), caption:** “สมมติบ้านใช้ไฟ 3 kW และโซลาร์ผลิตได้พอดี 3 kW ตอนนั้นบ้านแทบไม่ต้องใช้ไฟจากการไฟฟ้าเลย”
  (voice: “…สามกิโลวัตต์… สามกิโลวัตต์…”)
- **On screen (panel “ตัวอย่างเพื่อความเข้าใจ · กำลังไฟขณะนั้น”):** โซลาร์ผลิตได้ 3.0 kW · บ้านใช้ไฟ 3.0 kW ·
  ใช้ไฟจากการไฟฟ้า 0.0 kW; flow labels “พลังงานแสงอาทิตย์ 3.0 kW”, “การใช้ไฟฟ้าภายในบ้าน 3.0 kW”.
- **Source:** `r-bl-policy` — Billionslight electrical-accuracy policy (internal) only. Simplified,
  lossless, instantaneous example.

### C4 · `c-bill` — more solar use → buy less from the utility
- **Ton 0:46.9, caption:** “แบบนี้ก็ช่วยลดค่าไฟได้ใช่ไหม?”
- **Sunny 0:50.0, caption:** “ใช่ครับ! ใช้ไฟจากแสงแดดได้มาก ก็ซื้อไฟจากการไฟฟ้าน้อยลงครับ”
- **On screen:** same S04 panel (3.0 / 3.0 / 0.0 kW).
- **Source:** `r-bl-policy` (internal) only. No savings figure is stated.
- **Note for review:** Sunny's “ใช่ครับ!” confirms Ton's “ลดค่าไฟ” (lower bill). Whether a bill falls also
  depends on the tariff and how the power is used; the line itself says only “buy less electricity”.

### C5 · `c-cloud-less-output` — clouds reduce PV output
- **Narrator 0:56.4 (S05), caption:** “แต่ถ้ามีเมฆบัง แสงแดดอ่อนลง โซลาร์ก็จะผลิตไฟได้น้อยลง”
- **On screen:** cloud-cover lighting; panel goes from โซลาร์ผลิตได้ 3.0 → 1.0 kW.
- **Source:** `r-iec-60904` (general).

### C6 · `c-grid-supplement` — the grid supplies the difference
- **Sunny 1:02.5 (S05), caption:** “ผลิตได้ 1 kW แต่บ้านใช้ 3 kW ไฟจากการไฟฟ้าจะเสริมอีก 2 kW เองครับ”
  (voice: “หนึ่งกิโลวัตต์… สามกิโลวัตต์… สองกิโลวัตต์”)
- **On screen:** panel โซลาร์ผลิตได้ 1.0 kW · บ้านใช้ไฟ 3.0 kW · ใช้ไฟจากการไฟฟ้า 2.0 kW; blue grid flow
  “ไฟฟ้าจากการไฟฟ้า 2.0 kW”.
- **Sources:** `r-ieee-1547`; `r-bl-policy` (internal).

### C7 · `c-cloud-not-outage` — cloud cover is not a power cut
- **On screen from 1:02.5 (S05), label:** “เมฆบัง ≠ ไฟดับ · การไฟฟ้ายังจ่ายไฟตามปกติ”
- **Ton 1:10.4, caption:** “เครื่องใช้ไฟฟ้าก็ยังทำงานปกติสินะ!”
- **Sources:** `r-ieee-1547`; `r-bl-policy` (internal). Links to EP001 (anti-islanding during a grid outage).

### C8 · `c-export-permission` — surplus can be exported only if permitted
- **Narrator 1:13.8 (S06), caption:** “แล้วถ้าโซลาร์ผลิตได้มากกว่าที่บ้านใช้ล่ะ?”
- **Sunny 1:17.4, caption:** “ถ้าได้รับอนุญาตให้ส่งไฟเข้าระบบ ไฟส่วนเกินก็ส่งออกไปได้”
- **On screen:** label “Export: ส่งไฟเข้าระบบตามเงื่อนไขที่ได้รับอนุญาต”; panel โซลาร์ผลิตได้ 5.0 kW ·
  บ้านใช้ไฟ 3.0 kW · ส่งไฟเข้าระบบ 2.0 kW; blue flow “ส่งไฟฟ้ากลับเข้าระบบ 2.0 kW” (pulse towards the grid).
- **Source:** `r-bl-policy` (internal) only. No income or selling price is implied.
- **Note for review:** there is no external (Thai utility) source on export approval. The wording stays
  general (“ได้รับอนุญาต”) and names no authority, scheme or procedure.

### C9 · `c-zero-export` — zero export: inverter curtails output
- **Sunny 1:22.3 (S06), caption:** “แต่ถ้าเป็นระบบ Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ให้ไฟไหลออกครับ”
  (voice: “ซีโร่เอ็กซ์ปอร์ต”)
- **On screen:** label “Zero Export: ควบคุมไม่ให้ส่งไฟออก”; panel โซลาร์ผลิตได้สูงสุด 5.0 kW ·
  โซลาร์ผลิตจริง 3.0 kW · บ้านใช้ไฟ 3.0 kW · ใช้ไฟจากการไฟฟ้า 0.0 kW; grid line grey (no flow).
- **Source:** `r-export-limit` — export power limitation in grid-tied inverter manuals (general; no product named).

### C10 · `c-no-battery` — on-grid works with the grid, no battery needed
- **Sunny 1:29.3 (S07), caption:** “ระบบ On-Grid ใช้ไฟจากแสงแดดร่วมกับไฟจากการไฟฟ้า โดยไม่ต้องมีแบตเตอรี่ครับ”
  (voice: “ระบบออนกริด…”)
- **Source:** `r-bl-policy` (internal) only.

## Other lines that state a fact (not in the register — please check too)

| Time | Who | Caption (exact) | Related claim |
|---|---|---|---|
| 0:00 | title card | “โซลาร์เซลล์ On-Grid ทำงานอย่างไร? / จากแสงแดด สู่ไฟฟ้าในบ้าน” | — |
| 0:19.5 | Sunny | “แต่ไฟแบบนี้ ยังไม่ใช่ไฟที่เครื่องใช้ไฟฟ้าในบ้านต้องการครับ” (DC is not what home appliances use) | C1/C2 |
| 0:32.0 | Sunny | “แค่นี้ ไฟจากแสงแดดก็ใช้กับเครื่องใช้ไฟฟ้าในบ้านได้แล้วครับ!” | C2 |
| 1:36.0 | Ton | “แล้วถ้าอยากเก็บไฟไว้ใช้ตอนกลางคืนล่ะ?” | — |
| 1:38.8 | Sunny | “ตอนหน้า ไปรู้จักระบบ Hybrid กับแบตเตอรี่กันครับ!” (teaser, no claim) | — |

## Sources (as recorded in the episode)

| ID | Title | Source |
|---|---|---|
| `r-iec-60904` | IEC 60904 series — Photovoltaic devices (PV cells and modules produce direct current) | IEC 60904 (general) |
| `r-iec-61727` | IEC 61727:2004 — PV systems: characteristics of the utility interface | IEC 61727:2004 |
| `r-ieee-1547` | IEEE 1547-2018 — Interconnection and interoperability of distributed energy resources | IEEE Std 1547-2018 |
| `r-export-limit` | Grid-tied inverter export power limitation (zero export), via a meter/CT at the grid connection | Manufacturers' installation manuals (general; no product) |
| `r-bl-policy` | Billionslight electrical-accuracy and safety policy | docs/electrical-accuracy.md (internal) |

**Gaps to be aware of:** C3, C4, C8 and C10 rely only on the internal policy. No Thai utility
(PEA/MEA) document is cited, so the export claim (C8) is deliberately general. All sources are cited at
standard level, not clause level. IEEE 1547 is a US standard; IEC 61727 is the international one.

## To approve

Reply per claim with ✅ verified, ✏️ change wording (say how), or 🔗 add/replace a source. A wording
change needs new voice lines (paid, with your approval) and a re-render. Once all are verified, I record
you as the reviewer and the approval date, and EP002 can be set to approved.
