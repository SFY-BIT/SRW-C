# 在 AuroraCircuit 中接入 SRW-C

## 1. 官方从早期版更新了什么

早期基线为 [0390c3e](https://github.com/SwordElucidator/AuroraCircuit/tree/0390c3ef7da4d45057a2174edbeb9f71ab69a0ab)（12 月 3 日）。本次核对的官方 main 为 [08275d5](https://github.com/SwordElucidator/AuroraCircuit/tree/08275d52e64ee371283e2ac5d697920106a09c8f)（12 月 20 日，2026.12.20.6），与收到的 ZIP 对应。时间线依据[官方更新日志](https://github.com/SwordElucidator/AuroraCircuit/blob/08275d52e64ee371283e2ac5d697920106a09c8f/CHANGELOG.md)。

| 日期 | 官方更新 | 移植时要保留的行为 |
| --- | --- | --- |
| 12 月 4 日 | 荧、蒙德 | 官方角色包、地图包和元素动作 |
| 9 至 11 日 | 红锁、触控、近战和数值调整 | 输入分帧、追踪与命中处理 |
| 14 至 16 日 | 生存港区、觉醒调整、豆包 | 地形通行、物品、奶蛙调度 |
| 17 至 18 日 | Step、接地与落地预输入、分屏 2v2 | 同帧输入顺序、多个席位及相机 |
| 19 至 20 日 | 接力、空中追击、雪代（大） | 换人状态、专属滑行与追击 |

## 2. SRW-C 相对两版的贡献

本地对照用 [4477465](https://github.com/SFY-BIT/SRW-C/tree/4477465) 的 19 机版本，避免把后来接入的官方三机重复算成本地贡献。下表递归统计各版本 web 下的 JS 文件行数，忽略 CRLF 差异。文件数量包含本地化等模块，不能直接表示玩法改动规模。

| 文件 | 早期 | 官方新版 | SRW-C | 本次处理 |
| --- | ---: | ---: | ---: | --- |
| combat.js | 1811 | 4286 | 2176 | 官方 Match 继承 SRW-C 战斗循环，接入场地与模式 |
| locomotion.js | 551 | 1618 | 727 | 所有阵容使用 SRW-C 移动 |
| weapons.js | 1472 | 1964 | 1535 | 采用 SRW-C 武装逻辑，适配生存瞄准和回声 |
| input.js | 450 | 909 | 478 | 官方设备采样，SRW-C 处理战斗输入 |
| choreography.js | 1575 | 3384 | 1786 | 补齐三机站姿、骨架参数、招式和持装 |

[逐文件清单](upstream/matrix.csv) 中 base、official、srw 分别有 199、927、221 个文件。以早期版为准，815 个路径仅官方改变，26 个仅本地改变，84 个双方都改，26 个均未变。0 表示缺失或空文件。清单范围不含模型、音频、测试与打包脚本。

SRW-C 把起喷、持方向续推、转向、滑行、惯性跳、Step 和落地惩罚放在同一套移动规则中。机体系统用定义和钩子描述武装成本、派生、强化及弹体。详细设计见[混合 BD](HYBRID_BD_2026-12-19.md)和[机体接口](LAYER_INTERFACES.md)。第二版接入按席位选觉、S 觉射击、受击和 AI。动作编辑工具仍在 SRW-C 仓库内。

## 3. 官方如何试跑

准备 Node.js 24、Git 和 Git LFS。已有官方源码的维护者可从固定提交新建工作树。首次获取可执行以下命令。

```sh
git lfs install
git clone https://github.com/SwordElucidator/AuroraCircuit.git
cd AuroraCircuit
git switch --detach 08275d52e64ee371283e2ac5d697920106a09c8f
git lfs pull
```

将[覆盖包](upstream/SRW-C-08275d5.zip)解压至这个干净目录，保留官方其余文件。官方源码 ZIP 中可能只有 LFS 指针，缺少实际模型会导致载入失败。请先提交或另存已有改动。覆盖包 SHA-256 为 `3eed8f75e3be89817bbf3038e619aa36958a758f504389b8291de614f60afb9d`。

```sh
npm ci
node verify-sfy.mjs
npm start
```

打开 http://127.0.0.1:4174/ ，进入「单人对战 → SRW-C · 三机演示」，选择对手、难度和地图。普通选人也可选择新增机体。实战截图见[阿尔法](upstream/alpha.png)、[阿宙斯](upstream/zeus.png)、[丁吉尔苏](upstream/dingirsu.png)。

### 从源码重建

也可以跳过覆盖包，从未修改的官方目录生成新目录。在两个仓库的共同父目录执行以下命令。

```sh
git clone --single-branch -b demo/upstream-srw-core https://github.com/SFY-BIT/SRW-C.git
cd SRW-C
npm ci
node tools/merge-official.mjs ../AuroraCircuit ../AuroraCircuit-SRW
cd ../AuroraCircuit-SRW
npm ci
node verify-sfy.mjs
npm start
```

[生成器](../tools/merge-official.mjs)校验 20 个官方 Web 脚本、联机摘要脚本和包目录索引的内容摘要，拒绝已有输出路径。后续官方更新应先重审差异。丁吉尔苏的弹体、地刺、盾枪突进特效与强化装置由 [dingirsu-presentation.mjs](../tools/dingirsu-presentation.mjs) 单独打补丁，新增 `web/srw/dingirsu-fx.js` 与 `web/srw/enhancement-gear.js`，并把原 CS 槽改为展示「后＋特射 · 奏鸣解放」的冷却与强化剩余时间。直接审代码可看 [engine.patch](upstream/engine.patch)，其中不含独立的三机资源目录与 SRW-C 曲库音频，单独应用时还需要从覆盖包取出 `assets/packages/sfy`、`assets/audio/srw` 和 SFY 署名、许可文件。覆盖包已包含补丁结果与双曲库（官方 BGM / SRW-C 曲库），两种方法任选其一。

## 4. 第二版的接入边界

1. **开局即统一规则。** [内核装配脚本](../tools/install-srw-core.mjs)从 SRW-C 的 combat.js 和 ai.js 递归收集依赖，把 22 台机体的原始定义交给 SRW-C 的 prepare。生成的 web/srw 目录包含战斗、移动、机体钩子、觉醒、武装和 AI。官方 Match 继承内核，负责场地、席位、接力和生存模式接口。无需先选 SFY 机体。
2. **按动作锁距追击。** 普通格斗在红锁内根据目标距离调整起手，接近后制动，横格绕入。最多额外等待 24 帧，还受行程、垂直差和切诱导约束。主射和格斗保留各自锁距。例如丁吉尔苏主射 34 米、格斗 36 米。主射准星颜色不能决定格斗是否追击。后格、反击和独立突进沿用机体的专属分支。
3. **官方模式适配。** 保留官方菜单、设备采样、地图、分屏、接力的换人和 COST 规则、生存的物品和自由瞄准。莉莉在 SRW-C 的副射槽是换装，因此生存补给从特格提取蔷薇狙击。官方的表现层读取 SRW-C 的受击和 Step 事件。普通战斗使用 SRW-C 的复活与受击规则。
4. **本地与联机。** 本地难度页可按席位选择 F、S、E 觉醒，默认沿用机体配置。联机不读取本地席位覆盖值。官方规则摘要纳入 web/srw 和 web/srw/official-1220。联机两端与房间服务需要同版，尚未验证跨机长局、旧回放兼容和全部第三方机体包。
5. **后续维护。** 调整手感时修改 SRW-C 的 game/web 和机体源数据，重新生成并核验。覆盖包里的 web/srw/roster.js 是生成文件，包含实际使用的 22 台机体定义。单改官方 moves.json 不能更新这些内置战斗定义。保留官方兼容模块供表现与外围工具引用。

## 5. 验收依据与结果

基准为本仓库 [86c31a3 的 game 目录](https://github.com/SFY-BIT/SRW-C/tree/86c31a3/game)。用 Node.js 24 运行 `node verify-sfy.mjs`，可检查 22 机、10 图、觉醒选择、强制轮换、三场 180 帧生存和 11 场 1,200 帧 2v2 CPU 对战。另有三场 2,400 帧生存压力测试、浏览器三组单人对战和静态构建。

**374 组逐帧对照全部通过。** 每台机体 17 组，先静置 120 帧，采样接下来的 120 帧，对照位置、移动状态、招式、锁定、推进槽、目标 HP、倒地、硬直、主射弹量和出膛、命中、招式释放事件。位置保留五位小数。基准来自单独加载的 SRW-C 原版，保存在 [srw-reference.json](../tools/srw-reference.json)。测试输入与摘要计算见[验证脚本](../tools/verify-sfy.mjs.template)。该测试不覆盖所有手柄、触屏和网络输入组合。

| 平地单次输入，靶机 sylvie | 第一版 | 第二版，与 SRW-C 一致 |
| --- | --- | --- |
| 阿尔法 10 米正格 | 第 9 帧挥空 | 第 19 帧命中，54 伤 |
| 阿尔法 18 米正格 | 第 9 帧挥空 | 第 33 帧命中，54 伤 |
| 阿尔法 24 米正格 | 原地挥空 | 前移 17.25 米后挥空 |
| 阿尔法 10 米特格 | 前冲 12 米 | 后撤 12 米，四发共 72 伤 |
| 阿宙斯 10 米特射 | 139 伤 | 136 伤 |
| 丁吉尔苏 10 米正格 | 挥空 | 第 18 帧命中，62 伤 |
| 纯官方阵容 dual_k 12 米正格 | 第 15 帧挥空 | 第 21 帧命中，65 伤 |

[追击专项表](upstream/chase-v2.csv)记录 154 对相同输入的对照结果。gap_m 为水平起始距离，main、lock、max 为主射红锁、格斗红锁和突进行程参数，red 为起手红锁，hud 为扩展样本的待机准星。start 是招式起手参数，swing、hit 是实际挥击和首次扣血帧，move、side 为最大前移及侧移。空列表示未记录或不适用。

### 官方兼容性检查

以下四组选测共 166 项，132 项通过，34 项未通过。保留官方断言供排查兼容性使用，手感以 SRW-C 逐帧结果验收。

| 测试文件 | 未通过 | 观察 |
| --- | ---: | --- |
| local-input-timing | 7 | 起喷、跳跃和落地窗口等预期不同 |
| rapid-primary | 21 | 按下与松开、连续主射、组合键及落地预输入仍需按设备交叉验证 |
| relay | 0 | 8 项全部通过（22 机耐久、COST OVER 进十规则与接力复活事件已对齐官方 08275d5） |
| survival-beta | 6 | 药水 HP 上限校验已通过；余下 3 项借用武装姿态或音效、3 项地形跃迁断言（对齐官方空速与推进量后的路径差异） |

```sh
node --test tests/relay.test.mjs tests/survival-beta.test.mjs tests/local-input-timing.test.mjs tests/rapid-primary.test.mjs
npm run build
```

来源与使用范围见 [NOTICE](../NOTICE.md) 及 [LICENSE](../LICENSE)。
