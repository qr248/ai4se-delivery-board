# REFLECTION.md 写作模板

> 学术规范提醒：课程要求反思报告必须由学生本人撰写，禁止 AI 代写。本文只提供结构和证据索引，请在最终提交前用你自己的语言完成 1500-2500 字正文，并标注 AI 只参与了结构整理或润色。

## 建议结构

### 1. Superpowers 技能的作用

请结合 `SPEC_PROCESS.md` 和 `AGENT_LOG.md` 回答：brainstorming、writing-plans、subagent-driven-development、test-driven-development、requesting-code-review 中哪些最有用，哪些更像形式要求。

### 2. TDD 在 AI 协作中的作用

请引用本项目 T1/T2 的红绿记录，说明先写失败测试如何影响实现质量。

### 3. Subagent 工作流

请记录陌生 subagent 在冷启动验证中提出的问题，以及这些问题如何促成 SPEC/PLAN 修改。

### 4. Task 颗粒度

请反思 PLAN 中 2-5 分钟任务是否过细或过粗，哪些 task 最适合交给 subagent。

### 5. SPEC / PLAN 对实现质量的影响

请举一个具体例子：某个规约最初不清楚，导致实现或审查偏离，后来如何修订。

### 6. Prompt / Context 策略

请说明你如何限制上下文、如何要求智能体只凭 SPEC/PLAN 工作，以及这样做为什么有效。

### 7. 凭据与分发

请说明为什么本项目选择不接外部 API，以及 Docker / 静态部署如何降低“全新机器从零运行”的风险。

### 8. 对 Superpowers 方法论的批判

请回答：它假设学生愿意严格维护文档、测试、评审和日志；这些假设在本项目中是否成立？如果重做，你会改变什么？
