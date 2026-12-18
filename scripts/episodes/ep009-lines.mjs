#!/usr/bin/env node
/**
 * EP009 Solar Sizing — proposed Thai narrative (Stage 1, 2026-12-17, awaiting owner approval).
 * Polished from the owner's brief (section 6): shorter lines, one value at a time, numbers from the sizing engine
 * (src/engine/energy-flow/sizing.ts). 1 หน่วย = 1 kWh is shown on screen; the voice says "หน่วย".
 * [id, castId|null (narrator), scene, caption text, spoken text (v4 tags; numbers and English terms spelled in Thai)]
 * Reused by the Stage 2 builder. Run directly to print billable characters and the duration estimate.
 */
import { pathToFileURL } from "node:url";

export const EP009_LINES = [
  // A–D · house-first opening (0–15 s)
  ["narr-o1", null, "A", "บ้านสามหลังนี้ ติดโซลาร์ 3, 5 และ 10 kWp", "[warmly] บ้านสามหลังนี้… ติดโซลาร์สาม ห้า และสิบกิโลวัตต์พีก"],
  ["narr-o2", null, "B", "แล้วบ้านเรา ควรติดขนาดเท่าไรกันแน่?", "แล้วบ้านเรา… ควรติดขนาดเท่าไรกันแน่?"],
  ["ton-o1", "ton", "C", "ติดระบบใหญ่ขึ้น จะประหยัดได้มากขึ้นเสมอไหม?", "[curious] ติดระบบใหญ่ขึ้น… จะประหยัดได้มากขึ้นเสมอไหม?"],
  ["sunny-o1", "sunny", "D", "ไม่เสมอไปครับ! ต้องดูว่าบ้านเราใช้ไฟเท่าไร และใช้ช่วงไหน", "[cheerful] ไม่เสมอไปครับ!… ต้องดูว่าบ้านเราใช้ไฟเท่าไร และใช้ช่วงไหน"],
  // S02 · units, not baht
  ["narr-01", null, "S02", "ขั้นแรก ดูจำนวนหน่วยไฟในบิล ไม่ใช่แค่ยอดเงิน", "ขั้นแรก… ดูจำนวนหน่วยไฟในบิล ไม่ใช่แค่ยอดเงิน"],
  ["sunny-01", "sunny", "S02", "ใช้ไฟเดือนละ 600 หน่วย ก็เฉลี่ยวันละ 20 หน่วยครับ", "ถ้าใช้ไฟเดือนละหกร้อยหน่วย… ก็เฉลี่ยวันละยี่สิบหน่วยครับ"],
  // S03 · the main comparison: same 20 kWh/day, different hours
  ["narr-02", null, "S03", "สองบ้านนี้ใช้ไฟวันละ 20 หน่วยเท่ากัน แต่บ้าน A ใช้กลางวัน 15 หน่วย บ้าน B ใช้กลางคืน 15 หน่วย", "สองบ้านนี้ ใช้ไฟวันละยี่สิบหน่วยเท่ากัน… แต่บ้านเอ ใช้ตอนกลางวันสิบห้าหน่วย ส่วนบ้านบี ใช้ตอนกลางคืนสิบห้าหน่วย"],
  ["sunny-02", "sunny", "S03", "โซลาร์ผลิตไฟตอนมีแดด บ้านที่ใช้ไฟกลางวันมาก จึงมักใช้ไฟโซลาร์ได้โดยตรงมากกว่าครับ", "โซลาร์ผลิตไฟตอนมีแดด… บ้านที่ใช้ไฟกลางวันมาก จึงมักใช้ไฟโซลาร์ได้โดยตรงมากกว่าครับ"],
  ["ton-01", "ton", "S03", "ส่วนบ้าน B ไฟโซลาร์ตอนกลางวันก็เหลือเยอะเลยสิ", "[curious] ส่วนบ้านบี… ไฟโซลาร์ตอนกลางวัน ก็เหลือเยอะเลยสิ"],
  // S04 · how much a system produces (illustrative net yield)
  ["narr-04", null, "S04", "ไฟที่ผลิตได้ ขึ้นกับแดด ทิศหลังคา อุณหภูมิ เงา และประสิทธิภาพระบบ", "ไฟที่ผลิตได้… ขึ้นกับแดด ทิศหลังคา อุณหภูมิ เงา และประสิทธิภาพระบบ"],
  ["sunny-03", "sunny", "S04", "ตัวอย่างนี้ สมมติ 1 kWp ผลิตได้เฉลี่ยวันละ 4 หน่วย หักการสูญเสียแล้วครับ", "ตัวอย่างนี้… สมมติว่าหนึ่งกิโลวัตต์พีก ผลิตได้เฉลี่ยวันละสี่หน่วย หักการสูญเสียแล้วครับ"],
  ["narr-05", null, "S04", "3, 5 และ 10 kWp จึงผลิตได้ราว 12, 20 และ 40 หน่วยต่อวัน", "สาม ห้า และสิบกิโลวัตต์พีก… จึงผลิตได้ราวสิบสอง ยี่สิบ และสี่สิบหน่วยต่อวัน"],
  // S05 · preliminary sizing
  ["ton-02", "ton", "S05", "บ้านผมใช้ไฟกลางวันราว 15 หน่วย ควรติดเท่าไร?", "[curious] บ้านผมใช้ไฟกลางวันราวสิบห้าหน่วย… ควรติดเท่าไรครับ?"],
  ["sunny-04", "sunny", "S05", "15 ÷ 4 = 3.75 kWp ปัดเป็นแผง 500 W 8 แผง = 4 kWp ครับ", "สิบห้า หารสี่… ได้สามจุดเจ็ดห้ากิโลวัตต์พีก ปัดเป็นแผงห้าร้อยวัตต์แปดแผง… ก็สี่กิโลวัตต์พีกครับ"],
  ["narr-06", null, "S05", "ผลิตราววันละ 16 หน่วย แต่ไม่ได้แทนไฟกลางวันได้หมด เพราะต้องผลิตตรงช่วงที่ใช้", "ผลิตราววันละสิบหกหน่วย… แต่ไม่ได้แทนไฟกลางวันได้หมด เพราะต้องผลิตตรงช่วงที่ใช้ด้วย"],
  // S06 · too small / too large (same load, same sun, zero export, no battery)
  ["narr-07", null, "S06", "ระบบเล็กไป ยังต้องซื้อไฟจากการไฟฟ้ามาก ใหญ่เกินไป อาจมีไฟเหลือที่ใช้ได้ไม่เต็มที่", "ระบบเล็กไป… ยังต้องซื้อไฟจากการไฟฟ้ามาก ใหญ่เกินไป… อาจมีไฟเหลือ ที่ใช้ได้ไม่เต็มที่"],
  ["sunny-05", "sunny", "S06", "ถ้าเป็น Zero Export ไม่มีแบตเตอรี่ อินเวอร์เตอร์อาจต้องลดกำลังผลิตลงครับ", "ถ้าเป็นระบบซีโร่เอ็กซ์ปอร์ต ไม่มีแบตเตอรี่… อินเวอร์เตอร์อาจต้องลดกำลังผลิตลงครับ"],
  // S07 · what else to check
  ["narr-08", null, "S07", "ยังต้องดูพื้นที่หลังคา ทิศ เงา โครงสร้าง และข้อกำหนดของการไฟฟ้า", "ยังต้องดูพื้นที่หลังคา ทิศ เงา… โครงสร้าง และข้อกำหนดของการไฟฟ้าด้วย"],
  ["ton-03", "ton", "S07", "ถ้าอนาคตผมมีรถยนต์ไฟฟ้า หรือเพิ่มแบตเตอรี่ล่ะ?", "[curious] ถ้าอนาคตผมมีรถยนต์ไฟฟ้า… หรือเพิ่มแบตเตอรี่ล่ะ?"],
  ["sunny-06", "sunny", "S07", "ก็วางแผนเผื่อไว้ และให้ผู้เชี่ยวชาญออกแบบและตรวจสอบระบบครับ", "ก็วางแผนเผื่อไว้… และให้ผู้เชี่ยวชาญ ออกแบบและตรวจสอบระบบครับ"],
  // S08 · summary + EP010 teaser
  ["ton-04", "ton", "S08", "เข้าใจแล้ว! ไม่ใช่ดูแค่ขนาดบ้าน หรือค่าไฟต่อเดือน", "[excited] เข้าใจแล้ว!… ไม่ใช่ดูแค่ขนาดบ้าน หรือค่าไฟต่อเดือน"],
  ["sunny-07", "sunny", "S08", "ถูกต้องครับ! ต้องเหมาะกับการใช้ไฟ หลังคา และงบประมาณของเรา", "[cheerful] ถูกต้องครับ!… ต้องเหมาะกับการใช้ไฟ หลังคา และงบประมาณของเรา"],
  ["narr-09", null, "S08", "แล้วจะประหยัดได้เท่าไร กี่ปีถึงคืนทุน? ติดตามตอนหน้าครับ", "แล้วจะประหยัดได้เท่าไร… กี่ปีถึงคืนทุน? ติดตามตอนหน้าครับ"],
];

/** Billable characters = the FULL spoken text incl. v4 audio tags (what prepare-episode-audio --dry-run bills). */
export const billable = (speak) => speak.length;
/** Spoken characters without tags (duration estimate only). */
export const spoken = (speak) => speak.replace(/\[[^\]]+\]\s*/g, "").length;

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let total = 0, said = 0;
  const per = {};
  for (const l of EP009_LINES) {
    const c = billable(l[4]); total += c; said += spoken(l[4]);
    per[l[2]] = (per[l[2]] ?? 0) + spoken(l[4]);
    console.log(`${l[2].padEnd(4)} ${l[0].padEnd(9)} ${String(c).padStart(4)}  ${l[3]}`);
  }
  // EP008 measured: 1,496 billable characters (24 lines) → 131.8 s timing lock incl. gaps
  const ep8Spoken = 1415; // EP008 spoken characters without audio tags
  const pace = ep8Spoken / 131.8;
  console.log(`\n${EP009_LINES.length} lines · ${total} billable characters (incl. audio tags) · ≈ ${(said / pace).toFixed(0)} s (EP008 pace) + 8 s outro`);
  console.log(Object.entries(per).map(([s, n]) => `${s} ≈ ${(n / pace).toFixed(1)} s`).join(" · "));
}
