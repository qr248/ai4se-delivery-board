# AI4SE Delivery Board · PLAN

## 任务依赖概览

- T0 文档基线：无依赖。
- T1 失败测试基线：依赖 T0。
- T2 默认数据与总评估：依赖 T1。
- T3 task graph 与 TDD 评分：依赖 T1，可与 T4 并行。
- T4 安全、CI、分发规则：依赖 T1，可与 T3 并行。
- T5 导入导出：依赖 T2-T4。
- T6 Web 工作台 UI：依赖 T2-T5。
- T7 分发、CI、README：依赖 T6。
- T8 评审与收口：依赖 T1-T7。

## T0 · 规约和计划冻结

目标：

- 生成 `SPEC.md`、`PLAN.md`、`SPEC_PROCESS.md`、`AGENT_LOG.md` 初稿。
- 在冷启动验证前不写实现代码。

涉及文件：

- `SPEC.md`
- `PLAN.md`
- `SPEC_PROCESS.md`
- `AGENT_LOG.md`

预期实现要点：

- 明确项目 B 不构建 harness。
- 明确无外部 API、无真实凭据。
- 明确核心工程深度在可测试 rule engine，而不是 UI checklist。

验证步骤：

- 陌生 subagent 审查产品方向。
- 冷启动 subagent 仅凭 `SPEC.md` + `PLAN.md` 尝试执行 T1。
- 将问题记录进 `SPEC_PROCESS.md` 并修订文档。

状态：

- completed

## T1 · 编写 rule engine 失败测试

目标：

- 先写失败测试，覆盖核心规则入口。

涉及文件：

- `test/core.test.js`
- `src/core.js`
- `package.json`

预期实现要点：

- 测试断言以下函数存在并工作：`createDefaultState`、`evaluateWorkspace`、`validateTasks`、`scoreTddEvidence`、`scanSecrets`、`evaluateSecurity`、`evaluateDistribution`、`exportMarkdown`、`importWorkspace`、`buildReflectionOutline`。
- 此时 `src/core.js` 不存在或未实现，测试应失败。
- 测试使用 SPEC 中定义的 public API 返回形状，不自行发明字段名。

验证步骤：

- 运行 `npm test`，确认失败，记录红色结果到 `AGENT_LOG.md`。

状态：

- completed

## T2 · 默认数据与总评估规则

目标：

- 实现默认状态和总体完成度/阻塞项/warning 计算。

涉及文件：

- `src/core.js`
- `test/core.test.js`

预期实现要点：

- `createDefaultState()` 生成完整 B 项目交付物。
- `evaluateWorkspace()` 计算完成度、阻塞项、warning、下一步建议。
- API 返回字段必须匹配 SPEC：`completionPercent`、`completedRequired`、`totalRequired`、`blockers`、`warnings`、`nextActions`。
- done 但无证据产生 warning。
- 缺少必交项、测试命令、unit-test job、分发形态、WebUI URL 产生 blocker。

验证步骤：

- `npm test` 中 T2 相关测试通过。
- 保留 T3/T4/T5 相关测试仍失败或待实现时的 TDD 记录。

状态：

- completed

## T3 · Task graph 与 TDD 评分

目标：

- 实现 PLAN task 校验和 TDD 证据评分。

涉及文件：

- `src/core.js`
- `test/core.test.js`

预期实现要点：

- `validateTasks()` 检查重复 id、缺失依赖、循环依赖。
- done task 缺红色测试、绿色测试或 commit hash 产生 warning。
- `scoreTddEvidence()` 返回分数和缺失原因。

验证步骤：

- 重复 id 测试通过。
- 循环依赖测试通过。
- done task 缺 commit hash 测试通过。

状态：

- completed

## T4 · 安全、CI 与分发规则

目标：

- 实现凭据安全、secret scanner、CI 和分发检查。

涉及文件：

- `src/core.js`
- `test/core.test.js`

预期实现要点：

- `scanSecrets()` 检测常见 token/key 形态。
- `evaluateSecurity()` 区分无 API、有 API 且缺方案、有 API 且方案完整。
- `evaluateDistribution()` 检查测试命令、unit-test job、CI pass 证据、分发形态和 WebUI URL。
- 明确这些检查只验证用户录入证据，不自动证明远端 CI 真实性。

验证步骤：

- 无外部 API 不产生凭据 blocker。
- 有 API 但无安全方案产生 blocker。
- 疑似 key 产生 warning。
- 缺 unit-test job 产生 blocker。

状态：

- completed

## T5 · 导入导出与报告生成

目标：

- 支持 JSON schema 校验、状态恢复和 Markdown 报告生成。

涉及文件：

- `src/core.js`
- `test/core.test.js`

预期实现要点：

- `exportMarkdown()` 生成阻塞项、warning、交付物、task、安全、分发摘要。
- `importWorkspace()` 校验 schema，错误输入不得覆盖当前状态。
- 导出内容包含生成时间。

验证步骤：

- 有效 JSON 可导入。
- 无效 JSON 返回错误。
- Markdown 包含 blocker 与 evidence 字段。

状态：

- completed

## T6 · Web 工作台 UI

目标：

- 实现可使用的第一屏工作台，而不是 landing page。

涉及文件：

- `index.html`
- `styles.css`
- `src/app.js`
- `src/core.js`

预期实现要点：

- 顶部显示完成度、阻塞数、warning 数、最近保存时间。
- 分区展示交付物、PLAN/TDD task、安全、CI/分发、反思辅助、导出。
- 支持新增 task、删除 task、更新状态和证据。
- localStorage 保存，失败时降级到内存状态并提示。

验证步骤：

- 浏览器打开页面能交互。
- 修改状态后完成度实时更新。
- 刷新后状态保留。
- 主要文本在桌面和移动宽度不溢出。

状态：

- completed

## T7 · 分发、CI 与 README

目标：

- 补齐课程要求的可一键测试、容器分发和 CI 配置。

涉及文件：

- `README.md`
- `Dockerfile`
- `.gitlab-ci.yml`
- `package.json`
- `scripts/serve.mjs`
- `.dockerignore`
- `.gitignore`

预期实现要点：

- `npm test` 一键测试。
- `npm start` 本地运行。
- Docker 单条 build + run。
- `.gitlab-ci.yml` 包含名为 `unit-test` 的 job。
- README 写清项目简介、安装、运行、分发命令、目录结构、安全边界、已知限制。

验证步骤：

- `npm test` 通过。
- `npm start` 可本地预览。
- `docker build` 尽量验证；当前本机无 Docker 命令，已在 `AGENT_LOG.md` 记录未验证。

状态：

- completed

## T8 · 两阶段评审与收口

目标：

- 先做 spec 合规检查，再做代码质量检查，修复 critical issue。

涉及文件：

- 全项目文件
- `AGENT_LOG.md`
- `SPEC_PROCESS.md`
- `REFLECTION.md`

预期实现要点：

- 记录 subagent 审查反馈。
- 标记 PLAN 任务状态。
- `REFLECTION.md` 只提供学生本人填写模板，不代写正文。

验证步骤：

- `npm test` 最终通过。
- 检查交付物清单覆盖 B 项目要求。
- 检查没有真实凭据。

状态：

- in-progress
