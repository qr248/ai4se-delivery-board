# AI4SE Delivery Board

AI4SE Delivery Board is a static WebUI for AI4SE project B students. It tracks required deliverables, PLAN/TDD evidence, credential safety notes, CI/distribution status, deployment URL, and exportable submission reports.

## Installation

Requires Node.js 22 or newer.

```bash
npm test
npm run build
npm start
```

Open `http://localhost:4173`.

## Running

The app is static and stores data in the browser's `localStorage`.

```bash
npm start
```

## Distribution

Docker build:

```bash
docker build -t ai4se-delivery-board .
```

Docker run:

```bash
docker run --rm -p 4173:4173 ai4se-delivery-board
```

Then open `http://localhost:4173`.

## Tests

```bash
npm test
```

The test suite uses Node's built-in test runner and covers the deterministic rule engine in `src/core.js`.

## Build

```bash
npm run build
```

The build command copies the static app into `dist/` for static hosting platforms.

## Directory Structure

```text
.
├── index.html
├── styles.css
├── src/
│   ├── app.js
│   └── core.js
├── test/
│   └── core.test.js
├── scripts/
│   └── serve.mjs
├── SPEC.md
├── PLAN.md
├── SPEC_PROCESS.md
├── AGENT_LOG.md
├── REFLECTION.md
├── Dockerfile
└── .gitlab-ci.yml
```

## Security Boundary

This project does not call an external LLM, payment API, GitHub API, GitLab API, or any other authenticated service. It does not need a real API key.

The credential scanner runs locally in the browser and in the deterministic rule engine. It is heuristic and may have false positives or false negatives. Do not paste real secrets into the app. User data is stored in browser `localStorage` or exported by the user as JSON/Markdown.

If this project is extended to call external APIs, credentials must be stored through an OS keychain, secret manager, or another secure store. Do not hard-code keys, commit `.env`, write keys to logs, or pass keys through shell history.

## Known Limits

- CI pass evidence, commit hashes, and deployment URLs are manually recorded; the app checks presence and format, not remote truth.
- The app intentionally does not generate the final reflection report. `REFLECTION.md` is a template only.
- `localStorage` is browser-local. Export JSON if you need a backup.

## CI/CD

The required GitLab job is named `unit-test` in `.gitlab-ci.yml`. It runs `npm test` on every branch. A `docker-build` job validates the container build when Docker-in-Docker is available.

## Deployment URL

Production WebUI:

https://ai4se-delivery-board.wavy-daisy-9210.chatgpt.site

Local preview is available at `http://localhost:4173`.

Final GitLab CI/CD pass evidence should be added after this project is pushed to the NJU Git repository and the `.gitlab-ci.yml` pipeline completes.
