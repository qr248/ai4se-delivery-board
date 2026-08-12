# CI / Deployment Record

## Local Verification

- Date: 2026-08-11
- Command: `npm test`
- Result: pass, 11/11 tests
- Command: `node --check src/core.js`
- Result: pass
- Command: `node --check src/app.js`
- Result: pass
- Command: `node --check scripts/serve.mjs`
- Result: pass
- Command: `node --check scripts/build.mjs`
- Result: pass
- Command: `npm run build`
- Result: pass, generated `dist/server/index.js` and `dist/.openai/hosting.json`

## Local WebUI Verification

- URL: `http://localhost:4173`
- Result: HTTP 200
- Static assets checked: `/src/app.js`, `/styles.css`
- Result: HTTP 200

## Production Deployment

- Platform: Codex Sites
- Version: 5
- Commit: `b9ce8c31be77af6c0a9938ee42ea16e9fb66ba7a`
- Deployment status: succeeded
- Production URL: https://ai4se-delivery-board.wavy-daisy-9210.chatgpt.site

## Final Course Submission Note

The course requires the final GitLab CI/CD run to be pass. After pushing this project to the final NJU Git repository, run the configured `.gitlab-ci.yml` pipeline and replace this note with the final pipeline URL or screenshot summary.
