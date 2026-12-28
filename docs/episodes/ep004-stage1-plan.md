# EP004 — Stage 1 production plan (awaiting owner approval)

**Episode:** EP004 · `Hybrid_Blackout` · proposed id `ep004-hybrid-blackout`
**Thai title:** ไฟดับแล้ว ระบบ Hybrid ยังจ่ายไฟให้บ้านได้ไหม?
**Status:** Stage 1 (research and plan) presented in the Claude production dashboard on 2026-12-04.
Stage 2 (engine, data, voice dry run) does not start until the owner approves.

The full plan lives in the Claude dashboard: research and sources, the Thai narrative, the storyboard
with real reference frames, electrical states, the SOC timeline, components, timing, estimates and
decisions D1–D10. This file keeps the main decisions next to the code.

## Reference frames

`scripts/episodes/build-ep004-reference.mjs` → `src/episodes/review/ep004-reference.json`
(8 single-frame scenes, approved assets and today's engine only). Render them with
`node scripts/render-stills.mjs` (the output is git-ignored).

## Illustrative system (example, not a product)

| Item | Value |
|---|---|
| PV | 5 kWp |
| Hybrid inverter | 5 kW |
| Backup output limit | 5 kW (a separate setting from the battery's power limit) |
| Battery | 10 kWh nominal, SOC 20–100 %, charge/discharge 5 kW, 95 % / 95 % |
| Mode | self-use, export disabled |

## Story clock and SOC (D3)

| Time | Event | SOC |
|---|---|---|
| 12:55 | Normal operation: PV 3 kW, house 4 kW, battery discharging 1 kW | 50 % |
| 13:00 | Outage, isolation, backup starts; charging 2 kW | 50 % |
| 15:00 | Charging 1 kW | 88 % |
| 16:16 | Battery full; 1 kW of PV curtailed | 100 % |
| 16:16–18:00 | Battery held at 100 % (assumption: PV covers the 1 kW load) | 100 % |
| 18:00–01:36 | Battery supplies 1 kW: (100−20) % × 10 kWh × 0.95 = 7.6 kWh, so 7.6 h | → 20 % |
| 01:36 | Reserve reached; backup stops | 20 % |
| 03:00 | Grid returns; system checks the grid (example delay: 5 min) | 20 % |
| 03:05 | Grid reconnected; no grid charging in this example | 20 % |

## S05 (overload) is a separate, labelled whole-house example (D2)

The S04 house wires only essential loads to backup. The S05 overload (6 kW demand against a 5 kW
limit) is shown as a separate example card for a whole-house backup system. The behaviour is
configurable (`trip` / `limit`) and depends on the equipment.

## Engine extensions proposed (D8)

All of these are generic, and the defaults keep EP001–EP003 output identical:

- `backup.maxOutputKw`
- `backup.reserveSoc`
- `backup.overload` (`trip` | `limit`)
- `backup.wiring` (`essential` | `whole-house`)
- `backup.pvWithoutBattery`
- grid status `restoring`, with a reconnection delay
- new outputs: requested vs served demand, unserved (essential / non-essential), PV curtailed, grid
  isolated, backup status

## Claims

Thai MEA/PEA/ERC clauses on backup isolation and reconnection were not confirmed in this session.
Every EP004 claim starts as `needs-human-review`, and the narration stays general ("ตัวอย่าง",
"ขึ้นอยู่กับอุปกรณ์และการติดตั้ง"). The episode gives no DIY wiring guidance.
