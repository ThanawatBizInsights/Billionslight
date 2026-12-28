#!/usr/bin/env node
/**
 * EP010 Solar Savings & Payback — proposed Thai narrative (Stage 1, 2026-12-22, awaiting owner approval).
 * Polished from the owner's brief: one value at a time; every number comes from the finance engine
 * (src/engine/energy-flow/finance.ts, Mode A). ฿4.50/kWh is an ILLUSTRATIVE avoided rate, never "the official tariff".
 * Export revenue = 0 (Zero Export); the bill never disappears; a battery does not automatically pay back faster.
 * [id, castId|null (narrator), scene, caption text, spoken text (v4 tags; numbers and English terms spelled in Thai)]
 * Run directly to print billable characters and the duration estimate.
 */
import { pathToFileURL } from "node:url";

export const EP010_LINES = [
  // A–D · house-first opening (0–15 s)
  ["narr-o1", null, "A", "บ้านหลังนี้ติดโซลาร์ 5 kWp ต้นทุนการติดตั้ง 150,000 บาท", "[warmly] บ้านหลังนี้ ติดโซลาร์ห้ากิโลวัตต์พีก… ต้นทุนการติดตั้ง หนึ่งแสนห้าหมื่นบาท"],
  ["narr-o2", null, "B", "แล้วกี่ปี ถึงจะคืนทุน?", "แล้วกี่ปี… ถึงจะคืนทุน?"],
  ["ton-o1", "ton", "C", "ติดแล้ว ค่าไฟจะหายไปเลยไหม?", "[curious] ติดแล้ว… ค่าไฟจะหายไปเลยไหมครับ?"],
  ["sunny-o1", "sunny", "D", "ไม่หายทั้งหมดครับ! ประหยัดเท่าไร ขึ้นกับไฟโซลาร์ที่เราใช้ได้จริง", "[cheerful] ไม่หายทั้งหมดครับ!… ประหยัดได้เท่าไร ขึ้นกับไฟโซลาร์ที่เราใช้ได้จริง"],
  // S02 · available vs used (cutaway)
  ["narr-01", null, "S02", "ตัวอย่างนี้ 5 kWp ผลิตได้ราววันละ 20 หน่วย (kWh)", "ตัวอย่างนี้… ห้ากิโลวัตต์พีก ผลิตได้ราววันละยี่สิบหน่วย หรือยี่สิบกิโลวัตต์ชั่วโมง"],
  ["sunny-01", "sunny", "S02", "บ้านนี้ใช้ได้จริง 70% คือ 14 หน่วยต่อวันครับ", "บ้านนี้ใช้ได้จริง เจ็ดสิบเปอร์เซ็นต์… คือวันละสิบสี่หน่วยครับ"],
  ["narr-02", null, "S02", "อีก 6 หน่วย ถ้าเป็น Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง", "อีกหกหน่วย… ถ้าเป็นระบบซีโร่เอ็กซ์ปอร์ต อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ได้ผลิตออกมาแล้วทิ้ง"],
  // S03 · savings at the meter
  ["ton-01", "ton", "S03", "แล้วประหยัดได้เท่าไรครับ?", "[curious] แล้วประหยัดได้เท่าไรครับ?"],
  ["sunny-02", "sunny", "S03", "สมมติค่าไฟที่ลดได้หน่วยละ 4.50 บาท 14 หน่วย = วันละ 63 บาทครับ", "สมมติค่าไฟที่ลดได้ หน่วยละสี่บาทห้าสิบสตางค์… สิบสี่หน่วย ก็วันละหกสิบสามบาทครับ"],
  ["narr-03", null, "S03", "ปีละ 22,995 บาท เฉลี่ยเดือนละราว 1,916 บาท", "ทั้งปี… สองหมื่นสองพันเก้าร้อยเก้าสิบห้าบาท เฉลี่ยเดือนละราวหนึ่งพันเก้าร้อยสิบหกบาท"],
  // S04 · twin houses, before / after (energy charge only)
  ["narr-04", null, "S04", "บ้านใช้ไฟเดือนละ 600 หน่วย โซลาร์แทนได้ 420 ยังต้องซื้ออีก 180 หน่วย", "บ้านที่ใช้ไฟเดือนละหกร้อยหน่วย… โซลาร์แทนได้สี่ร้อยยี่สิบ ยังต้องซื้อไฟอีกร้อยแปดสิบหน่วย"],
  ["sunny-03", "sunny", "S04", "คิดเฉพาะค่าพลังงาน 2,700 เหลือ 810 บาท ประหยัด 1,890 บาทครับ", "คิดเฉพาะค่าพลังงาน… จากสองพันเจ็ดร้อย เหลือแปดร้อยสิบบาท ประหยัดหนึ่งพันแปดร้อยเก้าสิบบาทครับ"],
  // S05 · payback timeline
  ["narr-05", null, "S05", "หักค่าดูแลปีละ 1,500 บาท เหลือประหยัดสุทธิปีละ 21,495 บาท", "หักค่าดูแลปีละหนึ่งพันห้าร้อยบาท… เหลือประหยัดสุทธิ ปีละสองหมื่นหนึ่งพันสี่ร้อยเก้าสิบห้าบาท"],
  ["sunny-04", "sunny", "S05", "150,000 ÷ 21,495 ≈ 7 ปี นี่คือระยะเวลาคืนทุนครับ", "หนึ่งแสนห้าหมื่น หารสองหมื่นหนึ่งพันสี่ร้อยเก้าสิบห้า… ประมาณเจ็ดปี นี่คือระยะเวลาคืนทุนครับ"],
  // S06 · highlight: three houses, same system, cost and sun
  ["narr-06", null, "S06", "สามบ้าน ระบบ ราคา และแดดเท่ากัน แต่ใช้ไฟโซลาร์ได้จริง 40%, 70% และ 100%", "สามบ้านนี้ ระบบ ราคา และแดดเท่ากัน… แต่ใช้ไฟโซลาร์ได้จริง สี่สิบ เจ็ดสิบ และร้อยเปอร์เซ็นต์"],
  ["sunny-05", "sunny", "S06", "ระยะเวลาคืนทุนจึงต่างกัน ราว 13, 7 และ 5 ปีครับ", "ระยะเวลาคืนทุนจึงต่างกัน… ราวสิบสาม เจ็ด และห้าปีครับ"],
  // S07 · battery and real-world factors
  ["ton-03", "ton", "S07", "ถ้าเพิ่มแบตเตอรี่ จะคืนทุนเร็วขึ้นไหม?", "[curious] ถ้าเพิ่มแบตเตอรี่… จะคืนทุนเร็วขึ้นไหมครับ?"],
  ["sunny-06", "sunny", "S07", "ไม่เสมอไปครับ แบตเตอรี่มีต้นทุนเพิ่ม ต้องคำนวณแยกให้ดี", "ไม่เสมอไปครับ… แบตเตอรี่มีต้นทุนเพิ่ม ต้องคำนวณแยกให้ดี"],
  ["narr-08", null, "S07", "ตัวเลขจริงยังขึ้นกับอัตราค่าไฟ ค่า Ft การเสื่อมของแผง และค่าเปลี่ยนอุปกรณ์", "ตัวเลขจริง… ยังขึ้นกับอัตราค่าไฟ ค่าไฟฟ้าผันแปร การเสื่อมของแผง และค่าเปลี่ยนอุปกรณ์"],
  // S08 · summary + EP011 teaser
  ["sunny-07", "sunny", "S08", "ผลตอบแทนจากการลงทุน ต้องดูทั้งต้นทุน ไฟที่ใช้ได้จริง และค่าใช้จ่ายตลอดอายุครับ", "[cheerful] ผลตอบแทนจากการลงทุน… ต้องดูทั้งต้นทุน ไฟที่ใช้ได้จริง และค่าใช้จ่ายตลอดอายุครับ"],
  ["narr-09", null, "S08", "ตอนหน้า แผงโซลาร์มีกี่แบบ เลือกอย่างไรดี? ติดตามครับ", "ตอนหน้า… แผงโซลาร์มีกี่แบบ เลือกอย่างไรดี? ติดตามกันครับ"],
];

/** Billable characters = the FULL spoken text incl. v4 audio tags (what prepare-episode-audio --dry-run bills). */
export const billable = (speak) => speak.length;
/** Spoken characters without tags (duration estimate only). */
export const spoken = (speak) => speak.replace(/\[[^\]]+\]\s*/g, "").length;

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let total = 0, said = 0;
  const per = {};
  for (const l of EP010_LINES) {
    const c = billable(l[4]); total += c; said += spoken(l[4]);
    per[l[2]] = (per[l[2]] ?? 0) + spoken(l[4]);
    console.log(`${l[2].padEnd(4)} ${l[0].padEnd(9)} ${String(c).padStart(4)}  ${l[3]}`);
  }
  // EP009 measured: 23 lines, 1,573 billable characters → 143.2 s timing lock incl. gaps
  const ep9Spoken = 1492; // EP009 spoken characters without audio tags (measured with spoken())
  const pace = ep9Spoken / 143.2;
  console.log(`\n${EP010_LINES.length} lines · ${total} billable characters (incl. audio tags) · ≈ ${(said / pace).toFixed(0)} s (EP009 pace) + 8 s outro`);
  console.log(Object.entries(per).map(([s, n]) => `${s} ≈ ${(n / pace).toFixed(1)} s`).join(" · "));
}
