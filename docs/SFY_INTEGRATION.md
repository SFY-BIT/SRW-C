# SRW-C 战斗与机体系统接入说明

示范分支从 SRW-C 的 a8df262 出发，引入 [AuroraCircuit 08275d5](https://github.com/SwordElucidator/AuroraCircuit/tree/08275d52e64ee371283e2ac5d697920106a09c8f) 的三名新角色。已有系统的代码主要位于分支基线中。仅查看本次提交的差异会漏掉输入、取消、战斗和动作系统本身。

## 先复测手感，再合并模块

在仓库根目录执行 `npm ci`，使用 Node.js 24。以下测试可以分别运行。

| 想验证的能力 | 命令 | 接入位置 |
| --- | --- | --- |
| 补帧采样、方向续推、同向重复点火、落地预输入 | `node --test game/tests/hybrid-movement.test.mjs` | [输入](../game/web/input.js)、[机动](../game/web/locomotion.js)、[战斗](../game/web/combat.js) |
| S 觉点射缓存、武装互取消、独立选觉 | `node --test game/tests/shot-burst-controls.test.mjs` | [主射队列](../game/web/primary-taps.js)、[射击规则](../game/web/ranged-rules.js)、[席位协议](../game/web/room-wire.js) |
| 组合键、满蓄松手、后撤连射派生 | `node --test game/tests/alpha-controls.test.mjs` | [组合键](../game/web/combo-chords.js)、[阿尔法特格](../game/web/franz-alpha-special-melee.js) |
| 角色状态、弹体、独立动作 | `node --test game/tests/fighter-actions.test.mjs game/tests/integration.test.mjs` | [行为注册](../game/web/unit-hooks.js)、[丁吉尔苏](../game/web/dingirsu.js)、[动作校验](../game/web/fighter-actions.js) |
| 房间握手与同步 | `node --test game/tests/rooms.test.mjs` | [规则快照](../game/scripts/official-source.mjs)、[服务](../game/scripts/rooms.mjs) |

### 推荐合并顺序

1. 先在原工程保留其菜单、模式、地图、轮换和求生生命周期。移入 [unit-hooks.js](../game/web/unit-hooks.js) 的注册接口，让客户端与房间服务在准备阵容前都执行同一个注册入口。参考 [game-units.js](../game/web/game-units.js)。钩子分别按角色 ID、招式 variant 和弹体 type 分派，同一钩子重复注册会报错。
2. 按战斗阶段接入。装配时准备招式与觉醒技，创建及复活时重置专属状态，出招时检查并消耗资源，模拟帧中推进状态，发射与命中时调用对应武装逻辑。丁吉尔苏的强化、地枪与抓取可作为纵向样例。轮换应分别保存每个驾驶员的弹药、强化余时、冷却、觉醒和一次性技能状态。
3. 将输入处理和武装取消作为一组接入。键盘采样、逻辑帧队列、起手、实际出膛与取消判定是不同时间点。使用同样的按键序列，将原工程与 SRW-C 的出膛事件对齐，再决定冲突的规则。尤其注意空弹、受击、觉醒结束和落地时清理旧输入。
4. 接入三个 SRW-C 内置角色目录、独立动作和表现接口。需要同时加载角色清单与 moves.json、actions.json，登记觉醒技、HUD、语音及特效。原工程已有自己的 prepare 和觉醒技表，需按机体选择一次初始化流程，避免重复修正和缺少觉醒技定义。公开 EX 模板包不能直接承载这些扩展。
5. 启用服务端相同的角色目录和规则摘要。客户端及服务端都应重建，版本不同应拒绝加入。联机验证建议在独立测试服务完成。

## 这次反向接入的实现

[官方角色目录](../game/assets/packages/official_1220/) 保存三台机体资源，保留原 ID。上游 ai_girls、arknights、base 中的三机集中登记为一个内置包，避免重复注册原来的 16 台。五个模型均按 ZIP 所带 Git LFS 指针核对 SHA-256。

[适配模块](../game/web/official-1220/register.js) 注册上游已准备的武装和分段觉醒技。战斗层保留本地取消派生和点射节奏。豆包接入独立的奶蛙编队调度，荧的冰矛按射弹处理，雪代（大）在燕返后切换空滑武装。空滑转向和耗气在 SRW-C 内做了适配。模型层保留星剑的独立材质，并识别雪代单剑模型自带的完整网格。联机规则摘要递归覆盖子目录脚本。

### 复核上游数值

在已安装依赖的本仓库运行下列命令，将最后一项替换为可信的官方源码根目录。工具会执行该目录的角色加载与战斗准备代码，默认只比较三个角色的定义。原始雪代（大）是继承模板，直接复制其原始 moves.json 会缺少展开后的武装。

```sh
node tools/upstream-kits.mjs ../AuroraCircuit-main
```

加 `--write` 可重新生成三份 moves.json。模型、配音、注册逻辑与特效需独立更新。随后运行 `npm run build`、`npm test` 和 `npm run actions`。

## 验收基准和边界

十米平地、静止对手、单次按键，以出膛事件和实际扣血为准。阿尔法主射 11F / 65，阿宙斯 11F / 75，丁吉尔苏 14F / 66。另检查后撤四发、突击六发和地枪 86 伤害。新增机测试覆盖奶蛙 4 / 6 / 3 次发射、雷影三发、冰矛 21F、进入和退出空滑、三组各 900 帧噩梦 AI 对战。

这些测试没有证明全招式、演出或 AI 胜率与上游一致。角色专属材质、奶蛙外观、空滑派生和角色语音仍需逐项比对。当前示范不含新版轮换、求生和蒙德地图，未在原项目的线上服务测试。不要把 19 机版本的平衡数据当作 22 机评测结果。
