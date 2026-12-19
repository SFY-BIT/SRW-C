# SRW-C

基于 Aurora Circuit 的本地非商业改版。当前快照保留 19 名角色、混合 BD、射击反馈、觉醒选择和 S 觉射击取消。暂停开发中的轮换、求生等模式未纳入。

## 从源码启动

使用 Node.js 24，在仓库根目录运行 npm ci，然后运行 npm start。每次启动都会重新构建。默认只监听本机。

| 分区 | 位置 | 入口 |
| --- | --- | --- |
| 游戏本体 | game/web、game/assets | [启动游戏](http://127.0.0.1:4186/) |
| 动作制作 | studio | [动作编排室](http://127.0.0.1:4186/actions.html) · [制作指南](docs/FIGHTER_ACTIONS.md) |
| 房间服务与构建 | game/scripts | npm run build 生成 game/dist |
| 回归测试 | game/tests | npm test 覆盖移动、射击、觉醒、阿尔法、动作和房间服务 |
| 设计资料 | docs | [移动调校](docs/HYBRID_BD_2026-12-19.md) · [机体溯源](docs/EXVS_UNIT_ORIGINS.md) |

使用 npm run actions 检查角色动作。npm run offline 可生成单文件游戏，编排室需要本地服务。若要在可信局域网内联机，启动前设置环境变量 HOST 为 0.0.0.0，其他设备通过主机局域网地址和 4186 端口连接，所有玩家应使用同一构建。

## 数据与版本

本仓库使用已压缩的发行资源，未包括高精度制作母版、旧版本、原工程提交历史或个人战绩。专项测试只覆盖表中范围。旧版开发笔记中的路径和测试数量对应原工作区。服务运行后在 game/.match-data 生成独立数据库，浏览器偏好由各设备自行保存。请勿把运行过的目录直接分享。

原项目和第三方素材的署名及使用条件见 [NOTICE.md](NOTICE.md)。

## Windows 便携版

在 Windows x64 上先执行 npm run build，再执行 node tools/portable.mjs "当前 Node.js 版本的 LICENSE 文件路径"。脚本会创建 release/SRW-C-win64，包含独立的游戏、编排室和局域网入口。打包前先移走同名旧目录，避免混入历史数据。
