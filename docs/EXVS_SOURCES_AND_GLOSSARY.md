# EXVS 数据来源与术语机制对照表

> **用途**：沉淀本项目在 EXVS 底层机制与帧数校准中参考的数据来源、验证边界，以及日/中文 EXVS 核心术语在本项目 60 Hz 源码中的具体落位。
> **固定仿真时钟**：`60 Hz`（`1F = 1 tick ≈ 16.67 ms`）。

---

## 一、EXVS 数据来源与可信度边界

> 2026-12-13 复核见[受击恢复与弹体辨识调研](RECOVERY_AND_SHOT_READABILITY.md)。下表的 Wiki、帧表均为玩家资料。普通 BR 约 60F 只是粗估，31/41/47F 来自 [MBON 玩家实测](https://exvsmbon.fc2.net/blog-entry-18.html)，起算点为起身初动。表中攻击解除保护、自然起身切诱导和落地剩余无敌的说法存在版本或来源差异。实际输入与保护边界请按复核记录区分。

在对照《机动战士高达 EXTREME VS.（EXVS / MBON / EXVS2）》进行底层对齐时，主要依赖以下三类资料与本地工具库：

| 来源类别 | 具体位置 / 来源说明 | 可获取信息 | 边界与注意事项 |
|---|---|---|---|
| **1. 本地二进制结构参考库** | `../BoostStudio`（`BoostStudio`，来自 `descatal/BoostStudio`） | EXVS 系列参数文件的 Kaitai Struct（`.ksy`）格式解析与 C# 实体/属性定义（`Stat.cs`、`Projectile.cs`、`Ammo.cs`、`Hitbox.cs`、`StatProperties.cs`），明确了弹道初速/加速/极速、诱导起止帧、Hitbox 与状态字段结构 | **仅含结构定义，不含已解包的 `.bin` 原厂实机数值资产**；具体数值需结合公开验证表与实战帧感校准 |
| **2. 日文攻略 Wiki（系统规范）** | EXVS / MBON（マキオン）/ EXVS2 系列攻略 `@wiki`（系统、テクニック、ダウン値、覚醒、受身、起き上がり等条目） | 官方机制逻辑：红/绿/黄锁规则、`DOWN_LIMIT` 累计逻辑（本家基准 `5.0`）、`赤ロック保存`、受身仅限可受身倒地且回约 `50%` Boost、过热不受身回气、跳ね起き vs 寝っぱなし博弈、攻击破坏起身无敌、二重スタン强制倒地、F/S/E 觉醒机制、后 Step 不背身转体等 | 对通用系统法则最权威，但全游戏武装**无类似 2D 格斗的一览式受击硬直表** |
| **3. 玩家实测帧表（検証サイト）** | EXVS / マキオン实测验证站（如 `fc2.net` 帧验证表、`dragonicfighter.net` 等 60fps 逐帧实测数据） | 实测帧数锚点：<br>• 跳ね起き：`31F` 起跳硬直 + `47F` 自由无敌 = `78F`（觉醒 `74F`）<br>• 寝っぱなし：`41F` 起立 + `47F` 自由无敌 = `88F`<br>• 攻击取消无敌：出招后无敌立即/极短内失效（`<= 14F`）<br>• 标准 BR 发生约 `13F`（`9–18F` 区间）、BR 通常よろけ约 `1 秒（~60F）`<br>• OH 着地硬直约 `28F`（本家各机略有浮动） | 部分帧数（如 OH 惩罚、よろけ体感时长）在不同代际（EXVS → MBON → EXVS2）或特殊机体（如坦克类 ~`60F`）间存在小幅代际差异 |

> [!NOTE]
> 本项目并未强求一比一照搬街机某个单一版本的每一帧小数，而是以**公开实测帧数作为标尺**、**不引入有争议的新代负面惩罚（如保持绿锁无 `-20%` 伤害衰减）**为原则，在 `60 Hz` 下对齐核心立回节奏。

---

## 二、EXVS 核心术语与本工程源码映射表

### 1. 锁定、枪口与诱导（Lock / Muzzle / Homing）

| 日文原词 / 常见简称 | 中文译名 | EXVS 本家机制含义 | 本工程对应实现与参数 |
|---|---|---|---|
| **赤ロック（赤ロ）** | 红锁 | 在武装红锁射程内开火或出格斗，触发枪口补正、弹道诱导、格斗追击与取消继承 | `red_lock_range_m` / `red_lock_melee_range_m`（[`web/combat.js`](../web/combat.js#L59-L78)） |
| **緑ロック（緑ロ）** | 绿锁 | 超出红锁射程：射击无枪口持续追瞄与弹道诱导（仅直线快照），格斗无飞扑延伸 | 射击取按键静态快照直飞、无连续追瞄且 `locked = false`；**保留 BD 对向射击与 `振り向き撃ち`，无 `-20%` 减伤**（[`web/combat.js`](../web/combat.js)） |
| **黄ロック / 黄色ロック** | 黄锁 | 倒地、起身或复活无敌中显示黄圈；其中**倒地/起身黄锁仍可被红锁预瞄/出诱导，但免疫伤害**；复活无敌/隐身则会切断锁定 | 拆离为 `yellowLock(a)`（含 `down`/`wake` 无敌）与 `yellowImmuneOnly(a)`（复活/隐身/特殊态才断锁）（[`web/combat.js`](../web/combat.js#L86-L93)） |
| **銃口補正** | 枪口补正 | 起手前摇阶段机身及发射方向随敌机横移持续修正，直到发射瞬间前数帧锁定 | `a.frame < m.aim_commit_tick`，仅红锁/可追踪状态下生效（[`web/combat.js`](../web/combat.js)） |
| **誘導切り** | 切诱导 | 通过 Step、部分变形/特射动作或受身，使已在飞行的敌方诱导弹/浮游炮/格斗追击丢失追踪目标 | `a.trackEpoch++` + `sameTrackEpoch()` 校验（[`web/combat.js`](../web/combat.js#L92)、[`web/locomotion.js`](../web/locomotion.js)） |
| **赤ロック保存** | 红锁继承 / 保存 | 红锁内起手出招后，沿合法取消路线取消出的下一招（即使期间已被迫退入绿锁距离）依然继承本次攻击的红锁追踪判定 | 取消继承 `savedRedLock`（除非技能显式设置 `breaksRedLockInheritance`），仅在 Step / BD 切锁或取消链断裂后重判（[`web/combat.js`](../web/combat.js)） |
| **サーチ替え** | 2v2 切锁 | 切换锁定目标；可配合特定技能在取消时转向另一名敌人 | `cycleTarget()`、`switchTargetOnCancel`、`lockStepPivot`（[`web/combat.js`](../web/combat.js)） |

---

### 2. 机动、取消链与动作状态（Mobility & Cancels）

| 日文原词 / 常见简称 | 中文译名 | EXVS 本家机制含义 | 本工程对应实现与参数 |
|---|---|---|---|
| **BD（ブーストダッシュ）** | 助推冲刺 | 双击 C 或按 BD 键高速喷射平移，可取消绝大多数招式后摇 | `bdCruiseScale = 3.60`、`bdInitialFactor = 1.12`、`BD_MIN = 5F`、`COAST = 6F`、`BD_REPEAT_DELAY = 2F`、`BD_ATTACK_DELAY = 3F`（[`web/locomotion.js`](../web/locomotion.js)） |
| **ズンダ / BDC** | 连射取消（BD 取消射） | 光束步枪命中确认后快速 BD 取消接下一发步枪（典型 `BR >> BR >> BR` 三连推） | `main_shot` 按下即发、出膛次帧开放 BDC、配合 `BR` `~52–56F` 硬直保证三连命中（[`web/locomotion.js`](../web/locomotion.js)、[`web/combat-pacing.js`](../web/combat-pacing.js)） |
| **通常ステップ（Step）** | 常规垫步 | 双击方向键或按 Step 键短距爆发闪避，起手附带**切诱导**；与虹闪不同，通常 Step 不可在第 2 帧超早取消格斗 | `STEP_TRAVEL = 8F`、`STEP_BRAKE = 4F`、`STEP_ATTACK_FRAME = 3F`、常规速度 `5.10x`；**后 Step 保持面向敌机不背身转身**（[`web/locomotion.js`](../web/locomotion.js)、[`web/combat.js`](../web/combat.js)） |
| **虹ステ（虹ステップ）** | 虹闪 / 虹步 | **仅限格斗或格斗系特格派生出的 Step 取消**，身周出现彩虹残影，速度与可接续动作帧优于常规 Step | `isRainbowStepMove(m)` + `a.rainbowStep`：`5.50x`、第 `2F`（`STEP_RAINBOW_ATTACK_FRAME = 2`）即可攻防衔接，仅虹闪绘制 17F 三色彩虹轨迹（[`web/locomotion.js`](../web/locomotion.js#L25-L31)） |
| **フワステ（慣性ジャンプ）** | 惯性跳 | Step 或 BD 后按 Jump（C），继承水平冲刺速度在空中形成省气滑翔抛物线 | `mobility: "inertiaJump"`，Step 第 `3F`（`STEP_JUMP_FRAME = 3`）与 BD / 非足止射击取消窗口开放（[`web/locomotion.js`](../web/locomotion.js)） |
| **降りテク（落下テクニック）** | 落下技 / 速降 | 通过 `武装取消 -> 自由落体动作` 立刻取消空中惯性快速垂直落回地面补气 | `mobility: "freefall"` / `rapidLanding`（如 `franz_alpha` 后格急降下 `fastFallSpeed: -28`）（[`web/locomotion.js`](../web/locomotion.js)、[`web/franz-alpha.js`](../web/franz-alpha.js)） |
| **足止め（足止）** | 足止 | 射击时强制双脚停驻或原地停止推进惯性的动作（部分重武装保留低阻尼滑行） | `is_ashidome: true`、`plantsFeet(m)`；高惯性滑步停驻由 `ashidomeSlide`（如 `franz_alpha` 副射 `0.935`）控制指数衰减（[`web/locomotion.js`](../web/locomotion.js#L636)） |
| **振り向き撃ち** | 转身射击（回头枪） | 在背面盲区角度开火时不能边移动边射，须原地停顿并转身面对目标后开枪 | 超出后侧 `145°` 移动射界触发 `turnShotTicks`（[`web/combat.js`](../web/combat.js#L82)） |

---

### 3. 受击硬直、受身、倒地与起身保护（Hitstun / Ukemi / Down & Wake）

| 日文原词 / 常见简称 | 中文译名 | EXVS 本家规范与帧数 | 本工程对应实现与帧数 |
|---|---|---|---|
| **よろけ（通常よろけ）** | 普通硬直 / 怯直 | 常规光束步枪等单发命中后的短时间行动不能，硬直约 `~1 秒（~60F）` | `combat-pacing.js` `rifle`：`48–56F`（含命中 `+1` 后 **`49–57F`**，`franz_alpha` 主射 `52+1=53F` + `3F` 顿帧 = `56F`）；`burst`：`40–50F`（[`web/combat-pacing.js`](../web/combat-pacing.js)） |
| **強よろけ（のけぞり）** | 强硬直 / 重仰 | 硬直显著长于 BR 通常よろけ，便于中远距离稳定接后续射撃或格斗连段 | `stun_kind: "heavy"` / `powerShot`：**`64–76F`**（含 `+1` 后 **`65–77F`**，`franz_alpha` 四向特射 `66+1=67F`）（[`web/impact-timing.js`](../web/impact-timing.js)、[`web/combat-pacing.js`](../web/combat-pacing.js)） |
| **スタン** | 麻痹 / 感电 | 蓝色电击等完全定身状态，典型 `60–90F` | `applies_stun_ticks` / `stun_kind: "stun"`（典型 `48–86F`，[`web/awakening.js`](../web/awakening.js)、[`web/combat.js`](../web/combat.js)） |
| **二重スタン** | 二重麻痹（强制倒地） | 已处于麻痹状态时再次被另一发麻痹属性命中，直接打断定身变为强制倒地 | 非同束多段射线状态下，`b.stunKind === "stun"` / `b.frozen > 0` 再吃 `applies_stun_ticks > 0` 即触发 `b.dv = DOWN_LIMIT` 倒地（[`web/combat.js`](../web/combat.js)） |
| **ダウン値（Down 值）** | 倒地值 | 每击累计，达到 `5.0` 上限即触发强制倒地；觉醒期攻击略降低给予对手的 Down 值（`0.9x`） | `DOWN_LIMIT = 100`（`100` 对应本家 `5.0`，单发 `down_value >= 100` 一击倒地；全觉醒 `downValueMult = 0.9`）（[`web/ranged-rules.js`](../web/ranged-rules.js#L3)、[`web/exvs-unit-schema.js`](../web/exvs-unit-schema.js)） |
| **受身（受け身）** | 空中受身 | 空中被非强制倒地招式吹飞后按操作提前翻转起身：**切诱导 + Boost 低于 50% 时自动回至 50%**；**过热（OH）时不回气** | `canAirRecover(a)`（`<= 18F`）允许 `jump` / `boost` / `step` 触发 `airRecover()`：`trackEpoch++` + `!a.hot` 下补回 `0.5 * boost_max` + `4F` `"ukemi"`（[`web/impact-timing.js`](../web/impact-timing.js)、[`web/locomotion.js`](../web/locomotion.js#L221-L234)） |
| **跳ね起き** | 快速起身 | 倒地触地后输入方向或行动键，迅速翻身跳入空中提前起身：`31F` 起跳锁 + `47F` 可动无敌 = **`78F`**（必须落地前 BD/Step 逃离，否则着地硬直耗掉无敌） | 接地缓冲 `16F` 后输入方向或 `jump`/`boost`/`step` 切入 `QUICK_RISE_TICKS = 31F`，起身 F1 离地小跳（`pos.y += 0.08, vel.y = 4.6`）+ `WAKE_GUARD_FRAMES = 47F` 黄锁无敌，支持最后 `4F` 预输入接起身 BD（[`web/combat.js`](../web/combat.js)） |
| **寝っぱなし（寝っぱ）** | 躺平延时起身 | 倒地后不作输入故意多睡一段时间，打乱对手压起身（`起き攻め`）节奏：`41F` 起立 + `47F` 可动无敌 = **`88F`** | 不作输入走满 `DOWN_TOTAL_TICKS = 112F` 倒地（含末端 `AUTO_RISE_TICKS = 41F` 起立动画），再进入 `WAKE_GUARD_FRAMES = 47F` 无敌（[`web/combat.js`](../web/combat.js)） |
| **着地硬直 / オバヒ（OH）** | 落地硬直 / 过热 | 消耗越多气体落地硬直越长；气槽耗尽进入 `OH` 重落地硬直约 `28–29F` | `landingRecovery(a)`：无耗气落差 `3–5F`、蓝槽 `12–16F`、红槽 `16–25F`、OH `~29F`（觉醒不缩减落地硬直）（[`web/locomotion.js`](../web/locomotion.js)、[`tests/exvs-framework.test.mjs`](../tests/exvs-framework.test.mjs)） |

---

### 4. 觉醒与 Cost 体系（Burst & Cost）

| 日文原词 / 常见简称 | 中文译名 | EXVS 本家机制含义 | 本工程对应实现与参数 |
|---|---|---|---|
| **F 覚（ファイティング）** | F 觉（格斗觉醒） | 极致高机动与格斗火力/追击距离强化 | `awaken_type: "assault"`：`speedMult: 1.18`、`meleeDamageMult: 1.22`、`redLockMeleeMult: 1.22`（[`web/exvs-unit-schema.js`](../web/exvs-unit-schema.js#L40-L51)） |
| **S 覚（シューティング）** | S 觉（射击觉醒） | 射击火力提升、射弹回弹与 CS 蓄力大幅加速、射击相互取消扩展 | `awaken_type: "blast"`：`rangedDamageMult: 1.16`、`redLockRangedMult: 1.20`、`reloadSpeedMult: 2.0`、`chargeSpeedMult: 2.0`（[`web/exvs-unit-schema.js`](../web/exvs-unit-schema.js#L52-L63)） |
| **E 覚（エクステンド）** | E 觉（生存/防御觉醒） | 高额受击减伤，以及满槽（`100%`）或按体系允许在受击硬直/倒地中强行爆觉挣脱 | `awaken_type: "extend"`：`damageTakenMult: 0.72`、`speedMult: 1.07`；受击逃脱触发 `escapeHit()` + `escapeGuard`（[`web/exvs-unit-schema.js`](../web/exvs-unit-schema.js#L64-L75)、[`web/combat.js`](../web/combat.js#L942)） |
| **半覚 / 全覚** | 半觉（50%）/ 满觉（100%） | 觉醒槽过 `50%` 可随时主动开启（半觉）；未用觉醒被击坠时复活给予额外槽补正，第一命残血通常可过半觉、第二命开局满觉 | 造伤 `+0.03%/点`、承伤按 `100%` HP 计 `+84%`；未觉醒击坠按 `KO_AWAKENING_BONUS` 奖励（`3000:+18%` / `2500:+20%` / `2000:+18%` / `1500:+12%`）（[`web/combat.js`](../web/combat.js)、[`web/awakening.js`](../web/awakening.js)） |
| **覚醒落ち** | 觉醒落（爆觉阵亡） | 在觉醒持续期间被对手击坠，不享受复活觉醒奖励，是极大战损失误 | `a.awake` 时阵亡 `pendingKoAwakening = 0`（[`web/combat.js`](../web/combat.js#L1084)） |
| **コスト（Cost）与耐久基准** | 机体 Cost 与 HP 档位 | 全队共享 `6000` 战力槽；按 `1500 / 2000 / 2500 / 3000` 划分 HP、机动与战损比 | `COST_PRESETS`：`1500: 480 HP` / `2000: 520 HP` / `2500: 600 HP` / `3000: 680 HP`（[`web/exvs-unit-schema.js`](../web/exvs-unit-schema.js#L86-L91)） |
