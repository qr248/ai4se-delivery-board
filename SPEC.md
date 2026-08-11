# AI4SE Delivery Board · SPEC

## 1. 问题陈述

AI4SE 期末项目的要求不是单纯“做出一个应用”，而是要求学生留下完整的工程过程证据：SPEC、PLAN、SPEC_PROCESS、AGENT_LOG、TDD、CI、分发、部署 URL、凭据安全说明、反思等。手工用文档和表格追踪这些要求时，学生容易遗漏硬性项，例如 `.gitlab-ci.yml` 必须包含 `unit-test` job、README 必须写清 key 的安全配置方式、PLAN 必须持续记录 task 状态与 commit hash。

AI4SE Delivery Board 是一个面向 AI4SE 课程学生的静态 Web 工作台，用于把课程要求转化为可检查、可记录、可导出的交付清单。它不替学生写项目，也不替学生写反思，而是帮助学生把工程证据组织清楚，降低遗漏风险。

目标用户：

- 正在完成 AI4SE 期末项目 B 的学生。
- 想用 Superpowers / Codex / Claude Code 等 agentic workflow 做过程记录的学生。
- 需要在提交前自查交付物完整性的学生。

项目值得做的原因：

- 课程要求多、硬性项多、过程证据占比高，人工追踪容易漏。
- 该工具本身服务 AI4SE 工程流程，和课程主题高度相关。
- 纯前端静态应用可离线运行、低部署成本、无外部凭据风险，便于分发和验收。

## 2. 用户故事

1. 作为 AI4SE 学生，我希望看到项目 B 的所有必交项和硬性规则，这样我能知道当前还缺什么。
2. 作为 AI4SE 学生，我希望为每个交付物记录状态、证据链接和备注，这样提交前可以快速复核。
3. 作为 AI4SE 学生，我希望系统能根据当前状态计算风险等级和完成度，这样我能优先修复会导致扣分的项。
4. 作为 AI4SE 学生，我希望维护 PLAN task、TDD 红绿重构证据和 commit hash，这样我能证明过程不是一次性补文档。
5. 作为 AI4SE 学生，我希望导出 Markdown 报告和 JSON 备份，这样我能把结果放入 README、AGENT_LOG 或提交材料。
6. 作为 reviewer，我希望看到凭据安全、CI、分发、部署这几个高风险项是否有证据，这样我能快速判断项目是否达到工程闭环。

## 3. 功能规约

### 3.0 规则引擎边界

本项目不能退化为静态 checklist。核心贡献必须是可测试的规则引擎：它根据用户录入的交付证据，确定性地产生完成度、阻塞项、warning、下一步建议和导出报告。

阻塞项定义：

- 缺少必交文档：`SPEC.md`、`PLAN.md`、`SPEC_PROCESS.md`、`README.md`、`AGENT_LOG.md`、`REFLECTION.md`。
- 缺少一键测试命令。
- `.gitlab-ci.yml` 未声明 `unit-test` job。
- 未选择任何分发形态。
- 缺少 WebUI URL。
- 声明使用外部 API 但没有凭据安全方案。
- task 依赖图存在重复 id、缺失依赖或循环依赖。

Warning 定义：

- 交付物标记 done 但缺少证据链接或文件路径。
- done task 缺少红色测试说明、绿色测试说明或 commit hash。
- secret scanner 发现疑似 key。
- CI pass 记录为手动录入，无法被本工具自动验证真实性。

完成度算法：

- 必交交付物按 done 数量计算基础完成度。
- 阻塞项不直接改变百分比，但在顶部单独显示。
- warning 单独计数，帮助用户排序风险。
- 导出报告必须列出阻塞项、warning 和证据摘要，不能只输出百分比。

Public API 契约：

- `createDefaultState(options)` 返回完整 `WorkspaceState`。`options.now` 可选，用于测试中固定 `metadata.updatedAt`；未传入时使用当前时间 ISO 字符串。默认 deliverable 只包含项目 B 必交项，默认状态为 `not-started`。
- `evaluateWorkspace(state)` 返回 `{ completionPercent, completedRequired, totalRequired, blockers, warnings, nextActions }`。完成度只按 `required: true` 的交付物计算。`blockers` / `warnings` 的元素格式为 `{ code, area, message, targetId }`，其中 `targetId` 可为空。
- `validateTasks(tasks)` 不抛异常，返回 `{ valid, errors, warnings }`。重复 id、缺失依赖、循环依赖进入 `errors`；done task 缺少 TDD 证据或 commit hash 进入 `warnings`。
- `scoreTddEvidence(task)` 返回 `{ score, missing }`。红色测试、绿色测试、commit hash 各占核心分，缺失项写入 `missing`。
- `scanSecrets(text)` 返回 `{ findings }`。finding 格式为 `{ type, index, preview }`；`preview` 必须脱敏，不返回完整 secret。
- `evaluateSecurity(profile)` 返回 `{ blockers, warnings, summary }`。无外部 API 时不产生凭据 blocker；有 API 但无安全方案时产生 blocker。
- `evaluateDistribution(profile)` 返回 `{ blockers, warnings, summary }`。检查测试命令、`unit-test` job、CI pass 证据、分发形态和 WebUI URL。
- `exportMarkdown(state, evaluation, options)` 返回 Markdown 字符串。`options.generatedAt` 可选，用于稳定测试；报告必须包含 Summary、Blockers、Warnings、Deliverables、Tasks、Security、Distribution。
- `importWorkspace(jsonText)` 返回 `{ ok, state, error, warnings }`。JSON 无效或 schema 不匹配时 `ok=false`，不返回替换用 state；未知状态回退时写入 warning。
- `buildReflectionOutline(state, evaluation)` 返回反思证据提纲，明确不是最终反思正文。

### 3.1 交付物清单模块

输入：

- 用户勾选交付物状态：not-started、in-progress、blocked、done。
- 用户填写证据链接、文件路径、备注。

行为：

- 内置项目 B 交付物规则，包括 SPEC、PLAN、SPEC_PROCESS、源码、README、AGENT_LOG、`.gitlab-ci.yml`、CI pass 记录、REFLECTION、WebUI URL。
- 对硬性项给出 risk flag，例如缺失 CI、缺失部署 URL、README 未覆盖安全边界。
- 按模块展示当前完成度。

输出：

- 总体完成度、硬性阻塞项数量、每项状态。
- 可导出的 Markdown checklist。

边界条件：

- 用户未填写证据时，done 状态仍允许保存，但风险引擎标记为“缺证据”。
- 空白备注合法。

错误处理：

- 无效状态值回退为 not-started。
- 导入 JSON schema 不匹配时拒绝并展示错误信息。

### 3.2 PLAN / TDD 证据模块

输入：

- task 编号、标题、依赖、当前状态、失败测试说明、绿色测试说明、commit hash。

行为：

- 按 task 维护红绿重构证据。
- 检查 task 是否缺少失败测试说明。
- 检查 done task 是否缺少 commit hash。
- 标出阻塞依赖。

输出：

- task 表格、TDD 完整性评分、可导出的 PLAN 更新片段。

边界条件：

- commit hash 可为空，但 done task 会被标记风险。
- 允许没有依赖。

错误处理：

- 重复 task id 时阻止保存。
- 循环依赖时显示错误，不更新状态。

### 3.3 凭据与安全自查模块

输入：

- 项目是否调用 LLM/API。
- 凭据存储方案：无凭据、OS keychain、secret manager、encrypted file、`.env` 明文风险说明。
- 用户粘贴的待检查文本片段，例如 README 或 `.env.example`。

行为：

- 若用户声明无外部 API，则记录“不需要真实 key”，但仍要求 README 说明安全边界。
- 若用户声明有 API，则要求录入、更新、清除、状态查看不回显明文等流程证据。
- 对粘贴文本运行本地 secret pattern scanner，只在浏览器内检查，不上传。

输出：

- 凭据安全风险等级。
- 可复制的 README 安全边界说明草稿。

边界条件：

- scanner 只做启发式检测，不保证发现所有秘密。
- 用户粘贴的内容不离开浏览器。

错误处理：

- 超长文本截断到 200KB 并提示。

### 3.4 CI / 分发 / 部署模块

输入：

- 测试命令、CI 文件路径、unit-test job 名称、Docker/二进制/包分发选择、部署 URL。

行为：

- 检查是否配置一键测试命令。
- 检查是否选择至少一种分发形态。
- 检查 WebUI URL 是否存在。
- 生成 README 中的运行/分发段落。

输出：

- CI 与分发完成度。
- Docker 命令、测试命令、部署说明的 Markdown 片段。

边界条件：

- URL 格式错误时标红，但允许暂存。
- 分发形态可多选。

错误处理：

- 无测试命令时将 CI 视为 blocked。

### 3.5 导入 / 导出模块

输入：

- 用户当前 workspace 状态。
- 用户导入的 JSON 备份。

行为：

- 将所有状态保存到 localStorage。
- 支持导出 JSON 备份。
- 支持导出 Markdown 提交报告。

输出：

- `delivery-board-export.json`
- `delivery-report.md`

边界条件：

- localStorage 不可用时退化为内存状态并提示。

错误处理：

- JSON parse 失败时显示错误，不覆盖当前状态。

### 3.6 反思辅助模块

输入：

- 用户已经录入的过程证据、subagent 审查反馈、TDD 红绿记录。

行为：

- 只生成反思提纲和证据索引。
- 不生成可直接提交的 1500-2500 字正文。
- 明确提醒课程要求反思报告由学生本人撰写。

输出：

- 可复制的 `REFLECTION.md` 结构。
- 与 `AGENT_LOG.md`、`SPEC_PROCESS.md` 对应的证据提示。

边界条件：

- 不声称 AI 已代写反思报告。

错误处理：

- 缺少过程证据时显示“证据不足”，不编造。

## 4. 非功能性需求

性能：

- 首屏加载目标小于 1 秒，应用总资源保持轻量。
- 规则计算在 100 个 task 内应低于 50ms。

安全：

- MVP 不调用外部 LLM 或付费 API，不收集真实凭据。
- 所有用户数据只保存在浏览器 localStorage 或用户下载的文件中。
- secret scanner 只在本地浏览器执行。
- README 必须说明 `.env` 的明文风险和本项目“不需要真实 key”的安全边界。

可用性：

- 第一屏直接是工作台，不做营销页。
- 关键阻塞项始终可见。
- 支持键盘可访问的表单控件。

可观测性：

- 前端显示最近一次保存时间。
- 导出报告包含生成时间、完成度和阻塞项摘要。

## 5. 系统架构

组件：

- Static Web UI：`index.html`、`src/app.js`、`styles.css`。
- Rule Engine：`src/core.js`，负责规则、评分、风险检测、导出。
- Persistence Adapter：浏览器 localStorage，失败时使用内存状态。
- Test Suite：Node 内置 `node:test`，测试 rule engine。
- Distribution：Docker + 静态文件服务。

数据流：

1. 用户在表单中更新交付物、task、安全、CI、部署信息。
2. UI 将变更传给 core rule engine。
3. rule engine 计算完成度、风险和导出文本。
4. persistence adapter 保存状态。
5. 用户导出 JSON 或 Markdown。

外部依赖：

- 无运行时外部 API。
- 无真实 LLM 供应商。
- Node.js 仅用于本地开发、测试和静态文件服务。

## 6. 数据模型

`WorkspaceState`：

- `deliverables: Deliverable[]`
- `tasks: PlanTask[]`
- `security: SecurityProfile`
- `distribution: DistributionProfile`
- `metadata: { projectName, updatedAt }`

状态枚举：

- 交付物与 task 状态均使用 `not-started`、`in-progress`、`blocked`、`done`。
- 导入时遇到未知状态，交付物和 task 均回退为 `not-started`，并在导入结果中保留 warning。

`Deliverable`：

- `id: string`
- `title: string`
- `required: boolean`
- `status: string`
- `evidence: string`
- `notes: string`

`PlanTask`：

- `id: string`
- `title: string`
- `dependsOn: string[]`
- `status: string`
- `redTest: string`
- `greenTest: string`
- `commitHash: string`

`SecurityProfile`：

- `usesExternalApi: boolean`
- `credentialStrategy: string`
- `readmeBoundary: string`
- `sampleText: string`

`DistributionProfile`：

- `testCommand: string`
- `ciPath: string`
- `hasUnitTestJob: boolean`
- `distributionModes: string[]`
- `webUrl: string`
- `ciPassEvidence: string`

## 7. 凭据与分发设计

凭据：

- 本项目 MVP 不需要用户录入任何 API key。
- 不集成 GitHub/GitLab API，只允许用户手动粘贴 CI 状态或 URL。
- secret scanner 的输入只在浏览器本地处理，不上传、不写日志。
- README 明确说明：如果未来加入外部 API，应使用平台 secret store 或 OS keychain，不得硬编码，不得提交 `.env`。

分发：

- 容器分发为主：`docker build` + `docker run` 启动静态 WebUI。
- 本地开发分发：`npm test` 一键测试，`npm start` 启动本地静态服务。
- 云部署：静态站点，可部署到 Sites / Vercel / Netlify / GitHub Pages。

目标平台：

- Node.js 22+。
- 现代浏览器：Chrome、Edge、Firefox、Safari 当前稳定版本。

## 8. 技术选型与理由

- 语言：JavaScript。理由是前端和测试可共用 rule engine，降低栈复杂度。
- 前端：原生 HTML/CSS/JS。理由是避免网络安装依赖，便于离线验收和容器分发。
- 测试：Node 内置 `node:test`。理由是无需安装第三方测试框架。
- 分发：Docker + 静态站点。理由是满足课程分发要求，也适合 WebUI。
- LLM 供应商：无。理由是本工具做确定性合规追踪，不需要模型推理。
- Open Design：采用其“工作台/控制台式 UI”原则：密集但清晰的信息结构、克制色彩、可扫描表格和状态标签。由于不安装额外设计系统包，具体实现为本项目的轻量 CSS 设计约束。

## 9. 验收标准

- 用户能在浏览器中查看项目 B 交付物清单并修改状态。
- 系统能根据状态计算完成度、阻塞项、warning 和下一步建议。
- done 交付物缺证据时能被标记风险。
- PLAN task 支持依赖、TDD 证据和 commit hash 检查。
- 重复 task id 和循环依赖被拒绝。
- 凭据自查能区分“无外部 API”和“有 API 且缺少安全方案”。
- secret scanner 能发现常见 API key 形态，且不需要网络。
- CI/分发模块能检查测试命令、unit-test job、分发形态、CI pass 证据和 WebUI URL。
- 用户能导出 JSON 备份和 Markdown 报告。
- 反思模块只输出结构与证据索引，不代写最终正文。
- `npm test` 可一键运行并通过。
- Docker 镜像可构建并启动 WebUI。

## 10. 风险与未决问题

- 该项目是流程工作台，可能被质疑为“课程清单包装器”。对策：核心 rule engine 必须可测试，覆盖依赖图、风险评分、导入导出、secret scanning，而不是只做静态 checklist。
- 不调用 LLM 可能被误解为不够“AI4SE”。对策：说明它服务 agentic SE 过程治理，重点是工程证据和 AI 协作纪律，不是生成式功能。
- 静态应用无法自动读取本地仓库或 CI 状态。对策：MVP 接受手动证据录入；未来可加 GitLab/GitHub API，但本期避免凭据风险。
- REFLECTION 不能由 AI 代写。对策：只提供结构化提示和证据摘录，不生成学生本人最终反思正文。
- 手动录入的 commit hash、CI pass 和部署 URL 无法证明真实性。对策：工具仅检查证据字段是否存在和格式是否合理，README 明确真实性仍由学生提交仓库和 CI/CD 记录证明。
