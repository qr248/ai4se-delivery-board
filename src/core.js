const VALID_STATUSES = new Set(["not-started", "in-progress", "blocked", "done"]);

const DEFAULT_DELIVERABLES = [
  ["spec", "SPEC.md"],
  ["plan", "PLAN.md"],
  ["spec-process", "SPEC_PROCESS.md"],
  ["source", "Complete source code"],
  ["readme", "README.md"],
  ["agent-log", "AGENT_LOG.md"],
  ["gitlab-ci", ".gitlab-ci.yml"],
  ["ci-pass", "Passing CI/CD record"],
  ["reflection", "REFLECTION.md"],
  ["webui-url", "Public WebUI URL"],
];

export function createDefaultState(options = {}) {
  const now = options.now ?? new Date().toISOString();

  return {
    metadata: {
      projectName: "AI4SE Delivery Board",
      updatedAt: now,
    },
    deliverables: DEFAULT_DELIVERABLES.map(([id, title]) => ({
      id,
      title,
      required: true,
      status: "not-started",
      evidence: "",
      notes: "",
    })),
    tasks: [],
    security: {
      usesExternalApi: false,
      credentialStrategy: "none",
      readmeBoundary: "",
      sampleText: "",
    },
    distribution: {
      testCommand: "",
      ciPath: ".gitlab-ci.yml",
      hasUnitTestJob: false,
      distributionModes: [],
      webUrl: "",
      ciPassEvidence: "",
    },
  };
}

export function evaluateWorkspace(state) {
  const workspace = normalizeWorkspace(state);
  const requiredDeliverables = workspace.deliverables.filter((item) => item.required);
  const completedRequired = requiredDeliverables.filter((item) => item.status === "done").length;
  const totalRequired = requiredDeliverables.length;
  const completionPercent = totalRequired === 0 ? 0 : Math.round((completedRequired / totalRequired) * 100);

  const blockers = [];
  const warnings = [];

  for (const item of requiredDeliverables) {
    if (item.status !== "done") {
      blockers.push(issue("missing-deliverable", "deliverables", `${item.title} is not done.`, item.id));
    } else if (!hasText(item.evidence)) {
      warnings.push(issue("done-without-evidence", "deliverables", `${item.title} is done but has no evidence.`, item.id));
    }
  }

  const taskValidation = validateTasks(workspace.tasks);
  blockers.push(...taskValidation.errors.map((item) => ({ ...item, area: item.area ?? "tasks" })));
  warnings.push(...taskValidation.warnings.map((item) => ({ ...item, area: item.area ?? "tasks" })));

  const security = evaluateSecurity(workspace.security);
  blockers.push(...security.blockers);
  warnings.push(...security.warnings);

  const distribution = evaluateDistribution(workspace.distribution);
  blockers.push(...distribution.blockers);
  warnings.push(...distribution.warnings);

  return {
    completionPercent,
    completedRequired,
    totalRequired,
    blockers,
    warnings,
    nextActions: buildNextActions(blockers, warnings),
  };
}

export function validateTasks(tasks = []) {
  const errors = [];
  const warnings = [];
  const ids = new Set();
  const duplicates = new Set();
  const normalized = Array.isArray(tasks) ? tasks.map(normalizeTask) : [];

  for (const task of normalized) {
    if (!hasText(task.id)) {
      errors.push(issue("missing-task-id", "tasks", "A task is missing its id.", ""));
      continue;
    }

    if (ids.has(task.id)) {
      duplicates.add(task.id);
      errors.push(issue("duplicate-task-id", "tasks", `Task id ${task.id} is duplicated.`, task.id));
    }
    ids.add(task.id);
  }

  for (const task of normalized) {
    if (!hasText(task.id)) {
      continue;
    }

    for (const dep of task.dependsOn) {
      if (!ids.has(dep)) {
        errors.push(issue("missing-dependency", "tasks", `Task ${task.id} depends on missing task ${dep}.`, task.id));
      }
    }

    if (task.status === "done") {
      const evidence = scoreTddEvidence(task);
      if (evidence.missing.length > 0) {
        warnings.push(
          issue(
            "missing-tdd-evidence",
            "tasks",
            `Task ${task.id} is done but missing ${evidence.missing.join(", ")}.`,
            task.id,
          ),
        );
      }
    }
  }

  const cycleIds = findCycleIds(normalized.filter((task) => hasText(task.id)));
  for (const id of cycleIds) {
    errors.push(issue("cyclic-dependency", "tasks", `Task ${id} participates in a dependency cycle.`, id));
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function scoreTddEvidence(task = {}) {
  const missing = [];
  let score = 0;

  if (hasText(task.redTest)) {
    score += 34;
  } else {
    missing.push("redTest");
  }

  if (hasText(task.greenTest)) {
    score += 33;
  } else {
    missing.push("greenTest");
  }

  if (hasText(task.commitHash)) {
    score += 33;
  } else {
    missing.push("commitHash");
  }

  return { score, missing };
}

export function scanSecrets(text = "") {
  const input = String(text).slice(0, 200_000);
  const patterns = [
    {
      type: "openai-api-key",
      regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g,
    },
    {
      type: "github-token",
      regex: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
    },
    {
      type: "generic-api-key",
      regex: /\b(?:api[_-]?key|secret|token)\s*[:=]\s*["']?[A-Za-z0-9_-]{24,}["']?/gi,
    },
  ];

  const findings = [];
  for (const pattern of patterns) {
    for (const match of input.matchAll(pattern.regex)) {
      findings.push({
        type: pattern.type,
        index: match.index ?? 0,
        preview: redact(match[0]),
      });
    }
  }

  return { findings };
}

export function evaluateSecurity(profile = {}) {
  const blockers = [];
  const warnings = [];
  const usesExternalApi = Boolean(profile.usesExternalApi);
  const credentialStrategy = profile.credentialStrategy ?? "none";

  if (usesExternalApi && (!hasText(credentialStrategy) || credentialStrategy === "none")) {
    blockers.push(
      issue(
        "missing-credential-strategy",
        "security",
        "External APIs are enabled but no safe credential storage strategy is recorded.",
        "security.credentialStrategy",
      ),
    );
  }

  if (usesExternalApi && !hasText(profile.readmeBoundary)) {
    warnings.push(
      issue(
        "missing-security-boundary",
        "security",
        "External APIs are enabled but README security boundary evidence is empty.",
        "security.readmeBoundary",
      ),
    );
  }

  const secretScan = scanSecrets(profile.sampleText ?? "");
  for (const finding of secretScan.findings) {
    warnings.push(
      issue(
        "possible-secret",
        "security",
        `Possible ${finding.type} found near ${finding.preview}.`,
        "security.sampleText",
      ),
    );
  }

  return {
    blockers,
    warnings,
    summary: usesExternalApi
      ? `External API enabled; credential strategy: ${credentialStrategy || "missing"}.`
      : "No external API or real credential is required by this project.",
  };
}

export function evaluateDistribution(profile = {}) {
  const blockers = [];
  const warnings = [];

  if (!hasText(profile.testCommand)) {
    blockers.push(issue("missing-test-command", "distribution", "A one-command test entry is required.", "testCommand"));
  }

  if (!profile.hasUnitTestJob) {
    blockers.push(
      issue(
        "missing-unit-test-job",
        "distribution",
        ".gitlab-ci.yml must include a job named unit-test.",
        "hasUnitTestJob",
      ),
    );
  }

  if (!Array.isArray(profile.distributionModes) || profile.distributionModes.length === 0) {
    blockers.push(
      issue(
        "missing-distribution-mode",
        "distribution",
        "At least one distribution mode is required.",
        "distributionModes",
      ),
    );
  }

  if (!hasText(profile.webUrl)) {
    blockers.push(issue("missing-web-url", "distribution", "A public WebUI URL is required.", "webUrl"));
  } else if (!isHttpUrl(profile.webUrl)) {
    warnings.push(issue("invalid-web-url", "distribution", "The WebUI URL is not a valid http(s) URL.", "webUrl"));
  }

  if (!hasText(profile.ciPassEvidence)) {
    blockers.push(
      issue(
        "manual-ci-evidence-missing",
        "distribution",
        "CI pass evidence is manually recorded and currently empty.",
        "ciPassEvidence",
      ),
    );
  }

  return {
    blockers,
    warnings,
    summary: `Tests: ${profile.testCommand || "missing"}; distribution: ${formatList(profile.distributionModes)}.`,
  };
}

export function exportMarkdown(state, evaluation = evaluateWorkspace(state), options = {}) {
  const workspace = normalizeWorkspace(state);
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const lines = [
    "# AI4SE Delivery Report",
    "",
    `Generated: ${generatedAt}`,
    "",
    "## Summary",
    "",
    `- Project: ${workspace.metadata.projectName}`,
    `- Completion: ${evaluation.completionPercent}% (${evaluation.completedRequired}/${evaluation.totalRequired})`,
    `- Blockers: ${evaluation.blockers.length}`,
    `- Warnings: ${evaluation.warnings.length}`,
    "",
    "## Blockers",
    "",
    ...formatIssues(evaluation.blockers),
    "",
    "## Warnings",
    "",
    ...formatIssues(evaluation.warnings),
    "",
    "## Deliverables",
    "",
    ...workspace.deliverables.map(
      (item) => `- [${item.status === "done" ? "x" : " "}] ${item.title} (${item.id}) - ${item.evidence || "no evidence"}`,
    ),
    "",
    "## Tasks",
    "",
    ...(workspace.tasks.length === 0
      ? ["- No PLAN tasks recorded yet."]
      : workspace.tasks.map((task) => `- ${task.id}: ${task.title} [${task.status}] commit=${task.commitHash || "missing"}`)),
    "",
    "## Security",
    "",
    `- ${evaluateSecurity(workspace.security).summary}`,
    "",
    "## Distribution",
    "",
    `- ${evaluateDistribution(workspace.distribution).summary}`,
  ];

  return `${lines.join("\n")}\n`;
}

export function importWorkspace(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return { ok: false, state: null, error: `Invalid JSON: ${error.message}`, warnings: [] };
  }

  if (!isWorkspaceShape(parsed)) {
    return { ok: false, state: null, error: "Invalid workspace schema: missing required top-level fields.", warnings: [] };
  }

  const warnings = collectImportWarnings(parsed);

  return {
    ok: true,
    state: normalizeWorkspace(parsed),
    error: null,
    warnings,
  };
}

export function buildReflectionOutline(state, evaluation = evaluateWorkspace(state)) {
  const workspace = normalizeWorkspace(state);
  const completedTasks = workspace.tasks.filter((task) => task.status === "done");
  const blockerSummary = evaluation.blockers.map((item) => `- ${item.code}: ${item.message}`);
  const warningSummary = evaluation.warnings.map((item) => `- ${item.code}: ${item.message}`);

  return [
    "# REFLECTION Evidence Outline",
    "",
    "> This outline is not the final reflection report. Use it to write the required 1500-2500 Chinese characters in your own words.",
    "",
    "## Superpowers Workflow Evidence",
    "",
    "- SPEC/PLAN process: see `SPEC_PROCESS.md`.",
    "- Agent log: see `AGENT_LOG.md`.",
    "- Cold-start validation: see `SPEC_PROCESS.md` cold-start section.",
    "",
    "## TDD Evidence",
    "",
    completedTasks.length === 0
      ? "- No completed PLAN tasks recorded yet."
      : completedTasks.map((task) => `- ${task.id}: red=${task.redTest || "missing"}; green=${task.greenTest || "missing"}; commit=${task.commitHash || "missing"}`).join("\n"),
    "",
    "## Current Risks To Reflect On",
    "",
    ...(blockerSummary.length > 0 ? blockerSummary : ["- No blockers recorded."]),
    ...(warningSummary.length > 0 ? warningSummary : ["- No warnings recorded."]),
  ].join("\n");
}

function normalizeWorkspace(state = {}) {
  const fallback = createDefaultState({ now: new Date().toISOString() });
  const deliverables = Array.isArray(state.deliverables) ? state.deliverables : fallback.deliverables;
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];

  return {
    metadata: {
      projectName: state.metadata?.projectName || fallback.metadata.projectName,
      updatedAt: state.metadata?.updatedAt || fallback.metadata.updatedAt,
    },
    deliverables: deliverables.map(normalizeDeliverable),
    tasks: tasks.map(normalizeTask),
    security: {
      ...fallback.security,
      ...(state.security ?? {}),
    },
    distribution: {
      ...fallback.distribution,
      ...(state.distribution ?? {}),
      distributionModes: Array.isArray(state.distribution?.distributionModes) ? state.distribution.distributionModes : [],
    },
  };
}

function normalizeDeliverable(item = {}) {
  return {
    id: String(item.id ?? ""),
    title: String(item.title ?? item.id ?? "Untitled deliverable"),
    required: item.required !== false,
    status: normalizeStatus(item.status),
    evidence: String(item.evidence ?? ""),
    notes: String(item.notes ?? ""),
  };
}

function normalizeTask(task = {}) {
  return {
    id: String(task.id ?? "").trim(),
    title: String(task.title ?? ""),
    dependsOn: Array.isArray(task.dependsOn) ? task.dependsOn.map((item) => String(item).trim()).filter(Boolean) : [],
    status: normalizeStatus(task.status),
    redTest: String(task.redTest ?? ""),
    greenTest: String(task.greenTest ?? ""),
    commitHash: String(task.commitHash ?? ""),
  };
}

function normalizeStatus(status) {
  return VALID_STATUSES.has(status) ? status : "not-started";
}

function findCycleIds(tasks) {
  const graph = new Map(tasks.map((task) => [task.id, task.dependsOn]));
  const visiting = new Set();
  const visited = new Set();
  const cycles = new Set();

  function visit(id, path) {
    if (visiting.has(id)) {
      const cycleStart = path.indexOf(id);
      for (const cycleId of path.slice(cycleStart)) {
        cycles.add(cycleId);
      }
      cycles.add(id);
      return;
    }

    if (visited.has(id)) {
      return;
    }

    visiting.add(id);
    const deps = graph.get(id) ?? [];
    for (const dep of deps) {
      if (graph.has(dep)) {
        visit(dep, [...path, dep]);
      }
    }
    visiting.delete(id);
    visited.add(id);
  }

  for (const task of tasks) {
    visit(task.id, [task.id]);
  }

  return [...cycles];
}

function isWorkspaceShape(value) {
  return (
    value &&
    typeof value === "object" &&
    value.metadata &&
    typeof value.metadata === "object" &&
    Array.isArray(value.deliverables) &&
    Array.isArray(value.tasks) &&
    value.security &&
    typeof value.security === "object" &&
    value.distribution &&
    typeof value.distribution === "object"
  );
}

function collectImportWarnings(value) {
  const warnings = [];
  const deliverables = Array.isArray(value.deliverables) ? value.deliverables : [];
  const tasks = Array.isArray(value.tasks) ? value.tasks : [];

  for (const item of [...deliverables, ...tasks]) {
    if (item && item.status && !VALID_STATUSES.has(item.status)) {
      warnings.push(issue("unknown-status-normalized", "import", `Unknown status ${item.status} was normalized.`, item.id ?? ""));
    }
  }

  return warnings;
}

function buildNextActions(blockers, warnings) {
  const source = blockers.length > 0 ? blockers : warnings;
  return source.slice(0, 5).map((item) => item.message);
}

function formatIssues(items) {
  if (items.length === 0) {
    return ["- None."];
  }

  return items.map((item) => `- [${item.area}] ${item.code}: ${item.message}`);
}

function issue(code, area, message, targetId = "") {
  return { code, area, message, targetId };
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function formatList(value) {
  return Array.isArray(value) && value.length > 0 ? value.join(", ") : "missing";
}

function redact(value) {
  const text = String(value);
  if (text.length <= 10) {
    return "***";
  }
  return `${text.slice(0, 6)}***${text.slice(-4)}`;
}
