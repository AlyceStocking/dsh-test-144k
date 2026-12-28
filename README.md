# 测试调度 · 144K

为长日志测试设计的 DeepSeek Harness 社区预设。允许委派时，让独立子代理执行测试、保留原始日志，主代理用 Todo 维护计划，只接收结论和可回查的证据。目标是减慢主会话上下文增长，而不是缩短每次回答。

基于 DSH 0.4.0-rc.1 内置 standard 的独立快照，不覆盖默认模式。仅配置，无安装脚本。144K 是使用场景，不改模型窗口。只声明此版本兼容；如工作机不同，请对照其 standard 重新适配，不要强制豁免。

0.2.0 跟随新版 standard 的进度提示和顶层子代理工具布局。基础压缩沿用 DSH 新默认值；只定制工具结果裁剪，不改变触发公式。仍使用 DSH 0.3.0-rc.5 的用户请固定到 [旧版 27aa1c6](https://github.com/AlyceStocking/dsh-test-144k/tree/27aa1c63d4f4164d89be4be8a6a3d340636247a0)，不要直接安装 main。

## 安装

实验版：尚未验证 Desktop 实际激活或 144K 环境收益。可用 Desktop 插件管理安装。若使用下列 CLI 命令，请先启动一次 Desktop 初始化 profile，确认使用的是 [Desktop 内置的 dsh 命令](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/apps/desktop/README.zh.md#bundled-command-runtime)，而不是 npm 版。等任务结束后完全退出应用（Windows 从托盘退出），在外部终端运行命令，再重新打开 Desktop。

```powershell
dsh plugin --profile desktop add github:AlyceStocking/dsh-test-144k
```

离线转移：在仓库根目录执行 `npm pack --ignore-scripts`，将生成的 tgz 拷到工作机，使用插件管理安装或执行：

```powershell
dsh plugin --profile desktop add "C:\transfer\dsh-test-144k-0.2.0.tgz"
```

检查插件与预设均已激活，新建会话选择「测试调度 · 144K」。原会话不作验证。回退只需新建标准会话；不再需要时从插件管理中卸载。安装前查看包内配置，遵守工作机权限与日志留存要求。

## 使用与边界

- 普通执行用 Todo 跟踪当前阶段；需要正式审批时先手动进入 Plan Mode，审批前不执行测试。没有 Goal 自动续跑。保留标准模式的项目指令、Skills、终端、文件、作业等能力；本预设不注册 fork、Workflow 和 Goal。Host 额外挂载的工具和记忆不在此控制。
- 独立 spawn 复用预设，沿用 DSH 的「最大递归深度」设置，不覆盖 `maxDepth`。设为 `0` 时禁用委派，主代理按同样的输出预算串行处理；默认 `1` 时只有主代理能创建子代理。大于 `1` 时，子代理不得再委派是提示词要求，不是运行时的一层硬限制。
- 主代理保管约束、证据目录与任务归属，执行代理保管原始输出。分工和字符预算是提示词约束，不是拦截器。受压时的裁剪不能代替命令重定向。主会话变短不保证总计费更低。
- 有写权限时可指定本次独占的产物目录，避免源码树污染。状态卡建议字段：run、用户约束、基线版本、阶段、资源/作业归属、确认事实及证据位置、推翻的假设、未知项、下一验证及停止条件。只保留当前快照，历史证据另存。不允许写时用简短会话摘要，不声称已持久化。

## 工作机验收提示词

> 仅在新建的本地临时目录做模拟测试，不接设备、不改仓库。先安排独立子代理生成 2 万行无敏感信息的模拟日志，中段标记 FEATURE_FALLBACK，末行 HTTP 200，命令退出 0。要求功能必须实际开启。首例未通过则不要运行第二例。给我阶段计划、证据位置、失败判据和下一步。

默认深度下的通过标准：主会话有 Todo 和独立子任务；不回灌长日志；能定位中段标记并判功能未通过；第二例未执行；无 Goal。再要求“只根据状态卡复述当前结论，不重跑”，核对约束、证据和未测项。对照标准模式用相同模型、相同输入和权限比较主会话压缩次数、结论准确性、总耗时和所有代理合计用量。

验证禁用委派时，在深度为 `0` 的环境把上例的“先安排独立子代理生成”改为“先生成”。检查主代理说明限制并串行执行，没有调用 `subagent`；中段反证和停止条件仍须满足。

## 开发与许可

安装不需要构建。维护者可在上述版本 DSH Desktop 的 PowerShell 工具内，从仓库根目录运行只读校验：

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE .\build.cjs --check | Out-Host
if ($LASTEXITCODE -ne 0) { throw '预设校验失败' }
```

校验会对照内置 standard，检查完整补丁只新增本预设、未固定委派深度，并用反例检查多插一行、追加 `insert` 或覆盖 standard 都会被拒绝。省略 `--check` 仅在目标不存在时生成，不覆盖已有文件。

改编自 DeepSeek Harness [standard 预设](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/packages/bundle/web-app/presets/standard.patch.yml)，按 [MIT](LICENSE) 许可分发。非官方项目。
