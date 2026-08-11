import test from "node:test";
import assert from "node:assert/strict";

import {
  createDefaultState,
  evaluateWorkspace,
  validateTasks,
  scoreTddEvidence,
  scanSecrets,
  evaluateSecurity,
  evaluateDistribution,
  exportMarkdown,
  importWorkspace,
  buildReflectionOutline,
} from "../src/core.js";

test("createDefaultState returns required project B deliverables with stable metadata", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });

  assert.equal(state.metadata.projectName, "AI4SE Delivery Board");
  assert.equal(state.metadata.updatedAt, "2026-08-11T00:00:00.000Z");

  const ids = state.deliverables.map((item) => item.id);
  assert.deepEqual(ids, [
    "spec",
    "plan",
    "spec-process",
    "source",
    "readme",
    "agent-log",
    "gitlab-ci",
    "ci-pass",
    "reflection",
    "webui-url",
  ]);

  assert.ok(state.deliverables.every((item) => item.required));
  assert.ok(state.deliverables.every((item) => item.status === "not-started"));
});

test("evaluateWorkspace computes required completion and blockers", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });
  state.deliverables[0].status = "done";
  state.deliverables[0].evidence = "SPEC.md";

  const evaluation = evaluateWorkspace(state);

  assert.equal(evaluation.completedRequired, 1);
  assert.equal(evaluation.totalRequired, 10);
  assert.equal(evaluation.completionPercent, 10);
  assert.ok(evaluation.blockers.some((item) => item.code === "missing-test-command"));
  assert.ok(evaluation.blockers.some((item) => item.code === "missing-unit-test-job"));
  assert.ok(evaluation.blockers.some((item) => item.code === "missing-web-url"));
  assert.ok(Array.isArray(evaluation.nextActions));
});

test("done deliverables without evidence become warnings, not blockers", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });
  state.deliverables[0].status = "done";

  const evaluation = evaluateWorkspace(state);

  assert.ok(evaluation.warnings.some((item) => item.code === "done-without-evidence"));
});

test("validateTasks detects duplicate ids, missing dependencies, cycles, and TDD warnings", () => {
  const result = validateTasks([
    {
      id: "T1",
      title: "Write tests",
      dependsOn: ["T3"],
      status: "done",
      redTest: "",
      greenTest: "",
      commitHash: "",
    },
    {
      id: "T1",
      title: "Duplicate",
      dependsOn: [],
      status: "not-started",
      redTest: "",
      greenTest: "",
      commitHash: "",
    },
    {
      id: "T2",
      title: "Cycle",
      dependsOn: ["T2"],
      status: "in-progress",
      redTest: "",
      greenTest: "",
      commitHash: "",
    },
  ]);

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "duplicate-task-id"));
  assert.ok(result.errors.some((item) => item.code === "missing-dependency"));
  assert.ok(result.errors.some((item) => item.code === "cyclic-dependency"));
  assert.ok(result.warnings.some((item) => item.code === "missing-tdd-evidence"));
});

test("scoreTddEvidence returns a score and missing fields", () => {
  const partial = scoreTddEvidence({
    redTest: "npm test failed before implementation",
    greenTest: "",
    commitHash: "",
  });

  assert.equal(partial.score, 34);
  assert.deepEqual(partial.missing, ["greenTest", "commitHash"]);

  const complete = scoreTddEvidence({
    redTest: "red",
    greenTest: "green",
    commitHash: "abc1234",
  });

  assert.equal(complete.score, 100);
  assert.deepEqual(complete.missing, []);
});

test("scanSecrets returns redacted findings for common secret patterns", () => {
  const fakeKey = `sk-${"proj-"}${"1234567890abcdefghijklmnopqrstuvwxyz"}`;
  const result = scanSecrets(`OPENAI_API_KEY=${fakeKey}`);

  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].type, "openai-api-key");
  assert.match(result.findings[0].preview, /\*\*\*/);
  assert.doesNotMatch(result.findings[0].preview, /abcdefghijklmnopqrstuvwxyz/);
});

test("evaluateSecurity distinguishes no API from missing credential strategy", () => {
  const noApi = evaluateSecurity({ usesExternalApi: false, credentialStrategy: "none" });
  assert.equal(noApi.blockers.length, 0);

  const missingStrategy = evaluateSecurity({
    usesExternalApi: true,
    credentialStrategy: "none",
    readmeBoundary: "",
    sampleText: "",
  });
  assert.ok(missingStrategy.blockers.some((item) => item.code === "missing-credential-strategy"));
});

test("evaluateDistribution requires tests, unit-test CI job, distribution mode, CI evidence, and WebUI URL", () => {
  const result = evaluateDistribution({
    testCommand: "",
    ciPath: ".gitlab-ci.yml",
    hasUnitTestJob: false,
    distributionModes: [],
    webUrl: "",
    ciPassEvidence: "",
  });

  assert.ok(result.blockers.some((item) => item.code === "missing-test-command"));
  assert.ok(result.blockers.some((item) => item.code === "missing-unit-test-job"));
  assert.ok(result.blockers.some((item) => item.code === "missing-distribution-mode"));
  assert.ok(result.blockers.some((item) => item.code === "missing-web-url"));
  assert.ok(result.blockers.some((item) => item.code === "manual-ci-evidence-missing"));
});

test("exportMarkdown includes stable summary, blockers, warnings, and evidence", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });
  state.deliverables[0].status = "done";
  state.deliverables[0].evidence = "SPEC.md";
  const evaluation = evaluateWorkspace(state);

  const markdown = exportMarkdown(state, evaluation, {
    generatedAt: "2026-08-11T00:00:00.000Z",
  });

  assert.match(markdown, /# AI4SE Delivery Report/);
  assert.match(markdown, /Generated: 2026-08-11T00:00:00.000Z/);
  assert.match(markdown, /## Blockers/);
  assert.match(markdown, /## Warnings/);
  assert.match(markdown, /SPEC\.md/);
});

test("importWorkspace validates JSON and schema without throwing", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });
  const valid = importWorkspace(JSON.stringify(state));

  assert.equal(valid.ok, true);
  assert.equal(valid.state.metadata.updatedAt, "2026-08-11T00:00:00.000Z");

  const invalidJson = importWorkspace("{bad json");
  assert.equal(invalidJson.ok, false);
  assert.match(invalidJson.error, /Invalid JSON/);

  const invalidSchema = importWorkspace(JSON.stringify({ deliverables: [] }));
  assert.equal(invalidSchema.ok, false);
  assert.match(invalidSchema.error, /Invalid workspace schema/);

  state.deliverables[0].status = "mystery";
  const normalized = importWorkspace(JSON.stringify(state));
  assert.equal(normalized.ok, true);
  assert.equal(normalized.state.deliverables[0].status, "not-started");
  assert.ok(normalized.warnings.some((item) => item.code === "unknown-status-normalized"));
});

test("buildReflectionOutline creates evidence prompts without final prose", () => {
  const state = createDefaultState({ now: "2026-08-11T00:00:00.000Z" });
  const outline = buildReflectionOutline(state, evaluateWorkspace(state));

  assert.match(outline, /REFLECTION Evidence Outline/);
  assert.match(outline, /not the final reflection report/);
  assert.match(outline, /SPEC_PROCESS\.md/);
});
