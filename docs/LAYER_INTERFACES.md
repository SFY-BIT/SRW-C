# AuroraCircuit · 三层接口清单（引擎 / 游戏 / 角色）

> **目的**：新角色书写时「直接调用插入」的稳定接口总账。依赖方向强制为：角色层 →（调用）→ 游戏层 →（装配）→ 引擎层；引擎与游戏层**不得**反向点名任何角色。
> **分级**：✅ 稳定（新角色可直接依赖）｜⚠️ 半稳定（存在但按机表/行为钩子形态，新机需登记）｜🧩 计划中（债，见 `UNIT_ISSUES_MEMO.md` 第六章）。
> 更新：2026-12-07。登记连射、取消派生、AI 倾向、角色钩子、验证产物，以及多枪口连发、多道照射差异化、出膛偏航、纯冲击波招式与光束式长尾迹。

---

## 〇、三层定义与依赖规则

| 层 | 目录 / 文件 | 职责 | 允许的依赖 |
|---|---|---|---|
| **引擎层** | `web/combat.js` `weapons.js` `locomotion.js` `combat-pacing.js` `projectile-contact.js` `arena-*.js` `input.js` `ai.js` `unit-hooks.js` `exvs-unit-schema.js` | 60 Hz 模拟、判定、机动、AI、输入、机体 Schema | 通过 `unit-hooks.js` 读取行为；共享 Match 入口先加载游戏组装清单；禁止新增机名分支与硬编码数值 |
| **游戏层** | `web/main.js` `game-units.js` `fighter-packages.js` `ex-packages.js` `package-schema.js` `stage-packages.js` `online.js`；`scripts/`（serve/package/official-source/test-game） | 官包装载、目录校验、房间与分发、测试数据装配 | `game-units.js` 负责装配阶段的角色注册，其余游戏逻辑通过公开接口使用角色数据 |
| **角色层** | `web/<id>.js`（行为+作者源）、`assets/packages/<pkg>/fighters/<id>/`（moves.json 数据）、各呈现按机表 | 单机数据、单机机制、表现 | 可调用引擎/游戏层公开接口（本清单第 一/二 节） |

---

## 一、角色层可直调的 ✅ 稳定接口

### A. Schema 编写接口（`web/exvs-unit-schema.js`，作者源唯一入口）

| 接口 | 用途 |
|---|---|
| `defineUnit(spec)` | 机体骨架：cost/hp/boost/速度/觉醒/红锁/physics/handling/moves/mecha，自动填 `COST_PRESETS` 与 `schemaVersion` |
| `defineShot(moveId, opts)` | 射击槽（主/CS/副/特射）：默认值已按阿尔法基准（诱导 1.25/28F、副特射 1.0/26F、回弹 180F） |
| `defineMelee(opts)` / `defineMeleeBranch(dir, opts)` / `defineUtilityMove(id, opts)` | 格斗链与特格（零伤 utility 必走 defineUtilityMove） |
| `validateUnitSchema(def)` | 结构校验（startup/active≥1、main/melee 存在等） |
| `balanceEnvelopeIssues(def)` | **强度参照检查**（只提示，不拦截）：对照 `BALANCE_BASELINE`（一台参照机型的各槽数值：伤害 / 判定 / 诱导 / 弹药；状态类参照：冻结 150F、自切诱导 60F、隐身 180F、爆风 7m、麻痹 76F；派生招 `cancel_derive` 合并覆盖后按路线槽位与源槽位分别检查）。返回非空表示这些数值高于参照范围，回去对照备忘录第二章的超模样例核对是不是有意设计。参照不是上限，用法见 `NEW_CHARACTER_WORKFLOW.md` 第二章第 6 条 |
| `DEFAULT_PHYSICS` / `DEFAULT_HANDLING` / `burstProfile` / `DEFAULT_BURST_PROFILES` | 物理/手感/觉醒档默认 |

### B. 引擎按字段消费的数值接口（moves.json / def 上的「合法键」）

引擎不认机名，只认以下字段（写进 moves.json 即生效；完整默认值见 `assets/game-data.json` 的 defaults 与 `exvs-unit-schema.js`）：

* **通用**：`damage` `down_value` `hitstun_ticks_override` `hitstop_ticks_override` `stun_kind` `applies_stun_ticks` `damage_correction_per_hit_pct` `lifesteal_pct` `distracted_ticks` `dispirited_ticks` `absorption` `ember` `knockback_speed_mps` `launch_speed` `shot_push_mps`
* **射击**：`projectile_speed/initial_speed/accel_start_ticks/accel_mps2/max_speed/range/radius/span` `visual_size_scale` `visual_color` `projectile_visual_style` `burst_count/interval/spread` `homing_turn_rate/pitch/start/end/max_angle/break_immune` `is_beam` + `beam_count/length/radius/tick_interval/damage_per_tick/tracks_target/track_*/blocked_by_terrain/sweep*/converge/holds_altitude` `spiralVolley` `shockwave_at/radius/damage/down_value` `blast_ticks/growth` `airburst_range_m` `is_ashidome`(+`ashidomeSlide`) `emptyReload`
* **弹幕/浮游**：`funnel_count/orbit_radius/lifetime/volley_count/volley_interval/shot_damage/free_roam/drift_speed/jitter_interval/cone_half_angle/orbit_guard` `wingArray` `prismVolley`+`prism_snap_ticks/prism_follow_damage` `places_trap`
* **状态**：`applies_freeze`+`freeze_duration_ticks/freeze_speed_mult` `damage_mult_vs_frozen` `applies_lock_break`+`lock_break_duration_ticks` `startupLockBreak` `sustainedLockBreak` `cloak_ticks` `super_armor_start/end` `invincible_start/end` `syncDamageMult`（+`syncDuration`） `cloneDamage/cloneDown`
* **移动射击**：`walk_fire`（BR 类移动射击：转向射击不清零地面移动，EXVS 移動撃ち；与 `is_ashidome` 并存时以足止为主，不要同时写）
* **固定枪口**（2026-12-06）：`muzzle_port { side, height, reach }`——`bolt()` / `beamOrigin()` 在默认枪口链之前优先消费；缺省时连发会奇数发换边。复数形式 `muzzle_ports [ … ]` 让连发第 i 发取 `muzzle_ports[i % length]`，同一招的弹体可从多个枪口逐发交替出膛
* **多道照射差异化**（2026-12-06）：`beam_spread_offsets_deg` / `beam_radii_m` / `beam_colors` / `beam_cross_section`——`beam_count` 大于 1 时按第 i 道取偏航角、半径、染色与截面 `[宽, 薄]`（扁平截面用显式基向量保证宽边水平）；缺省时各道沿用单道默认值
* **出膛偏航**（2026-12-06）：`launch_side_deg [ … ]`——与 `muzzle_ports` 共用索引空间，弹体出膛时相对瞄准方向偏航，配合诱导折回形成「外抛再折返」；不写则直指目标
* **纯冲击波招式**（2026-12-06）：带 `shockwave_at` 且既无 `damage` 也无 `down_value` 的招式不生成弹体——自身展开的冲击波/领域只做麻痹与击退，不会再向外抛出一发
* **取消派生**（2026-12-06）：`cancel_derive { <route>: { …覆盖字段 } }`——`prepare()` 末由 `prepareCancelDerive()` 把派生招实体化为 `source.derived[route]`（`{ ...目标招, ...覆盖, move_id }`），取消路线上 `available()` / `planMove()` 改用它，预热审计同步遍历；`no_ammo_cost: true` 的招不扣弹舱、不触发路线武装冷却；招式被取消时（`a.move !== m`）尚未出膛的 `pending` 连发直接作废，所以取消窗可以早于最后一发出膛——接取消时剩余连发不再补发（2026-12-07）
* **格斗派生分支**（2026-12-08）：`nextMeleeBranches { <dir>: <move> }`——在任意格斗（含方向分支）命中后的取消窗内按 `<dir>` + 格斗优先走该方向派生，否则回退 `nextMelee`；`combat-pacing.js` 与 `combat-warmup.js` 同步遍历该表。
* **保留动作的快速落地与高度接地判定**（2026-12-08）：`rapidLandingKeepMove: true` + `fastFallSpeed`——在空中发动时全程保持急降且触地不打断招式；搭配 `groundTechMaxHeightM` 与 `moveHooks` 的 `onLand / onEnd` 实现一定高度内触发接地回复 Boost、超出高度只落回地面不接地。
* **机动/位移**：`directional_dash`+`dash_direction_mode/dash_distance/dash_multi_hit` `fireDuringDash`+`dashFireDelay`（按 `burst_count` / `burst_interval_ticks` / `burst_spread_angle_deg` 连发；分支继承父招的连发字段，单发分支须显式 `burst_count: 1`） `rush_distance/speed`+`stop_on_contact` `travel{...}` `teleport_strike`+`gap/origin_style` `rapidLanding`/`fastFallSpeed`
* **格斗追击 / 续滑**（2026-12-06）：红锁内普通格斗的追击窗口是起手段加 active 前 `2` 帧（分支格只在起手段），追击中起手段最多保持 `24` 帧（`meleeChaseTicks`）。窗口结束后若仍在追踪且未贴身，active 段沿出手方向以 `max(16, melee_lunge_speed × .56)` 续滑到 active 段结束；不重新诱导，Step 切锁即停。带 `directional_dash` / `rush_distance_m` / `travel.approach` / `meleeBranch` 的招式不走这条分支。格斗红锁取 `red_lock_melee_range_m || red_lock_range_m || 35`；红锁外照常起手、原地挥空。
* **防御/槽位结构**：`frontShieldGuard`+`shield_radius_m` `counter_window_start/end/stun_ticks/riposte_damage/frontCounter` `noStepCancel`+`dashCancelAfter` `ammo_max/recover_ticks/cooldown_ticks/emptyReload` `cancel_window_start/end`+`cancel_routes`+`switchTargetOnCancel`/`breaksRedLockInheritance` `bufferCancelRoutes` `skillCancel` `melee_followup` `nextMelee`/`nextStage`/`onHitRush`/`branch`/`extraBranches`/`branches{dir}` `field_*` `dome_*` `bind_range_m` `deploy_*`
* **AI/装配提示**：`aiRange` `paceClass`（引擎自动分类） `red_lock_range_m`（槽位级）。机体顶层 `aiProfile { gun, blade, special, dash }` 为四项倾向，各项接受数值、输入名或算式元组。输入名为 `distance / hp / boost / mid / melee / targetLanding / targetStunned / targetDistracted / targetShielding`，其中 `hp` / `boost` 为比例，`mid` / `melee` 分别是中距和近距权重。二元运算用 `[op, lhs, rhs]`，支持 `+ - * < > and or`，条件用 `["if", condition, yes, no]`。缺省四项依次为 `mid / melee / mid / boost`。

### C. 稳定的运行时/测试接口

| 接口 | 位置 | 用途 |
|---|---|---|
| `new Match(data, ids, stage)` / `match.tick(inputs)` / `match.events` | `web/combat.js` | 无头模拟；`prepare()` 装配后 kit 即最终值 |
| `prepare(data)` | `web/combat.js` | defaults 合并 + rules/补正 + 分支生成 + 链簿记（幂等；`legacyRoster` 已退役） |
| `loadGame()` | `scripts/test-game.mjs` | 测试/离线工具的官方包装配器（同步） |
| `Cpu(level, rng)` | `web/ai.js` | 0–4 级 AI（4=Nightmare） |
| `SORTIE_READY_TICKS`、`CHARGE_TICKS`、`DOWN_LIMIT` | `combat-pacing.js` / `ranged-rules.js` | 常量契约 |
| 预热审计 | `web/combat-warmup.js` | 新机招式树必须可被完整遍历（着色器预热零缺口） |

---

## 二、⚠️ 半稳定接口（新机需要「补表/登记」的插入点）

### A. 行为钩子

行为模块调用 `registerUnitHooks(id, hooks)`，登记进 `game-units.js`。浏览器、联机房间和 Node 测试共用 `combat.js` 的 Match 入口，组装在模块初始化时完成。普通官包数据与 EX 模板沿既有路径装载。

| 取用接口 | 接线时机 | 示例 |
|---|---|---|
| `unitHooks(defOrId)` | 角色或行为模板级装配。传定义时优先取 `behaviorId`，传字符串时精确按 ID 取。 | `prepareDefinition`（莉莉）、`prepareKit`（阿米娅、却月）、`preparePacing`（希尔薇）、`blockHit`（衡司）、`resetUnit / canUseMove / spendUnitMove / tickUnit / transformMove`（丁吉尔苏） |
| `moveHooks(move)` | 按 `moveVariants[move.variant]` 登记招式生命周期。 | `beforeStart / release / releaseAfterLock / advanceTravel / advanceStrike / recordHit / ward / onLand / onEnd` |
| `weaponHooks(weapon)` | 按 `weaponTypes[weapon.type]` 登记发射后物件生命周期。 | `advance(world, weapon, age, services)`，部件、领域、反射回弹使用该入口 |

优先用第一章的声明式字段。确有独立机制时，在角色模块实现并登记现有钩子。发射与物件推进可接收通用枪口、瞄准和投射物接口。注册表拒绝同一键下的同名钩子。弹道盾盘、区域场效、武器接触分别归 `projectile-wards.js`、`area-field.js`、`blade-contact.js`，埃莉诺印记、模型外观归 `eleanor-art.js`。

### B. 呈现层按机表（新机接线清单，Stage 4 的 18 处）

| 表（文件） | 键 | 缺失后果 |
|---|---|---|
| `cameraProfiles`（action-camera.js） | id | 觉醒/特写机位回退（ak 曾漏） |
| `beamDyes`（projectile-beam.js） | id | 光束染色回退为白 |
| `characterElements`（hit-impact.js） | id | 命中主题 undefined |
| `ribbonStyles`（weapon-ribbon.js） | id | 剑光条默认 |
| `hit-impact.js styleElements` | visual_style | 特定弹样式火花 |
| `move-style.js poses` / `choreography.js`（carriage/pose/worldGazeRigs） / `directional-choreography.js` | id 或 variant | 站姿/携械/待机 |
| `skill-choreography.js`（skillBook/scoreFor/sequenceAt） | variant | 招式演出/评分 |
| `skill-fx.js` / `held-gear.js`（枪口/握持/变形） / `projectile-models.js`（art/wakes，经 `projectile_visual_style`） | style/variant | 拖尾/火花/模型回退 |
| `bolt-shape.js`（contactKind → 造型） / 角色专属表现模块（如 `zeus-fx.js` 冲刺尾迹） / `view.js` 的 `pressureBurst` 门控 | kind / variant | 弹体造型回退为默认、冲刺尾迹不出现、自身展开的冲击波不染色 |
| `shot-particles.js`（`trailHistory` / `trailPath` 独立长尾迹历史、`TRAIL_BEAM` 光束式尾迹，经 `projectile-models.js` 的 `wakes[...].beam`） | kind / style | 长拖尾被截成 12 tick 短尾迹、光束尾迹退化为普通锥形尾迹 |
| `fighter-colors.js` / `fighter-material.js` / `face-landmarks.js` | id | 电路配色/材质/脸特征 |
| `i18n.js`（译名） / `main.js fighterProfiles`（称号/定位） / `armament-hud.js`（槽位标签） / `hero-portrait.js`（机位） / `burst-cutin.js`（坐标） / `audio.js`（乐器/音色族） | id | HUD/立绘/音频回退 |

### C. 官包结构（游戏层契约）

机体和地图的 ZIP 验证各自持有本次运行创建的临时目录，浏览器关闭和目录回收都有独立的清理保障。

`package.json`（fighters/stages）→ `fighters/<id>/fighter.json`（combat 指 moves.json + assets/icons）→ `moves.json`（规范布局，由 data-pipeline 守卫强制）+ 美术/音频资产。ZIP 安装走同一校验（`package-schema.js`）。

---

## 三、🧩 禁区与已知缺口（不要依赖）

1. 命名特例仍见于 `combat.js` 的雪代碎冰 / 滑行、`locomotion.js` 的冰面、`weapons.js` 的玛瑞尔陷阱，以及 `ai.js` 的历史战术分支。已有取消、补正和位移数据见 `melee-branches.js / melee-routes.js / ranged-rules.js / damage-balance.js / awakening.js / skill-travel.js`。新机按 Schema、官包数据与注册钩子接入。
2. **kit 即定义**：`a.kit.<move>` 与 `data.roster[id].moves` 同对象——测试里改 kit 会跨局泄漏，A/B 用 `patchSession`。
3. **game-data.json** 只有 defaults；`legacyRoster` 已退役，不要再往模块塞定义数据。
4. 角色和规则历史债务记录见备忘录第六章。
5. `paceClass` 由引擎分类产生；`authoredTiming:true` 的槽位仍会得到 paceClass（分类在早退前），但**不会**再 retiming——authoring 时必须自带最终帧与链簿记（`chainStep/chainLength`）。

---

## 四、新角色接入 SOP（对照打勾）

1. Stage 0 规格卡 → Stage 1 `web/<id>.js`（schema + 两个自检空）→ Stage 2/3 模型与官包。
2. 把本清单 **二.B 表逐项补行**（可用 `grep -l "<id>" web/*.js` 检查接线数）。
3. `tests/data-pipeline.test.mjs` 与 `validateUnitSchema` 通过；`balanceEnvelopeIssues` 列出的数值逐条确认过是有意设计。
4. 新机制若 schema 无字段：先抽通用字段（红线 10），不要写机名分支。
5. 契约测试 scope 规则：机制特例（如 ak 掌路由）在通用契约中 scope 并注释，由专属套件覆盖。
6. 全量 `node --test` 对比接入前基线「新增失败 = 0」→ 文档留痕（更新日志只改 `ANNOUNCEMENTS` 后重生成；`HANDOFF` / 备忘录），并对照 `NEW_CHARACTER_WORKFLOW.md` 第四章「接入完成判据」逐条打勾。
