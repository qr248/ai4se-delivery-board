import {
  createDefaultState,
  evaluateWorkspace,
  exportMarkdown,
  importWorkspace,
  buildReflectionOutline,
} from "./core.js";

const STORAGE_KEY = "ai4se-delivery-board-state";
const STATUS_OPTIONS = ["not-started", "in-progress", "blocked", "done"];

let state = loadState();

const elements = {
  updatedAt: document.querySelector("#updatedAt"),
  completionPercent: document.querySelector("#completionPercent"),
  blockerCount: document.querySelector("#blockerCount"),
  warningCount: document.querySelector("#warningCount"),
  riskBadge: document.querySelector("#riskBadge"),
  nextActions: document.querySelector("#nextActions"),
  deliverablesBody: document.querySelector("#deliverablesBody"),
  tasksBody: document.querySelector("#tasksBody"),
  usesExternalApi: document.querySelector("#usesExternalApi"),
  credentialStrategy: document.querySelector("#credentialStrategy"),
  readmeBoundary: document.querySelector("#readmeBoundary"),
  sampleText: document.querySelector("#sampleText"),
  testCommand: document.querySelector("#testCommand"),
  ciPath: document.querySelector("#ciPath"),
  hasUnitTestJob: document.querySelector("#hasUnitTestJob"),
  ciPassEvidence: document.querySelector("#ciPassEvidence"),
  webUrl: document.querySelector("#webUrl"),
  exportOutput: document.querySelector("#exportOutput"),
  reflectionOutput: document.querySelector("#reflectionOutput"),
};

document.querySelector("#addTaskButton").addEventListener("click", () => {
  state.tasks.push({
    id: nextTaskId(),
    title: "",
    dependsOn: [],
    status: "not-started",
    redTest: "",
    greenTest: "",
    commitHash: "",
  });
  persistAndRender();
});

document.querySelector("#resetButton").addEventListener("click", () => {
  if (confirm("Reset the board to its default state?")) {
    state = createDefaultState();
    persistAndRender();
  }
});

document.querySelector("#exportMarkdownButton").addEventListener("click", () => {
  const report = exportMarkdown(state, evaluateWorkspace(state));
  elements.exportOutput.value = report;
  download("delivery-report.md", report, "text/markdown");
});

document.querySelector("#exportJsonButton").addEventListener("click", () => {
  const json = JSON.stringify(state, null, 2);
  elements.exportOutput.value = json;
  download("delivery-board-export.json", json, "application/json");
});

document.querySelector("#importJsonButton").addEventListener("click", () => {
  const result = importWorkspace(elements.exportOutput.value);
  if (!result.ok) {
    elements.exportOutput.value = result.error;
    return;
  }
  state = result.state;
  if (result.warnings.length > 0) {
    elements.exportOutput.value = result.warnings.map((item) => item.message).join("\n");
  }
  persistAndRender();
});

document.querySelector("#buildReflectionButton").addEventListener("click", () => {
  elements.reflectionOutput.value = buildReflectionOutline(state, evaluateWorkspace(state));
});

for (const id of [
  "usesExternalApi",
  "credentialStrategy",
  "readmeBoundary",
  "sampleText",
  "testCommand",
  "ciPath",
  "hasUnitTestJob",
  "ciPassEvidence",
  "webUrl",
]) {
  elements[id].addEventListener("input", () => {
    syncFormState();
    persistAndRender();
  });
}

for (const checkbox of document.querySelectorAll(".distributionMode")) {
  checkbox.addEventListener("change", () => {
    syncFormState();
    persistAndRender();
  });
}

render();

function render() {
  const evaluation = evaluateWorkspace(state);

  elements.updatedAt.textContent = `Saved ${state.metadata.updatedAt}`;
  elements.completionPercent.textContent = `${evaluation.completionPercent}%`;
  elements.blockerCount.textContent = String(evaluation.blockers.length);
  elements.warningCount.textContent = String(evaluation.warnings.length);

  elements.riskBadge.className = "status-pill";
  if (evaluation.blockers.length > 0) {
    elements.riskBadge.classList.add("danger");
    elements.riskBadge.textContent = "Blocked";
  } else if (evaluation.warnings.length > 0) {
    elements.riskBadge.classList.add("warning");
    elements.riskBadge.textContent = "Warnings";
  } else {
    elements.riskBadge.textContent = "Ready";
  }

  elements.nextActions.replaceChildren(
    ...evaluation.nextActions.map((message) => {
      const item = document.createElement("li");
      item.textContent = message;
      return item;
    }),
  );

  renderDeliverables();
  renderTasks();
  renderForms();
}

function renderDeliverables() {
  elements.deliverablesBody.replaceChildren(
    ...state.deliverables.map((deliverable, index) => {
      const row = document.createElement("tr");
      row.append(
        cell(`${deliverable.title}`),
        cell(selectControl(deliverable.status, (value) => updateDeliverable(index, "status", value))),
        cell(inputControl(deliverable.evidence, "Evidence path or URL", (value) => updateDeliverable(index, "evidence", value), "wide-input")),
        cell(inputControl(deliverable.notes, "Notes", (value) => updateDeliverable(index, "notes", value), "wide-input")),
      );
      return row;
    }),
  );
}

function renderTasks() {
  elements.tasksBody.replaceChildren(
    ...state.tasks.map((task, index) => {
      const row = document.createElement("tr");
      const remove = document.createElement("button");
      remove.className = "remove-button";
      remove.type = "button";
      remove.textContent = "X";
      remove.title = "Remove task";
      remove.addEventListener("click", () => {
        state.tasks.splice(index, 1);
        persistAndRender();
      });

      row.append(
        cell(inputControl(task.id, "T1", (value) => updateTask(index, "id", value), "compact-input")),
        cell(inputControl(task.title, "Task title", (value) => updateTask(index, "title", value), "wide-input")),
        cell(inputControl(task.dependsOn.join(","), "T0,T1", (value) => updateTask(index, "dependsOn", splitCsv(value)), "compact-input")),
        cell(selectControl(task.status, (value) => updateTask(index, "status", value))),
        cell(inputControl(task.redTest, "Red evidence", (value) => updateTask(index, "redTest", value), "wide-input")),
        cell(inputControl(task.greenTest, "Green evidence", (value) => updateTask(index, "greenTest", value), "wide-input")),
        cell(inputControl(task.commitHash, "abc1234", (value) => updateTask(index, "commitHash", value), "compact-input")),
        cell(remove),
      );
      return row;
    }),
  );
}

function renderForms() {
  elements.usesExternalApi.checked = Boolean(state.security.usesExternalApi);
  elements.credentialStrategy.value = state.security.credentialStrategy;
  elements.readmeBoundary.value = state.security.readmeBoundary;
  elements.sampleText.value = state.security.sampleText;

  elements.testCommand.value = state.distribution.testCommand;
  elements.ciPath.value = state.distribution.ciPath;
  elements.hasUnitTestJob.checked = Boolean(state.distribution.hasUnitTestJob);
  elements.ciPassEvidence.value = state.distribution.ciPassEvidence;
  elements.webUrl.value = state.distribution.webUrl;

  for (const checkbox of document.querySelectorAll(".distributionMode")) {
    checkbox.checked = state.distribution.distributionModes.includes(checkbox.value);
  }
}

function syncFormState() {
  state.security.usesExternalApi = elements.usesExternalApi.checked;
  state.security.credentialStrategy = elements.credentialStrategy.value;
  state.security.readmeBoundary = elements.readmeBoundary.value;
  state.security.sampleText = elements.sampleText.value;

  state.distribution.testCommand = elements.testCommand.value;
  state.distribution.ciPath = elements.ciPath.value;
  state.distribution.hasUnitTestJob = elements.hasUnitTestJob.checked;
  state.distribution.ciPassEvidence = elements.ciPassEvidence.value;
  state.distribution.webUrl = elements.webUrl.value;
  state.distribution.distributionModes = [...document.querySelectorAll(".distributionMode:checked")].map((item) => item.value);
}

function updateDeliverable(index, field, value) {
  state.deliverables[index][field] = value;
  persistAndRender();
}

function updateTask(index, field, value) {
  state.tasks[index][field] = value;
  persistAndRender();
}

function persistAndRender() {
  state.metadata.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    elements.exportOutput.value = "Local storage is unavailable; current edits are kept in memory only.";
  }
  render();
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return createDefaultState();
    }
    const result = importWorkspace(saved);
    return result.ok ? result.state : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

function nextTaskId() {
  let index = state.tasks.length + 1;
  const ids = new Set(state.tasks.map((task) => task.id));
  while (ids.has(`T${index}`)) {
    index += 1;
  }
  return `T${index}`;
}

function selectControl(value, onChange) {
  const select = document.createElement("select");
  for (const status of STATUS_OPTIONS) {
    const option = document.createElement("option");
    option.value = status;
    option.textContent = status;
    select.append(option);
  }
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

function inputControl(value, placeholder, onChange, className = "") {
  const input = document.createElement("input");
  input.type = "text";
  input.value = value;
  input.placeholder = placeholder;
  input.className = className;
  input.addEventListener("change", () => onChange(input.value));
  return input;
}

function cell(content) {
  const td = document.createElement("td");
  if (typeof content === "string") {
    td.textContent = content;
  } else {
    td.append(content);
  }
  return td;
}

function splitCsv(value) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
