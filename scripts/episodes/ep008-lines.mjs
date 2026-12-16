#!/usr/bin/env node
/**
 * EP008 Inverter Comparison — proposed Thai narrative (Stage 1, 2026-12-16, awaiting owner approval).
 * Polished from the owner's brief (section 6): shorter lines, technology-neutral wording.
 * [id, castId|null (narrator), scene, caption text, spoken text (v4 tags; English terms spelled in Thai)]
 * Reused by the Stage 2 builder. Run directly to print billable characters and the duration estimate.
 */
import { pathToFileURL } from "node:url";

export const EP008_LINES = [
  ["narr-o1", null, "A", "บ้านสองหลังนี้ ติดแผงโซลาร์เหมือนกันทุกอย่าง", "[warmly] บ้านสองหลังนี้… ติดแผงโซลาร์เหมือนกันทุกอย่าง"],
  ["narr-o2", null, "B", "10 แผง รวม 5 kWp แดดเท่ากัน", "สิบแผง รวมห้ากิโลวัตต์… แดดเท่ากัน"],
  ["narr-o3", null, "C", "แต่ใช้อินเวอร์เตอร์ต่างกัน", "แต่… ใช้อินเวอร์เตอร์ต่างกัน"],
  ["ton-o1", "ton", "D", "String Inverter กับ Microinverter ต่างกันยังไง?", "[curious] สตริงอินเวอร์เตอร์ กับไมโครอินเวอร์เตอร์… ต่างกันยังไง?"],
  ["sunny-o1", "sunny", "D", "ไปดูกันครับ!", "[cheerful] ไปดูกันครับ!"],
  ["narr-01", null, "S02", "แผงโซลาร์ผลิตไฟ DC แต่เครื่องใช้ไฟฟ้าในบ้านส่วนใหญ่ใช้ไฟ AC", "แผงโซลาร์ผลิตไฟดีซี… แต่เครื่องใช้ไฟฟ้าในบ้านส่วนใหญ่ ใช้ไฟเอซี"],
  ["sunny-01", "sunny", "S02", "อินเวอร์เตอร์จึงทำหน้าที่เปลี่ยน DC เป็น AC ครับ", "อินเวอร์เตอร์ จึงทำหน้าที่เปลี่ยนดีซี เป็นเอซีครับ"],
  ["narr-02", null, "S03", "บ้าน A ต่อแผงหลายแผงเป็นชุด เรียกว่า String แล้วส่งไฟ DC ไปที่อินเวอร์เตอร์ส่วนกลาง", "บ้านเอ… ต่อแผงหลายแผงเป็นชุด เรียกว่าสตริง แล้วส่งไฟดีซี ไปที่อินเวอร์เตอร์ส่วนกลาง"],
  ["narr-03", null, "S04", "บ้าน B มี Microinverter ใต้แผง เปลี่ยนเป็น AC ตั้งแต่บนหลังคา", "ส่วนบ้านบี… มีไมโครอินเวอร์เตอร์อยู่ใต้แผง เปลี่ยนเป็นเอซี ตั้งแต่บนหลังคา"],
  ["sunny-02", "sunny", "S04", "หนึ่งตัวอาจดูแลหนึ่งแผง หรือหลายแผง แล้วแต่รุ่นครับ", "หนึ่งตัว อาจดูแลหนึ่งแผง หรือหลายแผง… แล้วแต่รุ่นครับ"],
  ["ton-01", "ton", "S05", "ถ้ามีเงาต้นไม้บังบางแผงล่ะ?", "[curious] ถ้ามีเงาต้นไม้ บังบางแผงล่ะ?"],
  ["sunny-03", "sunny", "S05", "แผงที่โดนเงาผลิตไฟได้น้อยลงครับ แต่จะกระทบแผงอื่นแค่ไหน ขึ้นกับการต่อแผง Bypass Diode และ MPPT", "แผงที่โดนเงา ผลิตไฟได้น้อยลงครับ… แต่จะกระทบแผงอื่นแค่ไหน ขึ้นกับการต่อแผง บายพาสไดโอด และเอ็มพีพีที"],
  ["narr-04", null, "S05", "Microinverter มักช่วยลดผลกระทบนี้ได้ แต่แผงในเงาก็ยังผลิตได้น้อยกว่า", "ไมโครอินเวอร์เตอร์ มักช่วยลดผลกระทบนี้ได้… แต่แผงในเงา ก็ยังผลิตได้น้อยกว่า"],
  ["narr-05", null, "S05", "String Inverter ที่มีหลาย MPPT หรือใช้ Optimizer ก็ช่วยได้เช่นกัน", "ส่วนสตริงอินเวอร์เตอร์ ที่มีหลายเอ็มพีพีที หรือใช้ออปติไมเซอร์… ก็ช่วยได้เช่นกัน"],
  ["ton-02", "ton", "S06", "แล้วถ้าแผงไหนมีปัญหา จะรู้ได้ยังไง?", "[curious] แล้วถ้าแผงไหนมีปัญหา… จะรู้ได้ยังไง?"],
  ["sunny-04", "sunny", "S06", "Microinverter หลายรุ่นดูได้รายแผงครับ ส่วน String Inverter มักดูได้ระดับระบบหรือระดับ String", "ไมโครอินเวอร์เตอร์หลายรุ่น ดูได้รายแผงครับ… ส่วนสตริงอินเวอร์เตอร์ มักดูได้ระดับระบบ หรือระดับสตริง"],
  ["narr-06", null, "S06", "แต่อินเวอร์เตอร์ส่วนกลาง เข้าถึงเพื่อดูแลได้ง่ายกว่าอุปกรณ์บนหลังคา", "แต่อินเวอร์เตอร์ส่วนกลาง… เข้าถึงเพื่อดูแลได้ง่ายกว่าอุปกรณ์บนหลังคา"],
  ["narr-07", null, "S07", "String Inverter มักมีต้นทุนเริ่มต้นต่ำกว่า เหมาะกับหลังคาที่แดดสม่ำเสมอ", "สตริงอินเวอร์เตอร์ มักมีต้นทุนเริ่มต้นต่ำกว่า… เหมาะกับหลังคาที่แดดสม่ำเสมอ"],
  ["sunny-05", "sunny", "S07", "Microinverter อาจเหมาะกับหลังคาหลายทิศ หรือมีเงาบางช่วงครับ", "ส่วนไมโครอินเวอร์เตอร์ อาจเหมาะกับหลังคาหลายทิศ… หรือมีเงาบางช่วงครับ"],
  ["ton-03", "ton", "S07", "แล้วถ้าอยากเพิ่มแบตเตอรี่ล่ะ?", "[curious] แล้วถ้าอยากเพิ่มแบตเตอรี่ล่ะ?"],
  ["sunny-06", "sunny", "S07", "ต้องเช็กว่าอินเวอร์เตอร์กับแบตเตอรี่เข้ากันได้ครับ แต่ละระบบต่อแบตเตอรี่ต่างกัน", "ต้องเช็กว่าอินเวอร์เตอร์กับแบตเตอรี่ เข้ากันได้ครับ… เพราะแต่ละระบบ ต่อแบตเตอรี่ต่างกัน"],
  ["ton-04", "ton", "S08", "เข้าใจแล้ว! ไม่มีแบบไหนดีที่สุด ต้องเลือกให้เหมาะกับบ้านเรา", "[excited] เข้าใจแล้ว! ไม่มีแบบไหนดีที่สุด… ต้องเลือกให้เหมาะกับบ้านเรา"],
  ["sunny-07", "sunny", "S08", "ถูกต้องครับ! ต้องออกแบบตามหลังคาและการใช้ไฟของแต่ละบ้าน", "[cheerful] ถูกต้องครับ! ต้องออกแบบตามหลังคา และการใช้ไฟของแต่ละบ้าน"],
  ["narr-08", null, "S08", "แล้วบ้านเราควรติดโซลาร์กี่ kW? ติดตามตอนหน้าครับ", "แล้วบ้านเรา ควรติดโซลาร์กี่กิโลวัตต์?… ติดตามตอนหน้าครับ"],
];

/** Billable characters = the FULL spoken text incl. v4 audio tags (what prepare-episode-audio --dry-run bills). */
export const billable = (speak) => speak.length;
/** Spoken characters without tags (duration estimate only). */
export const spoken = (speak) => speak.replace(/\[[^\]]+\]\s*/g, "").length;

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let total = 0, said = 0;
  const per = {};
  for (const l of EP008_LINES) {
    const c = billable(l[4]); total += c; said += spoken(l[4]);
    per[l[2]] = (per[l[2]] ?? 0) + spoken(l[4]);
    console.log(`${l[2].padEnd(4)} ${l[0].padEnd(9)} ${String(c).padStart(4)}  ${l[3]}`);
  }
  // EP007 measured: 1,715 billable (1,613 spoken) characters → 143.2 s timing lock incl. gaps
  const pace = 1613 / 143.2;
  console.log(`\n${EP008_LINES.length} lines · ${total} billable characters (incl. audio tags) · ≈ ${(said / pace).toFixed(0)} s (EP007 pace) + 8 s outro`);
  console.log(Object.entries(per).map(([s, n]) => `${s} ≈ ${(n / pace).toFixed(1)} s`).join(" · "));
}
