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
| combat.js | 1811 | 4286 | 2176 | 保留官方 Match，接入机体生命周期、派生与强化 |
| locomotion.js | 551 | 1618 | 727 | 独立引入 SRW-C 移动，在官方入口选择规则 |
| weapons.js | 1472 | 1964 | 1535 | 复用官方弹道环境，接入连射调度和特殊武器 |
| input.js | 450 | 909 | 478 | 保留官方设备、蓄力和补帧采样 |
| choreography.js | 1575 | 3384 | 1786 | 补齐三机站姿、骨架参数、招式和持装 |

[逐文件清单](upstream/matrix.csv) 中 base、official、srw 分别有 199、927、221 个文件。以早期版为准，815 个路径仅官方改变，26 个仅本地改变，84 个双方都改，26 个均未变。0 表示缺失或空文件。清单范围不含模型、音频、测试与打包脚本。

SRW-C 把起喷、持方向续推、转向、滑行、惯性跳、Step 和落地惩罚放在同一套移动规则中。机体系统用定义和钩子描述武装成本、派生、强化及弹体。详细设计见[混合 BD](HYBRID_BD_2026-12-19.md)和[机体接口](LAYER_INTERFACES.md)。本地另有按席位自由选觉、S 觉射击、后坐与受击调整、AI 和动作编辑工具，这些没有整套迁入本示范。

## 3. 官方如何试跑

准备 Node.js 24、Git 和 Git LFS。已有官方源码的维护者可从固定提交新建工作树。首次获取可执行以下命令。

```sh
git lfs install
git clone https://github.com/SwordElucidator/AuroraCircuit.git
cd AuroraCircuit
git switch --detach 08275d52e64ee371283e2ac5d697920106a09c8f
git lfs pull
```

将[覆盖包](upstream/SRW-C-08275d5.zip)解压至这个干净目录，保留官方其余文件。官方源码 ZIP 中可能只有 LFS 指针，缺少实际模型会导致载入失败。请先提交或另存已有改动。覆盖包 SHA-256 为 `c57b7f04fd4fe00dd1377c557ce5f5c3500c57cd44979e0d2ea8697606e8ae3b`。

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

[生成器](../tools/merge-official.mjs)校验 12 个官方 JS 文件和包目录索引的内容摘要，拒绝已有输出路径。后续官方更新应先重审差异。直接审代码可看 [engine.patch](upstream/engine.patch)，其中不含三机资源及定义，单独应用时还需要从覆盖包取出 assets/packages/sfy 和 SFY 署名、许可文件。覆盖包已包含补丁结果，两种方法任选其一。

## 4. 建议官方按三步合并

1. **先接机体包。** 在 catalog.json 追加 sfy，注册三台机体的模型、立绘、HUD、动作和持装。准备阶段加载已展开的招式与终结技，重建取消派生引用，避免重复套用官方通用数值。
2. **再接战斗接口。** 在 combat.js 的出击重置、可用性、消费、启动、逐帧、收招和落地处调用 sfy-hooks。weapons.js 对接阿尔法后撤四连射、阿宙斯突进六连射和丁吉尔苏专属弹体。relay.js 保存丁吉尔苏强化及地枪状态。长期建议将示范中按 ID、variant 分派的逻辑一并移入包注册接口。
3. **最后切换移动。** Match 构造时检查出战及接力后备名单。包含 SFY 时，全员使用 sfy-motion 的通用移动、消耗、攻击许可和落地规则。特殊滑行、强制下落、援护、盾输入及专属状态仍走官方分支。独立出生点的生存模式使用官方移动，以保留地形跳跃路线。离线对照可用 `new Match({...data, srwMotion:true}, ids, stage)` 或将开关设为 false，同阵容对比。多人环境必须保证各端使用一致规则。

## 5. 验证结果与范围

固定 dual_k 对 sylvie，平地相距 30 米，静置 120 帧，向右输入 30 帧，仅首帧按下对应移动键。在同一合并版切换上述开关测得以下结果。

| 指标 | 官方 | SRW-C |
| --- | ---: | ---: |
| BD 首帧水平位移 | 0.20 m | 0.32 m |
| BD 第 30 帧累计位移 | 6.01 m | 10.78 m |
| 第 30 帧状态 | free | bd |
| Step 第 30 帧累计位移 | 5.70 m | 6.75 m |

混合对局以平地 10 米的 sylvie 为靶，使用官方键盘 pressToFire 输入，从按键当帧计为第 1 帧。

| 机体 | 主射出膛 | 主射扣血 | 其他验证 |
| --- | ---: | ---: | --- |
| 弗朗茨·阿尔法 | 11 F | 65 | 后撤连射第 12、19、26、33 帧出膛 |
| 天霆号阿宙斯 | 11 F | 75 | 突进连射第 11、15、19、23、27、31 帧出膛 |
| 丁吉尔苏 | 14 F | 66 | 特射地枪扣血 86 |

`node verify-sfy.mjs` 检查 22 机、10 图、上述主射及特殊武装、混合阵容 BD、接力强制轮换，并让三机各跑 180 帧 12 人生存。Edge 实测三组对战均进入星棱天文台，执行主射和特格输入。静态构建通过。官方以下四组共 166 项通过，覆盖原规则兼容性。

```sh
node --test tests/relay.test.mjs tests/survival-beta.test.mjs tests/local-input-timing.test.mjs tests/rapid-primary.test.mjs
npm run build
```

**尚需验证**　早期试验全局替换移动时有 17 项失败，涉及彩虹 Step、落地预输入、连射与生存地形。按阵容分流后官方回归通过，混合阵容仍需逐项核对这些窗口。官方伤害和觉醒仍在工作，例如阿宙斯特射的一组对照为合并版 139、SRW-C 136。尚未完成全部机体对局、长局联机同步和回放兼容测试。建议将规则版本写入联机握手与回放后再开放跨版本匹配。

来源与使用范围见 [NOTICE](../NOTICE.md) 及 [LICENSE](../LICENSE)。
