# 单角色动作编排室

## 编排与交付

1. 双击便携版的 `02-动作制作/Studio.bat`，进入「内容包 → 动作编排室」。源码开发版地址为 [actions.html](http://127.0.0.1:4186/actions.html)。直接打开离线单文件可以玩，编排室需由本地服务打开。
2. 选择官方角色，或点击「打开 EX 包」从电脑选择已有 ZIP。模型、招式及每招帧长取自角色定义。先看阿尔法和阿宙斯的特格，分别是后撤时用左臂配平、前冲时压低肩膀。暂停并拖动时间条，点击「看原动作」在相同帧比较。
3. 先确定本角色的发力动作、非持械手在做什么、空中如何收腿、落点如何卸力。按招式、派生、形态选择，分别设置两只手的预备、接触和收招。先做地空共用，空中需要不同动作时再单独增加空中版本。预览使用实装骨架和握持约束，原地播放。位移、特效、打击点与镜头需要进游戏验收。
4. 点击「写入当前草稿」，可继续切换招式。页面会提示与其他已导入编排完全相同的动作。仅靠更改名称无法消除重复提示。该提示只比较参数，不能判定轮廓相似度。草稿保存在当前页面内存里，关闭前导出。载入同一角色的动作 JSON 会替换该角色当前草稿。
5. **EX 作者**选择「另存 EX 包」，导出的是打开的原 ZIP 加当前一名角色的修改。其他角色和地图保留。导出后在游戏的内容包管理中导入新 ZIP。要继续改包内另一人，请先保留各自 JSON，再刷新并打开上次导出的 ZIP。EX 仍沿用 rifle 或 transform 的战斗定义。
6. **官方角色作者**导出 JSON。在源码项目根目录运行 `node studio/fighter-actions.mjs check 路径` 校验，确认后运行 `node studio/fighter-actions.mjs install 路径`。安装只写入文件中指定的官方角色，重新启动开发服务后检查。已有动作文件会被本次完整草稿替换，先保存旧版。执行 `npm run offline` 更新发行文件。便携版自身不回写官方资源。

## 数据入口

每名角色的 `fighter.json` 可声明 `"choreography": "actions.json"`，路径相对该角色的目录。独立于 `moves.json`，重导数值不会覆盖动作。旧角色可完全省略。文件为纯 JSON，禁用任何脚本执行。下面示例用于新角色，需将代号修改为实际值。

```json
{
  "version": 1,
  "fighter": "harbor_scout",
  "clips": [{
    "move": "special_melee",
    "label": "侧身抬臂",
    "right": ["cover", "high", "lead"],
    "left": ["guard", "balance", "rest"],
    "ground": "rise",
    "air": "vault",
    "side": -1,
    "power": 1,
    "keys": [{"at":0},{"at":0.55,"chestYaw":15},{"at":1,"bank":-8,"shift":0.06},{"at":2},{"at":3}]
  }]
}
```

- `move` 支持八个常规槽位及独立的 `ultimate`。可附加 `variant`、`branch`（front / left / right / back / bd / finish）、`form`（base / mecha）、`space`（ground / air）。按上述顺序优先匹配更具体的条件，未匹配沿用既有编排。两名 EX 即使共用相同模板，也只读取各自文件。
- `side` 为 1 或 -1，`power` 为 0.3–1.5。姿态词表见编排室下拉菜单和 `web/fighter-actions.js`。每个文件限 1–96 个动作。重复选择器、越界值和未知字段都会被拒绝。
- 可选 `keys` 为 2–32 个严格递增的时点。0、1、2、3 分别表示起手、生效、收招开始、结束。小数按所处阶段比例插值，跟随该招实际帧长与停帧，未写通道在该关键帧为零，首尾之外延用端点并乘动作权重。
- 身体偏移叠加在基础姿态上。角度使用度，范围 ±60。pitch / bank 表示前倾与侧倾，hipYaw / chestYaw 表示转髋与转胸，ribPitch / ribBank 表示胸腔俯仰与倾侧，airTurn 为空中转体。depth / shift 为下沉与横移，限 ±0.35，drive 为前送，限 ±0.45，footLift 提脚限 ±0.5，airKnee 抬膝、airTrail 展腿限 ±0.7。它们影响显示姿态，不移动战斗坐标。
- 姿态输出仍受握持、瞄准、脚底与取消过渡约束。特殊形态或代码动态派生可能无法在编辑器枚举，校验会提示这些条目，需在实战核对。没有任何自定义动作时，移除 `fighter.json` 中的引用即可回退。

## 验收

```powershell
node studio/fighter-actions.mjs audit
node --test tests/fighter-actions.test.mjs tests/fighter-packages.test.mjs
npm run build
npm test
```

最后一条需要已启动开发服务器。比较同机位起手、生效和收势的正背面剪影，检查左右派生与地空切换、命中停顿、取消过渡和未配置角色。射击应核对实际枪口，近战应核对刃尖，不要通过扩大判定去补动画。

