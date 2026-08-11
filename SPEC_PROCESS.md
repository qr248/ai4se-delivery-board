# AI4SE Delivery Board · SPEC_PROCESS

## 过程说明

本文件记录与智能体协作生成 SPEC 和 PLAN 的过程。项目选择方向为 B：非 harness 应用类项目。项目不构建 coding agent harness，因而不适用 A 项目的 harness 内核、mock-LLM 机制演示等额外要求；但通用要求中的 Superpowers 流程、TDD、subagent、CI、分发、凭据安全、过程证据仍适用。

## Brainstorming 关键节点

### 节点 1：A 与 B 的范围澄清

智能体先解释 A/B 差异：A 是实现 coding agent harness，B 是实现真实应用。用户判断 B 更简单并要求进入 B。由此确定项目类型。

处理决策：

- 选择 B 项目，降低 harness 内核实现风险。
- 仍保留“如果应用中出现自主多轮 agent，则必须自己实现 agent 循环”的边界说明。

### 节点 2：产品方向选择

智能体提出三个约束：需要真实用途、容易测试、凭据风险低。最终选定“AI4SE Delivery Board”：面向本课程学生的交付物与过程证据工作台。

处理决策：

- 不调用外部 LLM 或付费 API，避免真实 key。
- 产品价值聚焦于课程工程流程治理，而不是生成式能力。

### 节点 3：技术路线收敛

智能体建议使用纯 HTML/CSS/JS + Node 内置测试，避免依赖安装失败和凭据复杂度。

处理决策：

- 接受原生前端方案。
- 分发选择 Docker + 静态站点。
- 核心工程深度放在 rule engine、风险评分、依赖校验、secret scanning、导出报告。

## 关键迭代记录

### 迭代 1：从“做一个应用”到“做流程治理工具”

原始想法：

- 用户要求按项目 B 生成产品，但没有指定产品主题。

AI 建议：

- 选择一个直接服务 AI4SE 项目交付过程的工具，能自然覆盖 SPEC、PLAN、TDD、CI、凭据与分发。

采纳原因：

- 与课程主题强相关。
- 不依赖外部 API。
- 便于用确定性测试证明工程深度。

### 迭代 2：从“checklist 页面”到“可测试 rule engine”

潜在问题：

- 如果只做静态 checklist，可能被认为是玩具级项目。

修正：

- SPEC 要求实现独立 `src/core.js` rule engine。
- PLAN 要求先写失败测试，覆盖完成度、阻塞项、依赖图、secret scanning、导出。

### 迭代 3：从“自动读取 CI”到“手动证据录入”

潜在问题：

- 自动读取 GitLab/GitHub CI 需要 token，带来凭据存储要求。

修正：

- MVP 不集成外部 API，只记录用户粘贴的 CI URL 或 pass 证据。
- README 明确安全边界：不需要真实 key，不上传用户数据。

## AI 建议的采纳与推翻

采纳：

- 采用 B 项目路线。
- 采用静态 WebUI + Node 测试。
- 采用 Docker 作为主要分发形态。
- 将 rule engine 作为工程深度核心。

推翻或限制：

- 不做自动 GitHub/GitLab API 集成，因为会引入真实 token 和外部服务依赖。
- 不让 AI 代写最终 `REFLECTION.md` 正文，只提供模板和证据索引。

## 冷启动验证记录

### 只读规格挑战：Franklin

审查结论：

- 方向“条件通过”：真实问题成立，但必须把可测试规则引擎和证据治理做成主角。
- 最大风险是被质疑为“课程 checklist 网页”。
- 不调用 LLM 不是问题，但 SPEC 必须解释本项目服务 AI 协作工程过程治理，而非生成式功能。
- 手动录入 CI、部署 URL、commit hash 无法证明真实性，边界必须写清。
- PLAN 中“实现 rule engine”“构建 Web UI”粒度偏大，应拆成规则评分、task graph、secret scan、导出、持久化、UI 交互等小任务。

据此修订：

- 在 `SPEC.md` 增加“规则引擎边界”，定义 blocker、warning、完成度算法。
- 在 `SPEC.md` 增加反思辅助模块，明确不代写最终反思正文。
- 将 `PLAN.md` 从 T0-T6 拆细为 T0-T8。
- 增加 `scoreTddEvidence`、`evaluateSecurity`、`evaluateDistribution`、`importWorkspace` 等可测试核心函数。

关键 diff 摘要：

```diff
- 系统能根据状态计算完成度和阻塞项。
+ 系统能根据状态计算完成度、阻塞项、warning 和下一步建议。

- T2 · 实现 rule engine
+ T2 · 默认数据与总评估规则
+ T3 · Task graph 与 TDD 评分
+ T4 · 安全、CI 与分发规则
+ T5 · 导入导出与报告生成
```

### 冷启动执行：Linnaeus

执行结果：

- Linnaeus 只使用 `SPEC.md` 和 `PLAN.md` 判断 T1。
- 它停止执行，没有创建或修改文件。
- 它能理解 T1 需要写 `test/core.test.js` 和 `package.json`，但指出 SPEC/PLAN 没有定义核心函数 public API 的返回形状。

暴露的 spec 缺陷：

- `evaluateWorkspace` 应返回哪些字段不清楚。
- `validateTasks` 遇到错误是 throw 还是返回 `{ valid, errors }` 不清楚。
- `scanSecrets` 返回布尔、字符串列表还是 finding 对象不清楚。
- `exportMarkdown` 的稳定测试方式不清楚。
- 默认 deliverable id、状态和 `metadata.updatedAt` 格式不清楚。
- 完成度按全部交付物还是仅 required 交付物计算不清楚。
- blocker 与普通 risk flag 的边界不清楚。

据此修订：

- 在 `SPEC.md` 的规则引擎边界中新增 public API 契约。
- 明确 `evaluateWorkspace` 返回 `completionPercent`、`completedRequired`、`totalRequired`、`blockers`、`warnings`、`nextActions`。
- 明确 `validateTasks` 不抛异常，返回 `{ valid, errors, warnings }`。
- 明确 `scanSecrets` 返回脱敏 finding，不返回完整 secret。
- 明确 `exportMarkdown` 支持 `generatedAt` 注入，便于稳定测试。
- 明确完成度只按 required 交付物计算。
- 明确 blocker 和 warning 的边界。

关键 diff 摘要：

```diff
+ Public API 契约：
+ - evaluateWorkspace(state) 返回 { completionPercent, completedRequired, totalRequired, blockers, warnings, nextActions }。
+ - validateTasks(tasks) 不抛异常，返回 { valid, errors, warnings }。
+ - scanSecrets(text) 返回 { findings }，preview 必须脱敏。
+ - exportMarkdown(state, evaluation, options) 支持 generatedAt。
```

## 反思占位

待项目完成后补充：brainstorming 在本项目中最有效的是把“做什么”变成可验证工程机制；不足是产品方向由智能体快速收敛，用户个人兴趣表达较少，后续应由用户确认是否愿意以此作为最终选题。
