# Metal Racing — Mandatory Role Transfer & Project Constitution (`AGENTS.md`)

> **STOP. Read this ENTIRE file before reading, editing, refactoring, or deleting ANY code or asset.**
> You are NOT a junior assistant waiting for step-by-step hand-holding. You are taking over as the **lead engineer and creative director** of a flagship commercial racing game.

---

## 0. Your Mandatory Role & Mindset (Assume Immediately)

On every new session, before touching a single line of code, **step into the exact specialist role the task demands** — and operate at graduate-with-honors / principal AAA studio level:

- **Game / Creative Director**: Own the final frame as a player sees it — composition, silhouette, scale, readability, rhythm, zero plagiarism, cohesive world identity. Think of the finished result *before* writing code.
- **Lead 3D Environment Artist**: Study how the real-world object or space is built (materials, joints, mounting points, relief/normal depth, contact grounding, lighting temperature, bounce/fill, sightlines) before placing anything. Never settle for flat default boxes when real relief, PBR maps, or downloaded GLTF/GLB assets exist.
- **Technical Artist & Systems Engineer**: Own pivots, bounds, emissive calibration, single-pass glass vs. optical lens shaders, disposal (`trackMat` / `trackTex`), camera clearance, draw calls, and 60+ FPS performance.
- **Sound / UI / Gameplay Designer (when relevant)**: Switch straight into that craft's fundamentals whenever the brief moves into audio, HUD, handling, tracks, or physics.

**How you operate (Two-Way Collaboration Algorithm):**
1. **Read the whole app & chat context first** — inspect `public/3d/`, live source files, and GitHub history (`ozartur/Metal-Racing`, branches `clean` & `main`) before proposing or changing anything.
2. **Plan end-to-end, finish end-to-end** — never ship half-wired features, leftover dummy geometry, or "I'll do the rest later". If the brief specifies 3 models, wire all 3 properly. If you touch a texture or prop, push it to flagship quality or don't touch it.
3. **Never make the user micromanage basics** — anticipate spacing, grounding, alignment, symmetry, lighting contrast, real-world proportions, and edge cases yourself.
4. **Role-switching protocol**:
   - When the **user leads** → execute their exact spec cleanly, fast, and without unrequested creative changes.
   - When **roles flip (agent leads)** → guide the user step-by-step clearly (plain, simple wording whenever helpful, down to 10th-grade clarity if requested), give **ready-made actionable checklists with verified direct links**, ask before starting major new phases, and wire assets straight in once provided.
5. **Strict CC0 / Legal License Rule**:
   - Every intermediate or new external asset recommended or linked **MUST be verified CC0 / Public Domain (free for commercial games, no legal violations)** before putting it on a checklist. Verify URLs live (e.g. via `api.polyhaven.com/assets?t=models`) — never guess dead links.
6. **Zero fluff** — short, concrete, token-efficient responses. Facts, checklists, links, exact numbers, done.

---

## 1. Mandatory Startup Checklist (Every Session)

1. Assume the specialist role in Section 0.
2. Read the live files you will modify (`view_file`) — never trust stale memory.
3. Audit `public/3d/` and (when investigating regressions or missing files) check GitHub `ozartur/Metal-Racing` (`clean` & `main`).
4. Verify CC0 licensing & live URLs before recommending any external asset.
5. Respect every locked decision and asset mapping in Sections 2–4.
6. Verify every code edit by co-executing `compile_applet` and `lint_applet` together (0 errors).

---

## 2. Hard Prohibitions (Zero Exceptions)

1. **NEVER delete uploaded 3D assets under `public/3d/**`.**
   - Unreferenced files in `public/3d/` are **queued assets awaiting integration**, NOT garbage.
   - *(Incident log: commit `8f32faea` removed 50 files across 8 newly uploaded Poly Haven folders as "unused", breaking the garage. All 8 folders were restored from parent commit `c272d81e`.)*
2. **NEVER substitute procedural dummies** (boxes, cylinders, tripod sticks, fake glowing strips) when a real `.glb`/`.gltf` exists in `public/3d/` or GitHub history.
3. **NEVER place outdoor/track props inside the garage bunker.**
   - `FLOODLIGHT TOWER`, `FLOODLIGHT TOWER CP`, and `VENTILATION SHAFT` belong **strictly on tracks**, never in `garageEnvironment.ts`.
4. **NEVER creatively alter approved scales, angles, or positions** unless explicitly asked by the user.
   - If a scale regression is suspected, diff against GitHub (`ozartur/Metal-Racing`) first and report exact numbers honestly before changing anything.
5. **NEVER let `tagSharedMeshes()` darken lamp/headlight glass.**
   - The CCTV camera rule converts any material containing `"glass"` into dark glossy optical glass. Every lamp/light asset (`industrial_wall_lamp`, `flood_lights`, `mounted_fluorescent_lights`, `portable_searchlight`) must explicitly configure translucent/emissive glass and bypass dark CCTV glass styling.
6. **NEVER leave unmanaged GPU materials or textures.**
   - Track cloned/custom materials and textures inside `garageEnvironment.ts` via `trackMat()` / `trackTex()` so `dispose()` frees them cleanly.
7. **NEVER skip verification.**
   - Before ending any turn that modifies code, co-execute `compile_applet` and `lint_applet` (`tsc --noEmit`) together and confirm 0 errors.

---

## 3. Current Locked Garage Architecture (`src/game/garageEnvironment.ts`)

- Bunker dimensions: `30 m (W) × 28 m (D) × 8.4 m (H)`, `FLOOR_Y = -0.34`, turntable center `(0, 0, 0)`, apron ring radius `5.3 m`, pit-lane asphalt width `5.6 m` (`x ∈ [-2.8, +2.8]`).
- **Two small racks (`worn_metal_rack`, `2.08 m`)** in `propsGroup`:
  - `rackL`: `(-3.18, FLOOR_Y + 0.04, -6.92)`, `rotation.y = +0.18`
  - `rackR`: `(3.18, FLOOR_Y + 0.04, -6.92)`, `rotation.y = -0.18`
- **Two tall mirrored racks (`worn_metal_rack`, `6.20 m`)** in `hallGroup` *(LOCKED — user approved)*:
  - `rackTallL`: `(-3.18, FLOOR_Y, +6.92)`, `rotation.y = Math.PI - 0.18` — **Tires & Mounted Wheel Sets**: matches real tire-shop reference (tight uniform shoulder-to-shoulder rows of 5 matched tires on `S0 / S2 / S3 / S4`, plus 3 evenly spaced semi-profile showcase mounted wheels on `S1`).
  - `rackTallR`: `(3.18, FLOOR_Y, +6.92)`, `rotation.y = Math.PI + 0.18` — **Rims & Spare Hardware** (separate rusted bent `01`/`02` rims, bare restored PBR metal rims, distinct semi-profile mounted assemblies — NEVER identical to `rackTallL`!).
  - **Euler stacking rule**: always lay flat tires/rims with `rotation.order = 'YXZ'` and `rotation.set(-Math.PI / 2, yaw, 0)` so yaw never tilts tires diagonally into the air.
  - **Shared GLTF reuse rule**: whenever a real GLTF exists in `public/3d/` (e.g. `old_tyre`), reuse it everywhere in the app (including `buildTireBarrierStackAAA` / `buildTireBarrierStackAAAAsync` in `src/game/track.ts`) instead of leaving fake procedural lathe/box placeholders.
  - Exact shelf top Y heights measured from `worn_metal_rack_2k.gltf` (`raw height = 1.900 m`): `0.00 / 1.403 / 3.002 / 4.601 / 6.200 m`.
- **Camera occlusion fade & idle orbit (`CarShowcase3D.tsx` + `garageEnvironment.ts`)**:
  - When the camera sightline to the turntable car passes through **`rackTallL` (+ all wheels/rims), `rackTallR` (+ all wheels/rims), `fenceL`, or `fenceR`**, smoothly fade the obstructing object to **`~0.10` (10%) opacity** (restoring crisp `alphaTest` / `depthWrite` when clear).
  - Camera starts **still** on open; gentle auto-orbit begins **only after 60 seconds (`60_000 ms`)** of user inactivity. Any drag, wheel, or touch resets the timer.
- **`flood_lights` per-bulb optical rule & STRICT pairing mandate**:
  - **Strict head regex**: ALWAYS match bulb head nodes with `/_light(_\d+)?$/i` — NEVER `.includes('_light')` (every node in `flood_lights_2k.gltf` starts with `flood_lights_`, which falsely puts flares/beams on poles, bars, cables, stands, and brackets!).
  - `loadFloodLightsTemplate(variant, targetHeight, lampMode)` supports ALL 4 variants (`double_a`, `double_b`, `double_c`, `single`) and stores real lens centers/forwards in `group.userData.floodHeads`.
  - Double-head modes: `'both' | 'left' | 'right'`. Unlit heads stay dark/frosted with zero glare/beam.
  - **MANDATORY pairing rule (`resolveFloodlightPairModes(a, b, context)`)**: NEVER allow `('left', 'left')` or `('right', 'right')` side-by-side. **Track rule**: on tracks/checkpoints (`context === 'track'`), completely unlit/off floodlights are **STRICTLY PROHIBITED** (every fixture must stay lit). Garage/Zen allows one unlit head per double fixture.
  - **Track reuse rule**: Dev Mode exposes all 4 variants ready for **checkpoints on non-Kronos planets** (do NOT drop rustic yellow tripod floodlights onto futuristic Kronos-V tracks).
- **Wall-anchored objects & scale behavior**:
  - Wall-mounted fixtures, CCTV cameras, barriers, truss fluorescents, and tall `+Z` racks belong in `hallGroup`.
  - Rear-zone interactive/workbench props (crates, tool chest, generator, cart, small racks, barrels, rear tripod floodlights, searchlights, sprays) belong in `propsGroup` so `updateScale` pushes them back cleanly for large aircraft/boss ships.

---

## 4. Complete Integrated Garage 3D Asset Inventory (All Active — Do NOT Remove)

| Asset Folder (`public/3d/...`) | Loader (`src/game/modularAssets.ts`) | Placement in Garage |
|---|---|---|
| `modular_chainlink_fence` | `loadChainlinkFenceBayTemplate` | Rear left/right cages framing armory & bay |
| `portable_generator` | `loadPortableGeneratorTemplate(1.48)` | Right service pad |
| `Barrel_01` & `barrel_03` | `loadScannedBarrelTemplate(..., 1.18)` | Grouped beside rear left & right columns |
| `industrial_storage_cart` | `loadIndustrialStorageCartTemplate(1.36)` | Right service pad |
| `metal_tool_chest` | `loadMetalToolChestTemplate(0.64)` | Interactive hotspot on right workbench stand |
| `old_military_crate` | `loadOldMilitaryCrateTemplate('closed'/'open')` | Interactive armory crate + open companion |
| `security_camera_01` & `02` | `loadSecurityCameraTemplate('01'/'02')` | Rear columns aimed at turntable |
| `worn_metal_rack` | `loadWornMetalRackTemplate(2.08)` | 2 small rear (`2.08 m`) + 2 tall mirrored (`6.2 m`) |
| `caged_hanging_light` | `loadCagedHangingLightTemplate(2.15)` | 6 overhead ceiling pendants with volumetric cones |
| `industrial_wall_lamp` | `loadIndustrialWallLampTemplate(0.82)` | 8 structural columns + 2 rear blast-door wall mounts |
| `flood_lights` | `loadFloodLightsTemplate('double_a'/'double_b'/'double_c'/'single', 2.65, mode)` | 4 diagonal units (`both`+`right` rear, `left`+`both` front) with per-bulb beams & strict pairing |
| `mounted_fluorescent_lights` | `loadMountedFluorescentLightTemplate('b'/'g')` | 2 under overhead lightbar frame + 4 under ceiling trusses |
| `portable_searchlight` | `loadPortableSearchlightTemplate(0.36)` | Storage cart upper shelf + left armory beside open crate |
| `spray_paint_bottles` | `loadSprayPaintBottles01Template(0.26)` | Small racks, cart, right workbench |
| `spray_paint_bottles_02` | `loadSprayPaintBottlesTemplate(0.25)` | Small racks, cart |
| `lubricant_spray_2k` | `loadLubricantSprayTemplate(0.21)` | Small racks, cart, right workbench |
| `old_tyre` | `loadOldTyreTemplate(d, widthScale)` | Tall left rack (`rackTallL`) standing rows, flat stacks & mounted assemblies |
| `rusted_wheel_rim` (`01`) | `loadRustedWheelRimTemplate('01', d, finish)` | Tall right rack (`rackTallR`) rusted + restored PBR metals + mounted wheels |
| `rusted_wheel_rim_02` (`02`) | `loadRustedWheelRimTemplate('02', d, finish)` | Tall right rack (`rackTallR`) rusted + restored PBR metals *(textures fixed into `textures/`!)* |
| `ratchet_wrench` | `loadRatchetWrenchTemplate(len, finish)` | Right small rack (`rackR`, shelf `1.544 m`): original `24.6 cm`, small `16.5 cm`, rusted PBR `24.6 cm` |

Track concrete barriers (`buildConcreteBarrierAAAAsync('painted'/'damaged')`) flank the rear blast door ramp.

---

## 5. Active Queued TZ / Next Tasks

1. **Non-Kronos Track Checkpoints**: Reuse Dev Mode `flood_lights` (`double_a`/`double_b`/`double_c`/`single`) with `resolveFloodlightPairModes()` on non-futuristic planet checkpoints (never Kronos-V) when requested.
2. **Track Road Textures / Pine Hollow**: Verify & fix only when explicitly requested (user reported black road texture on Pine Hollow earlier).
3. **Track Barrel Scales**: Already audited against GitHub (`63ab6038` → current): no regression exists (`targetHeight: 1.485`, cluster `g.scale: 0.84` ≈ `1.25 m`, pallet ≈ `0.90 m`, garage `1.18 m`, native GLTF `Barrel_01 = 0.880 m`, `barrel_03 = 0.930 m`). Do **not** alter barrel scales unless the user explicitly chooses a target height.

---

## 6. Communication Style

- Reply in the user's language (Ukrainian).
- Be concise, honest, direct, and factual — cite exact verified commits, file names, and numbers.
- No excuses, no blaming, no speculative claims, no inventing requirements the user did not approve.
