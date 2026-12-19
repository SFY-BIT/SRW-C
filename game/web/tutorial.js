import { redReticle } from "./combat.js";
import { t } from "./i18n.js";

export const TUTORIAL_FIGHTER = "franz_alpha";

/**
 * Reset a single fighter cleanly in-place for deterministic demo/practice setups.
 */
function resetActorState(f, x, z, faceZ = 1) {
  if (!f) return;
  f.pos.set(x, 0, z);
  f.vel.set(0, 0, 0);
  f.face.set(0, 0, faceZ).normalize();
  f.launchDir?.copy(f.face);
  f.axis?.set(0, 0, 0);
  f.impulse?.set(0, 0, 0);
  f.move = null;
  f.moveSpent = false;
  f.canceledMove = null;
  f.canceledFrame = 0;
  f.bufferedBranch = null;
  f.frame = 0;
  f.mobility = "free";
  f.motionFrame = 0;
  f.levelFlight = null;
  f.rainbowStep = false;
  f.ground = true;
  f.stop = 0;
  f.stun = 0;
  f.stunKind = null;
  f.stunSourceSlot = f.stunSourceMove = undefined;
  f.stunAppliedAt = -Infinity;
  f.tumbling = f.launchRecoverable = false;
  f.stagger?.clear();
  f.down = 0;
  f.downLandedAt = null;
  f.wake = 0;
  f.wakeEndEpoch = -1;
  f.dead = 0;
  f.broken = 0;
  f.cloak = 0;
  f.frozen = 0;
  f.slow = 1;
  f.dv = 0;
  f.idle = 0;
  f.land = 0;
  f.hot = false;
  f.charge = 0;
  f.chargeHeld = false;
  f.mainPressedHold = false;
  f.savedRedLock = null;
  f.castRed = false;
  f.hadAim = false;
  f.castOpponent = null;
  f.combo = 0;
  f.comboDamage = 0;
  f.rate = 100;
  f.trackEpoch = 0;
  f.castEpoch = 0;
  f.boost = f.def.boost_max;
  f.hp = f.def.hp_max;
  f.lock = true;
  f.queue?.clear?.();
  f.struckAt?.clear?.();
  f.intervalContacts?.clear?.();
  f.suppressed?.clear?.();
  if (f.ammo && f.kit) {
    for (const [k, slot] of Object.entries(f.ammo)) {
      const m = f.kit[k]?.neutral ?? f.kit[k];
      slot.n = m?.ammo_max ?? 0;
      slot.cd = 0;
      slot.reload = 0;
    }
  }
}

function clearActiveShots(match) {
  if (Array.isArray(match?.weapons)) match.weapons.length = 0;
}

function setPairLayout(match, pX, pZ, e1X, e1Z, faceZ = 1) {
  clearActiveShots(match);
  const p = match.f[0], e1 = match.f[1];
  resetActorState(p, pX, pZ, faceZ);
  resetActorState(e1, e1X, e1Z, -faceZ);
  if (p && e1) p.opponent = e1;
  if (e1 && p) e1.opponent = p;
  if (match.f[2]) resetActorState(match.f[2], pX - 12, pZ - 8, faceZ);
  if (match.f[3]) resetActorState(match.f[3], pX + 16, pZ + 28, -faceZ);
}

// Use the same retreat in both clips so only the inherited guidance changes.
function lockInheritanceTarget(frame) {
  return frame < 22 ? { x: 0.30, z: 0.95, held: { boost: true } } : { x: 0.07, z: 0.05, held: {} };
}

/**
 * Three-stage beginner tutorial curriculum built around RGF-101 Franz-Alpha.
 * Each key mechanic starts with an interactive auto-demo + freeze callout,
 * then hands control to the player for practice.
 */
export const TUTORIAL_STAGES = [
  {
    id: "basic_mobility",
    number: 1,
    fighter: TUTORIAL_FIGHTER,
    ids: [TUTORIAL_FIGHTER, "melody"],
    spawnDistance: 24,
    title: "第一关 · 基础机动",
    subtitle: "WASD 移动 · BD 喷射（落地硬直）· Step 切诱导 · 惯性跳",
    steps: [
      {
        id: "wasd",
        title: "WASD 地面移动",
        tip: "用方向键（{move}）进行地面移动，保持移动约 0.3 秒熟悉起步手感和转向。",
        note: "地面常速移动不消耗 Boost 推进槽，用于微调站位与防偷袭视角观察。",
      },
      {
        id: "bd",
        title: "Boost Dash 喷射冲刺（BD）与落地硬直",
        tip: "按住方向键双击跳跃或直接按 BD 键（{boost}）发动高速 BD 冲刺！",
        note: "BD 是最核心的高速位移手段；但松喷或过热落地会触发红光落地硬直（破绽），尽量保留余气。",
        demo: {
          segments: [
            {
              tag: "演示 · BD 冲刺与落地硬直",
              focus: "player",
              duration: 54,
              setup: (m) => setPairLayout(m, -4, -4, 2, 22),
              inputs: (f) => ({
                p1: f < 22 ? { x: 1, z: 0.35, press: f === 0 ? ["boost"] : undefined, held: { boost: true } } : { held: {} },
              }),
              callouts: [
                {
                  atFrame: 34,
                  focus: "feet",
                  title: "注意落地瞬间产生的『落地硬直』！",
                  body: "停止 BD 回到地面那一刻会有短暂的停顿硬直（敌方最爱抓你落地时刻射击）。若把气槽耗空导致过热（OVERHEAT），硬直会更长！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 24),
        },
      },
      {
        id: "step",
        title: "方向双击 Step 闪避（切诱导）",
        tip: "快速双击任意方向键（{move}，如连按两下 A 或 D）使出 Step 紧急横向闪避！",
        note: "Step 在发动瞬间会立刻『切断敌方已射出弹道的追踪诱导』，是躲避光束与格斗扑击的核心保命技。",
        demo: {
          segments: [
            {
              tag: "演示 · Step 切断敌弹追踪诱导",
              focus: "midpoint",
              showLock: true,
              duration: 50,
              setup: (m) => setPairLayout(m, 0, 0, 0, 18),
              inputs: (f) => ({
                e1: f === 2 ? { press: ["main_shot"], held: {} } : { held: {} },
                p1: f === 18 ? { x: 1, z: 0, press: ["step"], held: {} } : { held: {} },
              }),
              callouts: [
                {
                  atFrame: 15,
                  focus: "midpoint",
                  showLock: true,
                  title: "诱导光束追踪接近中！",
                  body: "对手在红锁内射出的光束正弯向你追踪飞来——若只用普通横跑或直线 BD 很容易被追中。马上用横向 Step 切断它的诱导！",
                },
                {
                  atFrame: 36,
                  focus: "player",
                  title: "Step 切诱导成功！",
                  body: "看到光束失去诱导、擦着机翼飞过去了吗？双击方向键触发 Step 的瞬间会刷新追踪判定，让已飞出的诱导弹直接飞歪！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "inertia_jump",
        title: "惯性跳（BD 接跳跃）",
        tip: "先发动 BD 冲刺，喷射途中点按跳跃（{jump}）触发惯性跳，继承高速水平惯性升空！",
        note: "惯性跳既能大幅省气并继承 BD 高速滑翔，也能在落点保留余气从而减少落地硬直破绽。",
        demo: {
          segments: [
            {
              tag: "演示 · BD 接跳跃惯性滑空",
              focus: "player",
              duration: 48,
              setup: (m) => setPairLayout(m, -4, 0, 2, 24),
              inputs: (f) => {
                if (f < 11) return { p1: { x: 1, z: 0.25, press: f === 0 ? ["boost"] : undefined, held: { boost: true } } };
                if (f === 11) return { p1: { x: 1, z: 0.25, press: ["jump"], held: { jump: true } } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 24,
                  focus: "player",
                  title: "惯性跳：高速滑翔＋省气拉扯",
                  body: "在 BD 喷射速度最高时点按跳跃，机身不需持续喷气也会带着 BD 全速抛物线飘向空中，落地时还保留充裕 Boost 应对反击。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 24),
        },
      },
    ],
  },
  {
    id: "weapons_and_lock",
    number: 2,
    fighter: TUTORIAL_FIGHTER,
    ids: [TUTORIAL_FIGHTER, "melody"],
    spawnDistance: 22,
    title: "第二关 · 阿尔法五武装与红绿锁",
    subtitle: "五大武装演示 · 复合剑变形特写 · 红锁内外性能差异对比",
    steps: [
      {
        id: "main_shot",
        title: "主射：复合枪刃·步枪形态",
        tip: "按主射（{main}）使用默认折叠为步枪形态的复合枪刃发射光束（共 7 发，行走中可直接射击，可取消多种武装）。",
        note: "常规移动、站立与主射时复合枪刃收束为紧密光束步枪；命中后自带高补正连携能力。",
        demo: {
          segments: [
            {
              tag: "演示 · 复合枪刃（步枪形态）",
              focus: "gunblade",
              duration: 28,
              setup: (m) => setPairLayout(m, 0, 0, 0, 20),
              inputs: (f) => ({ p1: f === 4 ? { press: ["main_shot"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 14,
                  focus: "gunblade",
                  title: "常规态：步枪收束形态",
                  body: "请观察右手复合枪刃——平时推进器与剑刃铰链合拢呈紧凑步枪状态，射出的标准光束可立即取消转入副射、特射或特格。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "charge_shot",
        title: "蓄力 CS：磁轨·速狙",
        tip: "长按主射（{main}）约 1 秒，蓄满后松开，发射一发速狙。",
        note: "速狙从独立枪口射出，单发 105 伤害，命中即强制倒地。",
        demo: {
          segments: [
            {
              tag: "演示 · CS 磁轨·速狙",
              focus: "player",
              duration: 94,
              setup: (m) => setPairLayout(m, 0, 0, 0, 24),
              inputs: (f) => {
                if (f < 62) return { p1: { held: { main_shot: true } } };
                if (f === 62) return { p1: { releaseShot: true, held: {} } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 76,
                  focus: "midpoint",
                  showLock: true,
                  title: "速狙一发强制倒地",
                  body: "主射蓄满后松开，从独立枪口发射一发 105 伤害的速狙。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 24),
        },
      },
      {
        id: "sub_shot",
        title: "副射：重型磁轨步枪",
        tip: "按副射（{sub}）发射重型磁轨步枪，也可以在主射出膛后取消接入。",
        note: "副射有 2 发弹药，单发命中即强制倒地。足止时保留部分移动惯性。",
        demo: {
          segments: [
            {
              tag: "演示 · 主射接重型磁轨步枪",
              focus: "player",
              duration: 65,
              setup: (m) => setPairLayout(m, 0, 0, 0, 30),
              inputs: (f) => {
                if (f === 4) return { p1: { press: ["main_shot"] } };
                if (f === 18) return { p1: { press: ["sub_shot"] } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 32,
                  focus: "midpoint",
                  title: "主射出膛后接副射",
                  body: "副射图标亮起时即可取消接入。磁轨弹出膛时消耗一发副射弹药。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "special_shot",
        title: "特殊射击：N 足止 2 连发击倒 / 四向机动磁轨",
        tip: "按特射（{specShot}）：带方向键时切断诱导并向该方向喷射突进、射出一发击飞弹（可接主射）；不带方向键则原地足止打出 2 连发强制 Down。",
        note: "方向特射兼具切诱导位移与中距火力压制，命中击飞不倒地，可立刻按主射取消继续追击；N 特射首发命中即击倒，第二发用于补漏。",
        demo: {
          segments: [
            {
              tag: "演示 · 方向特射切诱导喷射突进射",
              focus: "player",
              duration: 38,
              setup: (m) => setPairLayout(m, 0, 0, 0, 21),
              inputs: (f) => ({ p1: f === 4 ? { x: 1, press: ["special_shot"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 18,
                  focus: "player",
                  title: "四向机动磁轨（附带切诱导）",
                  body: "推住方向按特射，阿尔法朝该方向喷射位移并切断追踪诱导，途中打出一发击飞但不倒地的磁轨弹；若不带方向直接按特射，则是原地足止的 2 连发倒地弹！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "retreat_volley",
        title: "特格：磁轨·后撤连射（含射击派生）",
        tip: "按特格（{specMelee}）后撤 12 米并连射四发。第四发出膛后按主射（{main}）派生暴风短照射。",
        note: "特格起手切断诱导，后撤中从同一枪口连射四发，每发基础伤害 21，间隔 7 帧。暴风照射继承红锁，不消耗主射弹药，命中或触地会引发爆炸。特格 7 秒回弹。",
        demo: {
          segments: [
            {
              tag: "演示 · 特格后撤连射（四发同一枪口）",
              focus: "player",
              duration: 52,
              setup: (m) => setPairLayout(m, 0, 0, 0, 20),
              inputs: (f) => ({ p1: f === 4 ? { press: ["special_melee"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 40,
                  focus: "player",
                  title: "特格：后撤 12 米，四发速射",
                  body: "起手切断诱导，从同一个枪口连射四发。每发基础伤害 21，间隔 7 帧，四发全中共 72 伤。",
                },
              ],
            },
            {
              tag: "演示 · 射击派生：暴风短照射",
              focus: "gunblade",
              duration: 88,
              setup: (m) => setPairLayout(m, 0, 0, 0, 20),
              inputs: (f) => {
                if (f === 4) return { p1: { press: ["special_melee"], held: {} } };
                if (f === 36) return { p1: { press: ["main_shot"], held: {} } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 66,
                  focus: "gunblade",
                  title: "射击派生：后撤后追加暴风照射",
                  body: "第四发出膛后按主射，停下并从磁轨步枪发出照射。照射继承红锁，不消耗主射弹药。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 16),
        },
      },
      {
        id: "melee_gunblade",
        title: "格斗：复合剑展开为大剑",
        tip: "按格斗（{melee}）挥斩，观察复合枪刃自动展开为大剑！",
        note: "只有格斗时枪刃前端铰链才会展开成大剑，收招后自动收回枪态；射击类武装（含特格后撤连射）全程保持枪形态。",
        demo: {
          segments: [
            {
              tag: "演示 · 复合剑展开变形特写",
              focus: "gunblade",
              duration: 34,
              setup: (m) => setPairLayout(m, 0, 0, 0, 9),
              inputs: (f) => ({ p1: f === 4 ? { press: ["melee"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 14,
                  focus: "gunblade",
                  title: "特写：复合剑前端铰链展开！",
                  body: "看右手！进入格斗斩击动作时，原本折叠的光束步枪枪管自动伸展拼合为大剑刀身，结束动作后立刻收束还原！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 16),
        },
      },
      {
        id: "red_lock_hit",
        title: "红锁内性能体验（≤ 38 m 红色准星）",
        tip: "在目标处于 38 m 内（准星呈红色『红锁』）时命中移动/待机敌机 1 次！",
        note: "【红锁内性能】武装拥有连续枪口追瞄＋弹道弯曲诱导，即使目标横向走位也能跟踪命中。",
        demo: {
          segments: [
            {
              tag: "演示 · 红锁内（24 m）光束拐弯追击",
              focus: "midpoint",
              showLock: true,
              duration: 60,
              setup: (m) => setPairLayout(m, 0, 0, -2, 24),
              inputs: (f) => ({
                p1: f === 4 ? { press: ["main_shot"], held: {} } : { held: {} },
                e1: { x: 0.5, z: 0, held: {} },
              }),
              callouts: [
                {
                  atFrame: 51,
                  focus: "midpoint",
                  showLock: true,
                  title: "红锁诱导弯曲命中！",
                  body: "敌机一直在向右横向移动，但 24 m 处于红锁圈内（≤ 38 m）！光束自动修正飞行轨迹拐弯击中了横向走位的目标。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 0, 20),
        },
      },
      {
        id: "green_lock_diff",
        title: "红锁外（绿锁 > 38 m）性能对比",
        tip: "已将敌机拉开至 52 m 绿锁区（准星变绿）：请开火 1 次亲自对比无诱导直飞弹道！",
        note: "【红锁外差异】绿锁下完全丧失枪口追瞄与追踪诱导，仅朝开火瞬间坐标直线飞出，敌人横移必空。",
        demo: {
          segments: [
            {
              tag: "演示 · 绿锁（44 m）零诱导直线飞空",
              focus: "midpoint",
              showLock: true,
              duration: 74,
              setup: (m) => setPairLayout(m, 0, 0, -2, 44),
              inputs: (f) => ({
                p1: f === 4 ? { press: ["main_shot"], held: {} } : { held: {} },
                e1: { x: 0.5, z: 0, held: {} },
              }),
              callouts: [
                {
                  atFrame: 66,
                  focus: "midpoint",
                  showLock: true,
                  title: "绿锁完全失去诱导 → 打空！",
                  body: "完全相同的横移速度，在 44 m 绿锁区因为没有红锁追踪，光束只是死板地飞向敌人几帧前所在的位置，从敌机身旁彻底飞空！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 0, 52),
        },
      },
    ],
  },
  {
    id: "cancels_and_inheritance",
    number: 3,
    fighter: TUTORIAL_FIGHTER,
    ids: [TUTORIAL_FIGHTER, "melody", "noel", "eleanor"],
    spawnDistance: 22,
    title: "第三关 · 取消路线、切锁与红锁继承",
    subtitle: "武装取消硬直 · BD/虹步取消 · 2v2 切锁 · 红锁继承打中绿锁敌机对比",
    steps: [
      {
        id: "weapon_cancel",
        title: "武装取消武装（消除硬直）",
        tip: "先按主射（{main}），等光束发射后按特射（{specShot}）或特格（{specMelee}）取消收招。",
        note: "【取消机制】直接打完主射有 18 帧罚站硬直；在窗口期输入派生武装可瞬间吞掉前招硬直实现连打！",
        demo: {
          segments: [
            {
              tag: "对比 1/2 · 不取消（暴露罚站硬直）",
              focus: "player",
              duration: 36,
              setup: (m) => setPairLayout(m, 0, 0, 0, 22),
              inputs: (f) => ({ p1: f === 4 ? { press: ["main_shot"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 22,
                  focus: "player",
                  title: "不取消时的收招停顿硬直",
                  body: "主射有一段收招时间。在取消窗口内按下一招可以提前结束收招。",
                },
              ],
            },
            {
              tag: "对比 2/2 · 主射取消接特射",
              focus: "player",
              duration: 42,
              setup: (m) => setPairLayout(m, 0, 0, 0, 22),
              inputs: (f) => {
                if (f === 4) return { p1: { press: ["main_shot"], held: {} } };
                if (f === 18) return { p1: { press: ["special_shot"], held: {} } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 22,
                  focus: "player",
                  title: "提前结束主射收招",
                  body: "在主射发射后的取消窗口按特射，立刻进入穿甲弹起手。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "bd_cancel",
        title: "BD / 虹步（虹ステ）取消硬直",
        tip: "任意武装出招后按 BD（{boost}）或双击方向键 Step 取消硬直！（格斗中 Step 可触发七彩虹步）",
        note: "【BD / 虹步取消】主→BD→主可维持高机动射速；用 Step 取消格斗时爆出的七彩残影就是『虹步（虹ステ）』，兼顾脱身与切诱导！",
        demo: {
          segments: [
            {
              tag: "演示 · 格斗挥斩接七彩『虹步』取消",
              focus: "rainbow",
              duration: 34,
              setup: (m) => setPairLayout(m, 0, 0, 0, 8),
              inputs: (f) => {
                if (f === 2) return { p1: { press: ["melee"], held: {} } };
                if (f === 14) return { p1: { x: 1, z: 0, press: ["step"], held: {} } };
                return { p1: { held: {} } };
              },
              callouts: [
                {
                  atFrame: 20,
                  focus: "rainbow",
                  title: "七彩『虹步（Rainbow Step）』取消！",
                  body: "格斗连斩中途横按 Step 会触发炫目七彩残影！它不仅取消格斗后摇避免被队友打断，还能瞬间切断所有飞来的诱导弹道！",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 2, 22),
        },
      },
      {
        id: "switch_lock",
        title: "2v2 切锁操作普及（切换目标）",
        tip: "场上共有两台敌机！按切锁键（{lock}）切换红色准星到另一名对手。",
        note: "【切锁普及】2v2 绝不能一直死盯一人，需靠切锁键随时确认副敌机走位并抓其落地偷袭，或帮队友双线压制。",
        demo: {
          segments: [
            {
              tag: "演示 · 2v2 双敌切锁切换",
              focus: "wide",
              showLock: true,
              duration: 36,
              setup: (m) => setPairLayout(m, 0, 0, -2, 22),
              inputs: (f) => ({ p1: f === 15 ? { press: ["lock"], held: {} } : { held: {} } }),
              callouts: [
                {
                  atFrame: 22,
                  focus: "wide",
                  showLock: true,
                  title: "按切锁键秒换锁定视角！",
                  body: "留意准星与视角瞬间从 A 切换到了右侧高机动目标 B。实战中应频繁点按切锁掌握两台对手距离与状态。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, -2, 22),
        },
      },
      {
        id: "lock_inherit_combo",
        title: "核心机制 · 红锁继承实战对比与演练",
        tip: "在红锁内先打一发主射，随即取消接特射，或在切换锁定（{lock}）后 3 秒内打出取消压制。",
        note: "【继承规则】敌方在红锁内向远处横向撤离至绿锁时：直接开火会失去追踪而打空；只有由红锁内的前招『取消』出后续武装，才能把红锁诱导继承进绿锁命中！",
        demo: {
          segments: [
            {
              tag: "对比 A · 绿锁直接特射",
              focus: "midpoint",
              showLock: true,
              duration: 94,
              setup: (m) => setPairLayout(m, 0, 0, 0, 34.5),
              inputs: (f) => ({
                e1: lockInheritanceTarget(f),
                p1: f === 22 ? { press: ["special_shot"], held: {} } : { held: {} },
              }),
              callouts: [
                {
                  atFrame: 84,
                  focus: "midpoint",
                  showLock: true,
                  title: "无继承对照（42 m 绿锁打空）",
                  body: "等敌人横移出红锁后再按特射，穿甲弹沿瞄准时的方向直飞。",
                },
              ],
            },
            {
              tag: "对比 B · 红锁主射取消接特射",
              focus: "midpoint",
              showLock: true,
              duration: 92,
              setup: (m) => setPairLayout(m, 0, 0, 0, 34.5),
              inputs: (f) => {
                const e1 = lockInheritanceTarget(f);
                if (f === 6) return { p1: { press: ["main_shot"], held: {} }, e1 };
                if (f === 22) return { p1: { press: ["special_shot"], held: {} }, e1 };
                return { p1: { held: {} }, e1 };
              },
              callouts: [
                {
                  atFrame: 82,
                  focus: "midpoint",
                  showLock: true,
                  title: "红锁继承命中绿锁横向目标！",
                  body: "先在红锁内主射，等敌人横移进入绿锁后取消接特射，穿甲弹仍会继承主射的诱导。",
                },
              ],
            },
          ],
          practiceSetup: (m) => setPairLayout(m, 0, 0, 0, 34),
        },
      },
    ],
  },
];

export function tutorialStageById(id) {
  return TUTORIAL_STAGES.find((stage) => stage.id === id) ?? TUTORIAL_STAGES[0];
}

function formatHintText(template, hints = {}) {
  const map = {
    move: hints.move ?? "W/A/S/D",
    jump: hints.jump ?? "空格",
    boost: hints.boost ?? ", / .",
    main: hints.main ?? "J",
    sub: hints.sub ?? "O",
    specShot: hints.specShot ?? "K",
    melee: hints.melee ?? "I",
    specMelee: hints.specMelee ?? "U",
    lock: hints.lock ?? "L",
  };
  return template.replace(/\{(\w+)\}/g, (_, k) => map[k] ?? k);
}

function moveDummyToDistance(match, player, enemy, targetDist) {
  if (!player || !enemy) return;
  const dx = enemy.pos.x - player.pos.x;
  const dz = enemy.pos.z - player.pos.z;
  const len = Math.hypot(dx, dz);
  const ux = len > 0.1 ? dx / len : 0;
  const uz = len > 0.1 ? dz / len : 1;
  const maxR = Math.max(20, (match.radius || 120) - 8);
  let nx = player.pos.x + ux * targetDist;
  let nz = player.pos.z + uz * targetDist;
  const radial = Math.hypot(nx, nz);
  if (radial > maxR) {
    const toCenterLen = Math.hypot(player.pos.x, player.pos.z);
    const cx = toCenterLen > 0.1 ? -player.pos.x / toCenterLen : 0;
    const cz = toCenterLen > 0.1 ? -player.pos.z / toCenterLen : 1;
    nx = player.pos.x + cx * targetDist;
    nz = player.pos.z + cz * targetDist;
    const r2 = Math.hypot(nx, nz);
    if (r2 > maxR) {
      nx *= maxR / r2;
      nz *= maxR / r2;
    }
  }
  enemy.pos.x = nx;
  enemy.pos.y = 0;
  enemy.pos.z = nz;
  enemy.vel.set(0, 0, 0);
  enemy.down = 0;
  enemy.dead = 0;
  enemy.wake = 0;
  enemy.stun = 0;
  enemy.hp = enemy.def.hp_max;
}

/**
 * Passive training dummy AI: yields empty inputs unless overwritten by demo playback.
 */
export function tutorialDummyInput(world, actor) {
  if (!actor || actor.dead || actor.stun || actor.down) return {};
  return { held: {} };
}

/**
 * Create a live step-tracker for a tutorial stage with auto-demo,
 * freeze-frame close-up callouts, and player practice transition.
 */
export function createTutorialSession(stageId, match, keyHints = {}, options = {}) {
  const stage = tutorialStageById(stageId);
  const autoDemo = options.autoDemo !== false;

  const state = {
    stage,
    stepIndex: 0,
    phase: "practice", // "demo" | "callout" | "practice"
    practiceCleared: false,
    clearedAtFrame: -1,
    callout: null,
    segIndex: 0,
    segFrame: 0,
    completed: false,
    completedAtFrame: -1,
    stepStartedAtFrame: 0,
    wasdTicks: 0,
    prevMoveId: null,
    prevMobility: "free",
    sawWeaponInSlot: false,
    lastLockSwitchFrame: -Infinity,
    initialOpponentSlot: match?.f?.[0]?.opponent?.slot ?? -1,
    stepBannerUntil: 90,
  };

  function currentStepDef() {
    return state.completed ? null : stage.steps[state.stepIndex] ?? null;
  }

  function configureStageDefaults() {
    if (!match?.f?.[0]) return;
    const p = match.f[0];
    const e1 = match.f[1];
    if (e1) {
      e1.pos.set(p.pos.x + 2, 0, p.pos.z + (stage.spawnDistance ?? 22));
    }
    if (stage.id === "cancels_and_inheritance" && match.f[2] && match.f[3]) {
      match.f[2].pos.set(p.pos.x - 10, 0, p.pos.z - 6);
      match.f[3].pos.set(p.pos.x + 14, 0, p.pos.z + 26);
    }
  }

  function applyPracticeLayout(step, fromDemo = false) {
    if (!match?.f?.[0] || !step) return;
    if (fromDemo && step.demo?.practiceSetup) {
      step.demo.practiceSetup(match);
    } else if (stage.id === "weapons_and_lock") {
      const p = match.f[0];
      const enemy = p?.opponent ?? match.f[1];
      if (p && enemy) {
        if (step.id === "red_lock_hit") {
          enemy.down = 0;
          enemy.wake = 0;
          enemy.stun = 0;
          enemy.dead = 0;
          enemy.broken = 0;
          enemy.hp = enemy.def.hp_max;
          if (p.pos.distanceTo(enemy.pos) > 35) moveDummyToDistance(match, p, enemy, 20);
        } else if (step.id === "green_lock_diff") {
          moveDummyToDistance(match, p, enemy, 52);
        }
      }
    }
    state.prevMoveId = match.f[0].move?.move_id ?? null;
    state.prevMobility = match.f[0].mobility ?? "free";
    state.wasdTicks = 0;
    state.initialOpponentSlot = match.f[0].opponent?.slot ?? -1;
  }

  function enterStep(index, useDemo = autoDemo) {
    state.stepIndex = index;
    state.practiceCleared = false;
    state.clearedAtFrame = -1;
    state.stepStartedAtFrame = match?.frame ?? 0;
    state.stepBannerUntil = state.stepStartedAtFrame + 150;
    state.wasdTicks = 0;
    state.callout = null;
    state.segIndex = 0;
    state.segFrame = 0;
    const step = currentStepDef();
    if (useDemo && step?.demo?.segments?.length) {
      state.phase = "demo";
      step.demo.segments[0].setup?.(match);
    } else {
      state.phase = "practice";
      applyPracticeLayout(step);
    }
  }

  configureStageDefaults();
  enterStep(0, autoDemo);

  function currentSegment() {
    const step = currentStepDef();
    return step?.demo?.segments?.[state.segIndex] ?? null;
  }

  function isDemoRunning() {
    return !state.completed && state.phase === "demo";
  }

  function isPausedCallout() {
    return !state.completed && state.phase === "callout";
  }

  function activeCallout() {
    if (state.completed) return null;
    if (state.phase === "callout" && state.callout) return state.callout;
    if (state.phase === "demo") {
      const seg = currentSegment();
      return seg ? { focus: seg.focus ?? "player", showLock: !!seg.showLock, isDemo: true } : null;
    }
    return null;
  }

  function sampleDemoInputs(world) {
    if (!isDemoRunning()) return null;
    const seg = currentSegment();
    if (!seg) return null;
    if (state.segFrame === 0) {
      seg.setup?.(world);
    }
    const bundle = seg.inputs?.(state.segFrame, world) ?? {};
    return world.f.map((a) => {
      if (a.slot === 0) return bundle.p1 ?? { held: {} };
      if (a.slot === 1) return bundle.e1 ?? { held: {} };
      if (a.slot === 2) return bundle.p2 ?? { held: {} };
      return bundle.e2 ?? { held: {} };
    });
  }

  function startPractice() {
    if (state.completed) return;
    const step = currentStepDef();
    state.callout = null;
    state.practiceCleared = false;
    state.clearedAtFrame = -1;
    state.phase = "practice";
    applyPracticeLayout(step, true);
  }

  function replayDemo() {
    if (state.completed) return;
    const step = currentStepDef();
    if (!step?.demo?.segments?.length) return;
    state.callout = null;
    state.practiceCleared = false;
    state.clearedAtFrame = -1;
    state.segIndex = 0;
    state.segFrame = 0;
    state.phase = "demo";
    step.demo.segments[0].setup?.(match);
  }

  function continueCallout() {
    if (state.phase !== "callout") return false;
    state.callout = null;
    state.phase = "demo";
    const seg = currentSegment();
    if (!seg || state.segFrame >= seg.duration) {
      advanceDemoSegment();
    }
    return true;
  }

  function advanceDemoSegment() {
    const step = currentStepDef();
    const segs = step?.demo?.segments ?? [];
    if (state.segIndex + 1 < segs.length) {
      state.segIndex++;
      state.segFrame = 0;
      segs[state.segIndex].setup?.(match);
    } else {
      startPractice();
    }
  }

  function advanceStep(frame) {
    if (state.completed) return;
    if (state.stepIndex + 1 < stage.steps.length) {
      enterStep(state.stepIndex + 1, autoDemo);
      state.stepStartedAtFrame = frame;
      state.stepBannerUntil = frame + 150;
    } else {
      state.completed = true;
      state.practiceCleared = false;
      state.phase = "practice";
      state.callout = null;
      state.completedAtFrame = frame;
    }
  }

  function confirmStepCleared() {
    if (state.completed || !state.practiceCleared) return false;
    advanceStep(match?.frame ?? 0);
    return true;
  }

  function keepPracticeSafe(world) {
    if (!world?.f) return;
    if (typeof world.timeLimitFrames === "number") {
      world.timeLimitFrames = Math.max(world.timeLimitFrames, (world.frame ?? 0) + 180 * 60);
    }
    for (const f of world.f) {
      if (!f) continue;
      f.cost = 6000;
      if (f.slot === 0) {
        if (f.hp < f.def.hp_max * 0.4) f.hp = f.def.hp_max;
        if (
          state.phase === "practice" &&
          stage.id !== "basic_mobility" &&
          f.ground &&
          f.mobility === "free" &&
          !f.move &&
          f.boost < f.def.boost_max * 0.35
        ) {
          f.boost = f.def.boost_max;
        }
      } else if (state.phase === "practice") {
        if (f.dead > 0) {
          f.dead = 0;
          f.hp = f.def.hp_max;
          f.down = 0;
          f.wake = 0;
        }
        if (!f.stun && !f.down && f.hp < f.def.hp_max * 0.65) {
          f.hp = f.def.hp_max;
        }
      }
    }
  }

  function curStepId() {
    return state.completed ? null : stage.steps[state.stepIndex]?.id ?? null;
  }

  function observeTick(world, events = []) {
    if (!world?.f?.[0]) return false;
    keepPracticeSafe(world);

    if (state.completed) return false;

    // Handle automated demo progression + callout pause checkpoints
    if (state.phase === "demo") {
      const seg = currentSegment();
      if (!seg) {
        startPractice();
        return false;
      }
      const justFinishedFrame = state.segFrame;
      state.segFrame++;
      const hitCallout = seg.callouts?.find((c) => c.atFrame === justFinishedFrame);
      if (hitCallout) {
        state.phase = "callout";
        state.callout = {
          tag: t(seg.tag ?? "动作拆解"),
          title: t(hitCallout.title),
          body: formatHintText(t(hitCallout.body), keyHints),
          focus: hitCallout.focus ?? seg.focus ?? "player",
          showLock: hitCallout.showLock ?? !!seg.showLock,
          segIndex: state.segIndex,
          segTotal: currentStepDef()?.demo?.segments?.length ?? 1,
        };
        return false;
      }
      if (state.segFrame >= seg.duration) {
        advanceDemoSegment();
      }
      return false;
    }

    if (state.phase !== "practice") return false;

    const a = world.f[0];
    const frame = world.frame ?? 0;
    const prevMove = state.prevMoveId;
    const curMove = a.move?.move_id ?? null;
    const curMob = a.mobility ?? "free";

    const lockSwitched =
      events.some((e) => e.type === "lockSwitch" && e.a === a) ||
      (state.initialOpponentSlot >= 0 && a.opponent && a.opponent.slot !== state.initialOpponentSlot && curStepId() === "switch_lock");
    if (events.some((e) => e.type === "lockSwitch" && e.a === a)) {
      state.lastLockSwitchFrame = frame;
    }

    const stepId = curStepId();
    let passed = false;

    if (stepId) {
      switch (stepId) {
        case "wasd":
          if (a.ground && curMob === "free" && !curMove && Math.hypot(a.vel.x, a.vel.z) > 1.5) {
            state.wasdTicks++;
          }
          if (state.wasdTicks >= 18) passed = true;
          break;
        case "bd":
          if (curMob === "bd") passed = true;
          break;
        case "step":
          if (curMob === "step") passed = true;
          break;
        case "inertia_jump":
          if (curMob === "inertiaJump") passed = true;
          break;
        case "main_shot":
          if (curMove === "main_shot") passed = true;
          break;
        case "charge_shot":
          if (curMove === "charge_shot") passed = true;
          break;
        case "sub_shot":
          if (curMove === "sub_shot") passed = true;
          break;
        case "special_shot":
          if (curMove === "special_shot") passed = true;
          break;
        case "retreat_volley":
          if (curMove === "special_melee") passed = true;
          break;
        case "melee_gunblade":
          if (curMove?.startsWith("melee")) passed = true;
          break;
        case "red_lock_hit": {
          const hitInRed = events.some((e) => e.type === "hit" && e.attacker === a && e.victim !== a);
          if (hitInRed && (a.castRed || redReticle(a, a.opponent))) passed = true;
          break;
        }
        case "green_lock_diff": {
          const isShot = curMove === "main_shot" || curMove === "sub_shot" || curMove === "special_shot" || curMove === "charge_shot";
          if (isShot && prevMove !== curMove && !redReticle(a, a.opponent)) passed = true;
          break;
        }
        case "weapon_cancel":
          if (
            prevMove === "main_shot" &&
            (curMove === "special_shot" || curMove === "special_melee")
          ) {
            passed = true;
          }
          break;
        case "bd_cancel":
          if (prevMove && !curMove && (curMob === "bd" || curMob === "step")) {
            passed = true;
          }
          break;
        case "switch_lock":
          if (lockSwitched) passed = true;
          break;
        case "lock_inherit_combo": {
          const recentSwitch = frame - state.lastLockSwitchFrame <= 180;
          const inheritedCancel = a.savedRedLock && curMove && prevMove !== curMove;
          const switchAttack = recentSwitch && curMove && prevMove !== curMove && ["main_shot", "sub_shot", "special_shot", "special_melee"].includes(curMove);
          if (inheritedCancel || switchAttack) passed = true;
          break;
        }
      }
    }

    state.prevMoveId = curMove;
    state.prevMobility = curMob;
    if (a.opponent) state.initialOpponentSlot = a.opponent.slot;

    if (passed) {
      if (autoDemo) {
        if (!state.practiceCleared) {
          state.practiceCleared = true;
          state.clearedAtFrame = frame;
          state.stepBannerUntil = frame + 300;
          return true;
        }
      } else {
        advanceStep(frame);
        return true;
      }
    }
    return false;
  }

  function skipStep() {
    advanceStep(match?.frame ?? 0);
  }

  function snapshot() {
    const a = match?.f?.[0];
    const b = a?.opponent;
    const dist = a && b ? Math.round(a.pos.distanceTo(b.pos)) : 0;
    const isRed = a && b ? redReticle(a, b) : false;
    const cur = currentStepDef();
    const seg = currentSegment();
    return {
      stageId: stage.id,
      number: stage.number,
      title: t(stage.title),
      subtitle: t(stage.subtitle),
      phase: state.completed ? "completed" : state.phase,
      practiceCleared: state.practiceCleared,
      isLastStep: state.stepIndex + 1 >= stage.steps.length,
      callout: state.callout,
      demoTag: seg ? t(seg.tag) : null,
      hasDemo: !!cur?.demo?.segments?.length,
      stepIndex: state.stepIndex,
      totalSteps: stage.steps.length,
      completed: state.completed,
      currentStep: cur
        ? {
            id: cur.id,
            title: t(cur.title),
            tip: formatHintText(t(cur.tip), keyHints),
            note: t(cur.note),
          }
        : null,
      steps: stage.steps.map((s, idx) => ({
        id: s.id,
        title: t(s.title),
        done: state.completed || idx < state.stepIndex,
        active: !state.completed && idx === state.stepIndex,
      })),
      lockStatus: a && b ? { dist, isRed, targetSlot: b.slot } : null,
      justAdvanced: (match?.frame ?? 0) <= state.stepBannerUntil,
    };
  }

  return {
    stage,
    state,
    isDemoRunning,
    isPausedCallout,
    activeCallout,
    sampleDemoInputs,
    continueCallout,
    confirmStepCleared,
    replayDemo,
    startPractice,
    observeTick,
    skipStep,
    snapshot,
  };
}
