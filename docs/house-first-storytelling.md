# House-first visual storytelling (production standard)

**Approved by the owner 2026-12-08** (EP006 re-cut: narrative, camera plan, cover 2). Applies to EP006 and every
later episode (EP007 onward). EP001–EP005 are NOT re-rendered unless the owner asks.

The house and its rooftop solar system are the primary visual subject. Sunny and Ton support the explanation; they
do not replace the house. Approved assets, the V3 energy-flow standard, colours and the rules engine are unchanged.

## 1. Mandatory opening (configurable per episode)

| Time | Picture | Sound |
|---|---|---|
| 0–3 s | Whole house + rooftop panels, elevated three-quarter (`house-aerial`). No logo intro. | Narration starts immediately: the situation (e.g. "บ้านหลังนี้ติดตั้งโซลาร์เซลล์ขนาด 5 kWp") |
| 3–6 s | One continuous move toward the relevant part (`aerial-to-roof` / `roof-orbit`); values pinned in place | The main question, short Thai hook on screen |
| 6–10 s | System reveal: `cutaway-reveal` (equipment → whole cutaway) with live V3 flows | The core question |
| 10–15 s | `house-to-characters`: Sunny and Ton in front of the house (house behind them) | Sunny leads straight into the explanation |

Narration, camera, lighting and electrical states are episode data. Real Thai narration runs ≈ 10.5 characters/s
(narrator): keep the four opening lines ≈ 200–240 characters to stay near 15 s; shorten wording rather than speeding
up a voice.

## 2. Camera presets (`src/engine/cameras/shots.ts`)

Smooth eased moves (`moveShot`): position, look target and lens blend from a start framing around `subject` to an end
framing around `subject2`. `params.start` / `params.end` (`distance`, `height`, `azimuth`, `fov`) and `lookLift`
override the preset. To chain moves without a jump, start each shot with the previous shot's end framing.

| Preset | Use |
|---|---|
| `house-aerial` | full-house aerial, slow drift |
| `aerial-to-roof` | house (subject) → panels (subject2) |
| `roof-orbit` | rooftop solar orbit (also time-lapse scenes) |
| `front-exterior` | low cinematic front view; characters may stand in the foreground |
| `cutaway-reveal` | close on equipment → whole cutaway; also roof → inverter → battery → appliance chains |
| `house-zoom-out` | room / equipment / characters → full house |
| `house-to-characters` | house front → two-shot of the characters |

Day progression: `lighting.transitions` (e.g. golden-hour → midday-sun → golden-hour); night backup uses the approved
`night` / `power-outage` presets (EP004 pattern).

## 3. Information in the environment (`world-tag` overlay)

`{ kind: "world-tag", world: <anchor name | [x,y,z]>, text, value?, lift?, style?: "large", color? }` pins a Thai label
to a 3D point (panels, inverter, battery, appliance, meter) and projects it with the scene camera every frame.
`value` reads the simulation, never typed numbers: `pvKw`, `pvRatedKw`, `houseKw`, `inverterKw`, `gridKw`,
`batteryKw`, `batterySoc` (`{v}` in `text` is replaced). Timing (`from` / `onLine` / `untilLine`) gives progressive
disclosure. Two tags on one point: different `lift`. Large panels (graphs, bill cards) stay for ideas that need them.

## 4. Screen-time targets (flexible)

House exterior + cutaways ≈ 40 % · equipment + energy flows ≈ 25 % · characters ≈ 20 % · graphics on their own ≈ 15 %.
Living-room / character scenes are for character beats only. Return to the full house regularly (e.g. a
`house-zoom-out` at the end of a scene or on the teaser). One visual change per concept. Do not lengthen episodes.

## 5. Covers (`SceneCover`, `src/compositions/SceneCover.tsx`)

Full house or cutaway, panels prominent, short Thai headline (≤ 3 lines), strong contrast, relevant equipment, the
official logo PNG unmodified. Characters never cover the house. 9:16, 4:5 and 16:9 are composed separately (own
camera per aspect; `scripts/episodes/build-ep006-hf-cover-scenes.mjs` is the pattern) and stay inside the safe areas.

## 6. Review checklist (before any draft is sent)

- Opening: house at frame 0, no logo intro, narration from the first second, cutaway by ≈ 10 s, characters by ≈ 15 s.
- Frames checked every 3 s: no panel or tag over a character's face, no tag collisions, tags inside the safe area.
- Every world-tag value comes from the simulation; illustrative values labelled (จำลอง / ค่าตัวอย่าง).
- Screen-time split noted on the dashboard.

## 7. Performance tracking

The dashboard's "Performance tracking" section compares house-first vs character-first openings using ONLY real
YouTube Studio data from the owner (or an authorised connection): views at 24 h / 72 h / 7 d, engaged views, stayed vs
swiped, average view duration and %, retention at 3 / 10 / 30 s, likes, comments, subscribers, opening style, cover,
duration. Missing numbers stay empty; never estimate or invent them.
