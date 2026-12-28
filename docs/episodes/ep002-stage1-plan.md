# EP002 — Stage 1 production plan (for owner approval)

**โซลาร์เซลล์ On-Grid ทำงานอย่างไร?** · *จากแสงแดด สู่ไฟฟ้าในบ้าน* · How Does an On-Grid Solar System Work?
Internal ID `ep002-ongrid-basics` · code EP002 · tag `OnGrid_Basics` · Thai · 9:16 first, then 16:9 · 1080p30.
Status: **planning only**. Nothing is implemented, voiced or rendered for production.
Delivery: GitHub Actions artifacts (no Google Drive; owner decision 2026-11-30).

## 1. Refined Thai narrative

The brief's script estimates ~92 s of speech, which makes ~100 s of episode. The tightened version
below keeps every teaching point and estimates **~83 s of speech → ~88–91 s of episode** (excluding
the outro). The estimate is calibrated on EP001's real ElevenLabs voices (×0.92–0.96).
Captions use the written form (`3 kW`, `DC`, `AC`, `On-Grid`, `Zero Export`); the voice speaks the
Thai form (`สามกิโลวัตต์`, `ดีซี`, `เอซี`, `ออนกริด`, `ซีโร่เอ็กซ์ปอร์ต`).

| # | Speaker | Line (caption) | Changes from the brief and why |
|---|---|---|---|
| S01 | Ton | ซันนี่… แผงบนหลังคา เปลี่ยนแสงแดดให้เป็นไฟในบ้านได้ยังไงเหรอ? | shorter, same question |
| S01 | Sunny | เดี๋ยวผมพาไปดู ตั้งแต่แสงแดด จนถึงเครื่องใช้ไฟฟ้าในบ้านเลยครับ! | |
| S02 | Narrator | เมื่อแสงแดดตกกระทบแผงโซลาร์เซลล์ แผงจะเปลี่ยนพลังงานแสง เป็นไฟฟ้ากระแสตรง หรือ DC | |
| S02 | Sunny | แต่ไฟแบบนี้ ยังไม่ใช่ไฟที่เครื่องใช้ไฟฟ้าในบ้านต้องการครับ | "ทั่วไป" dropped |
| S03 | Narrator | อินเวอร์เตอร์จะแปลงเป็นไฟฟ้ากระแสสลับ หรือ AC ให้สอดคล้องกับระบบไฟของการไฟฟ้า | |
| S03 | Sunny | แค่นี้ ไฟจากแสงแดดก็ใช้กับเครื่องใช้ไฟฟ้าในบ้านได้แล้วครับ! | |
| S04 | Narrator | สมมติบ้านใช้ไฟ 3 kW และโซลาร์ผลิตได้พอดี 3 kW ตอนนั้นบ้านแทบไม่ต้องใช้ไฟจากการไฟฟ้าเลย | |
| S04 | Ton | แบบนี้ก็ช่วยลดค่าไฟได้ใช่ไหม? | |
| S04 | Sunny | ใช่ครับ! ใช้ไฟจากแสงแดดได้มาก ก็ซื้อไฟจากการไฟฟ้าน้อยลงครับ | **accuracy:** "ถูกต้องเลยครับ!" implies 3 kW alone lowers the bill; the bill follows *energy bought over time* (kWh) |
| S05 | Narrator | แต่ถ้ามีเมฆบัง แสงแดดอ่อนลง โซลาร์ก็จะผลิตไฟได้น้อยลง | |
| S05 | Sunny | ผลิตได้ 1 kW แต่บ้านใช้ 3 kW ไฟจากการไฟฟ้าจะเสริมอีก 2 kW เองครับ | **accuracy:** the grid supplies the difference automatically, rather than the system "pulling" it |
| S05 | Ton | เครื่องใช้ไฟฟ้าก็ยังทำงานปกติสินะ! | |
| S06 | Narrator | แล้วถ้าโซลาร์ผลิตได้มากกว่าที่บ้านใช้ล่ะ? | |
| S06 | Sunny | ถ้าได้รับอนุญาตให้ส่งไฟเข้าระบบ ไฟส่วนเกินก็ส่งออกไปได้ | split into two lines so the cut lands between configuration A and B; no income implied |
| S06 | Sunny | แต่ถ้าเป็นระบบ Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ให้ไฟไหลออกครับ | |
| S07 | Sunny | ระบบ On-Grid ใช้ไฟจากแสงแดดร่วมกับไฟจากการไฟฟ้า โดยไม่ต้องมีแบตเตอรี่ครับ | |
| S07 | Ton | แล้วถ้าอยากเก็บไฟไว้ใช้ตอนกลางคืนล่ะ? | |
| S07 | Sunny | ตอนหน้า ไปรู้จักระบบ Hybrid กับแบตเตอรี่กันครับ! | |

Direction (v4 tags): Ton `[curious]` → `[pleased]`; Sunny `[cheerful]`, `[excited]` on the reveals;
Narrator `[warmly]`, calm. 18 lines, ≈ 1,320 billable characters (Sunny 9, Ton 4, Narrator 5).

## 2. Storyboard (rendered from the approved assets)

Stills: `renders/ep002-storyboard/` (built by `scripts/review/build-ep002-storyboard.mjs`).
They are planning frames: real environments, characters, lighting, and energy flows derived by the
rules engine. They are not final framing.

| Panel | Environment / lighting | What it shows | Fix for production |
|---|---|---|---|
| S01 | `modern-thai-house`, `bright-morning` | Ton and Sunny at the front | frame closer, clear of the shrub; tilt from the characters up to the roof |
| S02 | `modern-thai-house`, `midday-sun` | rooftop array close-up | wider move so the yellow DC line to the garage stays in frame; sun glint on the panels |
| S03 | `garage-service-area` (on-grid) | inverter close-up: yellow DC in at the top, cyan AC out at the bottom | slightly wider so both lines and the DB are readable |
| S04–S06 | `energy-cutaway-house` (on-grid) | flows derived from the state table | push in on the appliances for S04; energy-balance panel in the empty lower third |
| S07 | `modern-thai-house` | wide summary | closer two-shot; the flows stay visible |
| 16:9 | same | the camera reframes for the wider aspect (S01, S04, S06A, S07); nothing is cropped | per-aspect camera and overlay layout (new capability, §8) |

## 3. Timeline (estimated; final timing follows the generated audio)

| Scene | Speech est. | Scene est. | Brief target | Transition in |
|---|---|---|---|---|
| S01 Opening hook | 9.3 s | ~10.5 s | 8 s | — |
| S02 Panels → DC | 9.0 s | ~10.5 s | 12 s | fade 12 |
| S03 Inverter DC → AC | 9.4 s | ~11 s | 12 s | cut (camera move) |
| S04 Balanced 3 = 3 | 15.4 s | ~17 s | 14 s | dip-to-navy 14 |
| S05 Cloud, import 2 kW | 13.4 s | ~15 s | 14 s | continuous (state change) |
| S06 Export vs Zero Export | 13.8 s | ~16 s | 14 s | continuous |
| S07 Summary + teaser | 12.4 s | ~14 s | 12 s | dip-to-navy 14 |
| **Total** | **82.6 s** | **≈ 90 s** | 80–90 s | + owner's outro |

Scenes grow to fit real speech and are never shortened, and the voice is never sped up. If the
generated audio runs long, the fallback is to tighten wording, not to change voice speed.

## 4. Electrical state table (rules engine, `deriveEnergyState`; grid-tied, no battery)

PV rated 5 kW, inverter 5 kW, lossless illustration, instantaneous **kW** (not kWh).

| Beat | Irradiance | Available PV | Load | Export permitted | **Actual PV** | Grid | Links active |
|---|---|---|---|---|---|---|---|
| S02–S03 | 0.9 | 4.5 | 3 | no | 3.0 | 0 | PV→inv (yellow), inv→DB (cyan), loads (white) |
| S04 | 0.6 | 3.0 | 3 | no | 3.0 | **0** | yellow, cyan, white; grid grey |
| S05 | 0.2 | 1.0 | 3 | no | 1.0 | **import 2.0** (blue, pole → house) | yellow, cyan, blue, white |
| S06A | 1.0 | 5.0 | 3 | **yes** | 5.0 | **export 2.0** (blue, house → pole) | yellow, cyan, blue reversed, white |
| S06B | 1.0 | 5.0 | 3 | no | **3.0** (curtailed 2.0) | 0 | yellow, cyan, white; grid grey |
| S07 | 0.4 | 2.0 | 3 | no | 2.0 | import 1.0 | all on-grid links ("together with the grid") |

Formulas match the brief: import = max(0, load − actual); export = max(0, actual − load) if permitted;
zero export: actual = min(available, load). Battery links are absent (on-grid). The
anti-islanding behaviour is unchanged.

## 5. Camera plan

- **S01:** `two-character` at the front path; slow tilt up to the roof as Sunny points; hold.
- **S02:** `rooftop-aerial` push-in on the array, then follow the DC cable down the parapet.
- **S03:** cut to the garage: `equipment-close-up` on the inverter, slow dolly out to show DC in, AC out and the DB.
- **S04:** dip to the cutaway `interior-cutaway`; push in on the living room and kitchen (AC, TV, fridge, lights on), then back to the full section for the numbers.
- **S05–S06:** locked wide section (the state changes are the action). A gentle drift of no more than 3 % keeps it alive.
- **S07:** dip to the exterior two-shot; slow dolly out to the wide house with the flows.
- **16:9:** the same shots with landscape framing parameters (wider field, characters left or right of the house).

## 6. Character animation plan

- **S01:** Ton `look-upward` + `curious`. Sunny walks in (`walk`), `point` at `arrayCenter`, `happy`.
- **S02–S03:** no characters on screen; the narrator explains. Sunny appears in S03 at the inverter, `point` at `inverter`.
- **S04:** characters stay off screen during the numbers (no distraction). Ton and Sunny's reaction lines play over the cutaway as voice-over.
- **S05:** Ton `think` → `nod` + `happy` on "ทำงานปกติสินะ!".
- **S06:** Sunny voice-over only.
- **S07:** Sunny `explain` / `open-hands`; Ton `think` (night question) → `nod`; Sunny `thumbs-up` on the teaser.
- Always: automatic blinking, breathing idle, lip sync from the audio, `onLine` timing. Scale, outfits and materials unchanged.

## 7. Educational overlay design

- **New `energy-balance` panel** (reusable overlay kind), bottom third.
  - Rows: ☀️ แสงอาทิตย์ (available / actual) · 🏠 บ้านใช้ · ⚡ การไฟฟ้า (ดึงเข้า / ส่งออก).
  - Values are **read from the rules-engine state at that frame**, never typed by hand.
  - Rows appear only when relevant; numbers count to new values over 10 frames; colour chips come from `ENERGY_FLOW_COLORS`.
- **S06 comparison:** two titled cards, "Export: ส่งไฟเข้าระบบตามเงื่อนไขที่ได้รับอนุญาต" and "Zero Export: ควบคุมไม่ให้ส่งไฟออก". Card B shows **available 5 kW → actual 3 kW** with "ลดกำลังผลิต 2 kW".
- **DC/AC identification:** flow labels on the PV link read "ไฟฟ้ากระแสตรง DC" and on the inverter output "ไฟฟ้ากระแสสลับ AC". Implemented as an additive per-scene label override; the approved label set is unchanged. The text "DC → AC" is a label only; no arrow is added to any flow line.
- Large Thai type (Noto Sans Thai), inside `SAFE_AREA_9_16` (and a new 16:9 safe area), at most two text blocks on screen at once.

## 8. Reuse vs new

| Reused (unchanged) | New (generic, reusable) |
|---|---|
| Sunny, Ton, all clips and expressions | `energy-balance` overlay kind (state-derived kW rows, available vs actual, import/export) |
| `modern-thai-house`, `garage-service-area`, `energy-cutaway-house`, appliances | per-scene flow-label overrides (DC / AC wording) |
| `bright-morning`, `midday-sun` lighting; cutaway cloud state (automatic at low PV) | **16:9 layout support**: per-aspect camera parameters and overlay anchors, a 16:9 safe area, and the workflow aspect check allowing episodes that declare both formats |
| rules engine, V3 energy flows, flow labels | optional `cloud-cover` lighting variant for S05 (soft dimming) — **needs your visual approval**; otherwise only the cloud state is used |
| audio pipeline, voices, music bed, SFX, subtitles | — |
| render job, quality checks, artifact delivery | — |

## 9. Rendering estimate (GitHub Actions, 4 vCPU / 16 GB, free for public repositories)

| Render | Frames | Est. time | Peak RAM |
|---|---|---|---|
| Draft 480p, 9:16 | ~2,700 | ~8–10 min | ~3–4.5 GB |
| Preview 720p, 9:16 | ~2,700 | ~15–18 min | ~4.5 GB |
| Final 1080p, 9:16 | ~2,700 | ~30–35 min | ~5.3 GB |
| Final 1080p, 16:9 | ~2,700 | ~30–35 min | ~5.3 GB |

ElevenLabs: ≈ 1,320 characters (~0.9 % of the monthly 144,577), only after script approval and a dry run.

## 10. Limitations and accuracy concerns

1. **Finals need the approved assets on the runner.** Without Drive, the voice cache, logo PNGs and the owner's outro are not on a fresh runner (see "Persistent assets" in `docs/storage-and-security.md`). Drafts and previews work with placeholder voices at the approved timing. **This needs your decision before the EP002 final.**
2. **The narrator is your cloned voice.** Narrator media in public artifacts is encrypted (needs the `ARTIFACT_PASSPHRASE` secret) or withheld.
3. **The outro is 9:16 only**, and it shows **Lumi and Nutty**, which conflicts with "do not introduce Lumi or Nutty in this episode". Please confirm the outro is acceptable as branding, or supply a version without them. **A 16:9 outro is needed for the 16:9 final.**
4. **Export rules:** the script says only "ได้รับอนุญาต" (permitted) and claims no income. Thai utility export and selling rules are not stated (not invented). Claims will carry references and stay `needs-human-review` until you verify them:
   - PV produces DC: IEC 60904 (general);
   - grid-synchronised inverter output: IEC 61727 / IEEE 1547 (general);
   - export only with permission: r-bl-policy;
   - zero export by inverter power limiting: general reference.
5. "แทบไม่ต้องใช้ไฟจากการไฟฟ้า" is correct as an instantaneous balance only. The episode does not claim a zero bill.
6. Zero export is shown as an exact 3.0 kW. Real controllers hold export near zero with small transients; the caption says "ควบคุมไม่ให้ส่งไฟออก", not "exactly zero".
7. S04–S06 are idealised lossless examples. A small on-screen note "ตัวอย่างเพื่อความเข้าใจ" is proposed.
