# PrivacyLens Read-Only Status Report

Audit date: 2026-12-20

Rules applied: no source files, `.env` values, Git state, or services were changed. No backend or ML service was started. Tracked secret-pattern matching was performed on text only.

## 1. Dashboard

| Area | Expected | Result | One-line evidence |
|---|---|---|---|
| Repo hygiene | Clean dependency/data handling; required docs/crawler/extension files | PARTIAL | Git status shows untracked extension and crawler kit directories; `.env` and dependency files are ignored. |
| Frontend build and lint | Lint 0 errors; build succeeds | PASS | `npm run lint`: 0 errors, 2 warnings; `npm run build`: succeeded. |
| LandingPage | Wired route/page; title/focus; real landing UI | WIRED/PASS | `frontend/src/pages/LandingPage.jsx`; route `/` exists in `frontend/src/App.jsx`. |
| LoginPage | Full auth form and error handling | WIRED/PASS | `frontend/src/pages/LoginPage.jsx`; calls AuthContext `login` and handles 401/429. |
| RegisterPage | Full registration form and error mapping | WIRED/PARTIAL | `frontend/src/pages/RegisterPage.jsx`; core form works, but verify server duplicate-email details and show/hide behavior manually. |
| DashboardPage | History, load more, search, filters, states | WIRED/PARTIAL | `frontend/src/pages/DashboardPage.jsx` calls `getHistory`, search/filter/counts/links exist, but no `nextBefore` load-more control. |
| ScanDetailPage | Detail, uncertain, confidence, reasons, explanation, feedback, not-found | WIRED/PARTIAL | Calls get/explain/feedback; missing uncertain UI, direction text, High/Medium confidence text, `generatedBy`, and feedback 500-character limit/counter. |
| HowItWorksPage | Real content; no unsupported promises | WIRED/PASS | `frontend/src/pages/HowItWorksPage.jsx`; no account deletion/password reset promise found. |
| NotFoundPage | Not-found route and title | WIRED/PASS | Route `*` and `frontend/src/pages/NotFoundPage.jsx`. |
| Frontend accessibility basics | Skip link, title per page, route h1 focus, lang | PASS | `frontend/index.html`: `lang="en"` and skip link; `App.jsx` focus timer; title hook used by every page. |
| API client vs contract | Paths, methods, body fields, query names match | PASS | `frontend/src/services/api.js` matches documented backend endpoints and fields; contract omission of `/api/auth/me` is confirmed. |
| Extension manifest | MV3 E1 manifest and exact permissions/scripts | FAIL | Extra `"webRequest"` permission and a third content script `src/page-meta.js`; manifest otherwise parses and uses MV3. |
| Extension parity diff | Only `// EXTENSION CHANGE` transport differences | FAIL | `instrumentation.js` also replaces a crawler binding guard/comment; strict only-difference rule is not met, though measured logic appears identical. |
| Extension aggregate logic | Sum counters; first API MIN; gesture MAX | PASS | Temporary Node test: 3 frames returned 7 canvas calls, 15 cookie writes, first API 50 ms, gesture 1, frames 3. |
| Extension popup | Host/frame/time/API/counters and states | PARTIAL | Host, frames, elapsed, 30 counters and loading/error states exist; no explicit `has_api_calls` or `first_api_ms` display. |
| Extension privacy | Only counters and hostname | FAIL | Network capture stores/request-host keys in `netBucket.reqs` and sends hostname, feature counters, and frame timing; no cookie values/page text found. |
| Extension live test (Level 2) | Real Chromium counters/reload/external pages | NOT RUN | Playwright temp install failed twice with registry `ECONNRESET`; Chromium test could not start. |
| Backend routes vs contract | Required routes and protection match contract | PASS/PARTIAL | All required routes exist. `/api/auth/me` and explain template fallback are implemented but absent from contract v0.2, as allowed to confirm. |
| CORS | Configurable hosted origins | FAIL | `cors({ origin: config.corsOrigin })` permits one exact `CORS_ORIGIN` value only; extension login/API needs explicit non-`null` origin handling at runtime. |
| ML service and model card | 56-feature all model, metrics 0.814/uncertain 0.6 | PASS | `rf_all_v1.json`: 56 features, 1518 rows, F1 0.814, log loss 0.445, uncertain 0.6. |
| Run-anywhere readiness | Fresh-PC setup instructions | PARTIAL | README has prerequisites and 3-service/extension steps, but no ML `.env.example`, no verified Windows install sequence for all env names, and no one-command setup. |
| Hosting readiness | Deployment config and portable config | FAIL | No Docker, compose, CI, Vercel, Netlify, or Render config found; several local addresses are hard-coded. |

## 2. Repository and Git

Observed status:

- `git status --short`: modified `README.md`; untracked `PROJECT_AUDIT.md`, `crawler/crawler-kit-v2/`, `crawler/crawler-kit-v3/`, `docs/feature_spec.md`, and `extension/`.
- `git diff --stat`: only `README.md`, 2 lines changed.
- Recent 15 commits were obtained; they include frontend auth/forms, backend routes, ML service, and frontend router work.

Tracked `.env`, `node_modules`, and `venv` files: none. `.gitignore` covers `.env*`, `node_modules/`, `venv/`, `dist/`, and data CSV patterns. The actual `.env` files exist locally, but no values were opened or copied.

Tracked secret-pattern search found no MongoDB URI, Google AI key, private-key block, or real JWT assignment. `backend/.env.example` has only the placeholder `change-me-to-a-long-random-string`.

`docs/feature_spec.md` exists. Crawler files exist in `crawler/`, including `crawler.js`, `instrumentation.js`, `label.py`, and self-test.

## 3. Frontend

### Build and lint

- `npm run lint`: exit 0; 0 errors and 2 warnings. Both warnings are Fast Refresh/export warnings in `frontend/src/context/AuthContext.jsx`.
- `npm run build`: exit 0; Vite built `dist/index.html`, CSS, and JS.

### Every page and component classification

Pages:

- `frontend/src/pages/LandingPage.jsx`: WIRED; static composition plus built-in LiveDemo sample.
- `frontend/src/pages/LoginPage.jsx`: WIRED; AuthContext/API auth.
- `frontend/src/pages/RegisterPage.jsx`: WIRED; AuthContext/API auth.
- `frontend/src/pages/DashboardPage.jsx`: WIRED; `getHistory`.
- `frontend/src/pages/ScanDetailPage.jsx`: WIRED; `getScan`, `explainScan`, `sendFeedback`.
- `frontend/src/pages/HowItWorksPage.jsx`: STATIC/WIRED; no API call, navigation links.
- `frontend/src/pages/NotFoundPage.jsx`: STATIC.

Components:

- WIRED: `ProtectedRoute`, `LiveDemo` is intentionally sample-only.
- API consumers: only page/service integration listed above.
- STATIC: all remaining components in `frontend/src/components/`, plus utilities and constants, unless receiving data from a wired page.

Route evidence: `frontend/src/App.jsx` defines `/`, `/login`, `/register`, `/dashboard`, `/scan/:scanId`, `/how-it-works`, and `*`. Guest-only routes redirect authenticated users to `/dashboard`.

Register evidence:

- PASS: Email, password, confirm-password fields and `new-password`/`email` autocomplete.
- PASS: `noValidate`, password show/hide, `aria-invalid`, `aria-describedby`, and role-alert.
- PASS: AuthContext register, redirect destination, login/how-it-works links, document title.
- PARTIAL: server field details are mapped, and network/rate-limit/storage states are mapped, but duplicate-email handling depends on exact backend detail text.

Login evidence:

- PASS: Email/password fields, 401 text, 429 text, session-ended notice, and no forgot-password control.

Dashboard evidence:

- PARTIAL: `getHistory` with limit 50, search, verdict filter buttons, loading/error/empty states, counts, and detail links all exist.
- FAIL: no `nextBefore` state or Load more control.

Scan detail evidence:

- PARTIAL: `getScan`, verdict badge, probability bars, reasons, explain, feedback, and not-found state exist.
- FAIL: no clearly different uncertain panel.
- FAIL: no textual "High confidence" / "Medium confidence" label.
- FAIL: `ReasonList` does not print `Pushed towards` or `Pushed against`; it rewrites feature/value only.
- FAIL: `explainScan` called, but no `generatedBy` gemini/template distinction.
- FAIL: feedback textarea has no `maxLength={500}` or character counter.

Percent formatting:

- PASS: temporary Node test for `0`, `0.001`, `0.009`, `0.01`, `0.5`, `0.989`, `0.99`, `0.991`, `1`.
- Observed: `0` and below `0.01` show `under 1%`; above `0.99` shows `over 99%`; `0.01` is `1%`; `0.99` is `99%`; `1` is `over 99%`. Never `0%` or `100%`.

How-it-works numeric claims: the page contains numbered step headings 1, 2, 3 and no other explicit numeric model/result claims such as 1,518, 88%, 81%, or a threshold. It states project limitations but makes no account-deletion/password-reset promise.

Live demo: PASS: built-in `SAMPLES`; no API call in `LiveDemo.jsx`; text clearly says built-in sample data and "Sample data, not a real scan."

Global accessibility:

- PASS: skip link in `frontend/index.html`.
- PASS: route change scroll/focus logic finds `main h1` in `frontend/src/App.jsx`.
- PASS: `lang="en"` in `frontend/index.html`.
- PASS: `useDocumentTitle` is used on every page file.

### CSS hard-coded colour count

Count of CSS hard-coded `#hex`/`rgb(a)` values under `frontend/src/styles`: 31 occurrences across 7 files.

Worst files:

- `global.css`: 21 occurrences, mostly CSS variable definitions plus one direct background.
- `FinalCta.css`: 2 `rgba(...)`.
- `VerdictLevels.css`: 3 `rgba(...)`.
- `Hero.css`: 2 `rgba(...)`.
- `DashboardPage.css`: 1 fallback hex.
- `Header.css`: 1 direct hex.
- `LiveDemo.css`: 1 `rgba(...)`.

The variables in `global.css` are the dominant palette mechanism.

### API client

No mismatch found:

- `register`: `POST /api/auth/register`, `{ email, password }`.
- `login`: `POST /api/auth/login`, `{ email, password }`.
- `me`: `GET /api/auth/me`, bearer.
- `getHistory`: `GET /api/history?limit&before`, bearer.
- `getScan`: `GET /api/scan/:scanId`, bearer.
- `explainScan`: `POST /api/explain`, `{ scanId }`, bearer.
- `sendFeedback`: `POST /api/feedback`, `{ scanId, agree, comment }`, bearer.

### Frontend configuration

Frontend reads only `VITE_API_URL`. `.env.example` lists it. Hard-coded `http://127.0.0.1:5000` exists as the frontend API fallback and is broken/ambiguous for hosted and other-PC use.

## 4. Extension

### E1 files

Present:

- `manifest.json`
- `src/instrumentation.js`
- `src/bridge.js`
- `src/background.js`
- `src/aggregate.js`
- `popup/popup.html`
- `popup/popup.js`
- `popup/popup.css`
- `test/test-page.html`
- `README.md`

Missing: none of the strict E1 files are missing. Extra files include `src/api.js`, `src/features.js`, `src/network.js`, `src/page-meta.js`, `src/tldts-domain.js`, and parity test files.

There is also a root `popup.js` and `popup.css`; these are extra duplicates around the requested `popup/` location.

### Manifest

- PASS: valid JSON.
- PASS: Manifest V3, MV3 service worker module, action popup, host permissions, Chrome 111.
- PASS: both required content scripts use the requested matches, `document_start`, all frames, about blank, MAIN/ISOLATED worlds.
- FAIL: `"permissions"` includes `webRequest` beyond `storage` and `webNavigation`.
- PARTIAL: third content script `src/page-meta.js` is an extra script.
- PASS: host permissions cover HTTP and HTTPS.

### Parity diff

Complete relevant diff:

```diff
- // network from page JS
+ // network from page scripts
- if (typeof window.__ptReport !== 'function') return;
- const s = snapshot();
+ const s = snapshot(); // EXTENSION CHANGE
- window.__ptReport(s);
+ window.dispatchEvent(new CustomEvent('pl-report', { detail: s })); // EXTENSION CHANGE
```

Verdict FAIL under the strict rule: the comment and the crawler binding guard differ, even though counter logic itself matches.

### Bridge

PASS: `extension/src/bridge.js` listens for `pl-report`, parses JSON defensively, validates a document ID and numeric counters, and sends `frame-report` inside try/catch. No URL, page content, or cookie value is read into the bridge payload.

### Background

PASS: top-level listeners.

- PASS: top-level navigation reset on `webNavigation.onCommitted` `frameId === 0`.
- PASS: cleanup on `tabs.onRemoved`.
- PASS: state mirrored to `chrome.storage.session`.
- PASS: `get-tab-data` message response.
- PASS: no `fetch`, `XMLHttpRequest`, `WebSocket`, or `localStorage` in `background.js`.
- PARTIAL: `webRequest` listeners record network hosts and headers, beyond the strict E1 skeleton expectation.

### Aggregate

PASS: temporary Node test returned sum 7 for `canvas_toDataURL`, sum 15 for `cookie_writes`, minimum valid first API 50 ms, maximum gesture 1, and 3 frames, including a frame where `first_api_ms` was `-1`.

### Popup

- PASS: shows hostname, frame count, elapsed seconds, and dynamically rendered 30-counter table.
- PARTIAL: imports `hasApiCalls` and `pt` but does not display explicit `has_api_calls` or `first_api_ms`.
- PASS: loading, no-data, and error states exist.
- PASS: page-derived text uses `textContent`/DOM nodes; no `innerHTML` found.
- PASS: all 30 requested Group A counters are represented by `GROUP_A_COUNTERS` in `extension/src/aggregate.js`.

### Privacy

- PARTIAL: no cookie values or page text found.
- FAIL: `network.js` records third-party/request host names and `background.js` stores `netBucket.reqs`, so storage is broader than counters plus the top hostname.
- PASS: `bridge.js` sends no page content or cookie values.

### Live test

NOT RUN: Playwright temp installation failed before browser setup; no page/popup/service-worker counters or console output was observed.

## 5. Backend, ML service and ML

### JavaScript syntax

PASS: `node --check` passed for every file in `backend/src` and every JavaScript file under `extension/`.

### Backend routes

| Method | Path | Protection | Contract |
|---|---|---:|---|
| GET | `/api/health` | Public | Match |
| POST | `/api/auth/register` | Public/rate-limited | Match |
| POST | `/api/auth/login` | Public/rate-limited | Match |
| GET | `/api/auth/me` | Bearer | Contract v0.2 omits it |
| POST | `/api/scan` | Bearer/rate-limited | Match |
| GET | `/api/scan/:scanId` | Bearer | Match |
| GET | `/api/history` | Bearer | Match |
| POST | `/api/feedback` | Bearer | Match |
| POST | `/api/explain` | Bearer/rate-limited | Match; template fallback absent from contract v0.2 |

Route inventory matches expectations. No route mismatch was found in mounted Express paths.

### CORS

FAIL: `backend/src/app.js` sets `cors({ origin: config.corsOrigin })`, and `backend/src/config.js` defaults to `http://localhost:5173`. It cannot represent multiple origins unless code or environment handling is changed. This blocks local, hosted frontend, and extension-origin combinations unless all are separately configured.

### ML service

- Endpoints: `GET /health`, `POST /predict`.
- Requirements: all project essentials are pinned in `ml-service/requirements.txt`; FastAPI/uvicorn/pydantic are unpinned but the model stack is pinned.
- All model: 56 feature columns.
- No-network model: 46 feature columns.
- Model card values: all model version `rf-2026-12-v1-all`, `feature_set=all`, `trained_rows=1518`, `cv_macro_f1=0.814`, `cv_log_loss=0.445`, `uncertain_below=0.6`.
- Model folder: four model/card files: two `.joblib` and two `.json`.
- Runtime behavior was not started or called.

### ML requirements

FAIL: `ml/requirements.txt` is a UTF-16 global environment dump containing many unrelated packages, not a sensible project-only requirement list.

## 6. Run-anywhere and hosting

### Run README

Present:

- Prerequisites, Node/Python/Chrome/MongoDB.
- Clone and Windows PowerShell setup structure.
- Backend, ML, frontend, extension, and crawler start commands.
- Base environment-copy instructions.

Missing or weak:

- No `ml-service/.env.example`.
- README lists copying `ml-service/.env.example`, but no such file exists.
- Backend `.env.example` omits `MONGODB_URI`, `GEMINI_API_KEY`, and `GEMINI_MODEL`; backend code reads them.
- ML service code reads `MODEL_FILE`, but no env example or README configuration is present.
- No one-command service starter.
- No Docker or compose file.
- Crawler instructions exist but no crawl-to-website/hosting verification.

### Deployment

NOT FOUND: Dockerfile, compose, `.github/workflows`, Render, Vercel, Netlify, or other deployment config.

### Environment variables

| Part | Variable names | `.env.example` |
|---|---|---|
| Backend | `PORT`, `CORS_ORIGIN`, `ML_SERVICE_URL`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_MODEL` | Example lists `PORT`, `CORS_ORIGIN`, `ML_SERVICE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`; missing MongoDB/Gemini names |
| ML service | `MODEL_FILE` | No ML `.env.example` |
| Frontend | `VITE_API_URL` | Listed |
| Extension | None read as `import.meta`; API URL stored interactively, with defaults | Not applicable |

Hard-coded local addresses:

- Frontend fallback `http://127.0.0.1:5000`.
- Backend defaults `http://localhost:5173` and `http://127.0.0.1:8000`.
- Extension defaults `http://127.0.0.1:5000` and `http://localhost:5173`.
- Crawler self-test uses many `localhost`/`127.0.0.1` local test addresses.

These local addresses prevent hosted use or other-PC use until environment/config fields are changed.

### Versions and installed tools

- Node: `v22.23.5`.
- Python: `Python 3.13.4`.
- ML/ML-service venv Python: `Python 3.13.4`.
- Frontend package has no `engines` field.
- Backend package has no `engines` field.
- README says Node 18+ and Python 3.10+.
- ML service requirement pins key ML packages but unpinned FastAPI/uvicorn/pydantic.

### Folder size

`ml-service/` without `venv`: 6,506,001 bytes.

## 7. Data and course deliverables

Notebooks:

| Notebook | Size |
|---|---:|
| `ml/01_cleaning_and_eda.ipynb` | 538,419 bytes |
| `ml/02_preprocessing_features_final.ipynb` | 0 bytes |
| `ml/03_baselines_and_models.ipynb` | 0 bytes |
| `ml/04_ablations_and_shap.ipynb` | 0 bytes |
| `ml/05_calibration_and_export.ipynb` | 0 bytes |
| `ml/Cleaned.ipynb` | 244,900 bytes |

Data files:

- `data/dataset.csv`: 850,170 bytes.
- `data/features.csv`: 225,368 bytes.
- `data/raw/dataset_full_1518.csv`: missing.

## 8. FAIL and PARTIAL blockers

Ordered by impact on a working website and live-scanning extension:

1. **Live Level 2 and real extension test not completed** — evidence: temp Playwright install failed with `ECONNRESET`.
   - Smallest fix: retry Playwright install on a working network/registry, then run Chromium.

2. **CORS permits only one origin** — evidence: `backend/src/app.js:12` and `backend/src/config.js:5`.
   - Smallest fix: implement an allowlist of local frontend origin, hosted frontend origin, and the extension origin if needed.

3. **Extension privacy storage exceeds expected scope** — evidence: `extension/src/network.js`/`extension/src/background.js` store third-party request-host keys.
   - Smallest fix: remove raw request-hostnames and store only aggregate network counters.

4. **Scan detail misses mandatory interpretation states** — evidence: `frontend/src/pages/ScanDetailPage.jsx`.
   - Smallest fix: add uncertain panel, confidence labels, direction text, `generatedBy`, and feedback limit/counter.

5. **Dashboard lacks load more** — evidence: `frontend/src/pages/DashboardPage.jsx` loads 50 and never uses `nextBefore`.
   - Smallest fix: state `nextBefore`, pass it to `getHistory`, and render Load more.

6. **Manifest is more permissive than E1 specification** — evidence: `extension/manifest.json` includes `webRequest` and `src/page-meta.js`.
   - Smallest fix: remove `webRequest` and extra script unless E2+ behavior is intentional and explicitly accepted.

7. **Instrumentation parity is not exact** — evidence: comment and crawler binding guard differ in `extension/src/instrumentation.js`.
   - Smallest fix: restore all crawler text except transport lines and remove the extra binding guard difference.

8. **Popup does not display first API/has-API values explicitly** — evidence: `extension/popup/popup.js`.
   - Smallest fix: add explicit fields for `first_api_ms` and `has_api_calls`.

9. **Hosting/run-anywhere docs incomplete** — evidence: README references missing ML env example; no deployment config.
   - Smallest fix: add ML env example, complete backend env names, and an online deployment guide.

10. **ML requirements dump** — evidence: `ml/requirements.txt`.
    - Smallest fix: replace with a project-only pinned ML notebook set.

## 9. Manual checks for a non-expert

1. Open Chrome and enter `chrome://extensions`.
2. Turn on Developer mode.
3. Click **Load unpacked** and select the `extension/` folder.
4. Pin PrivacyLens and open the popup on the test page.
5. Serve `extension/test/test-page.html` locally and open `http://localhost:8080/test-page.html`.
6. Wait 6 seconds and compare Popup Frames with the README’s expected 2.
7. Check that cookie values, page text, and full URLs are not shown anywhere in the popup.
8. Reload the test page and confirm counters reset.
9. Visit `https://example.com` and `https://www.wikipedia.org` and confirm both pages load.
10. Start the frontend and verify `/`, `/login`, `/register`, `/dashboard`, `/how-it-works`, and unknown routes.
11. Register and log in, then verify protected pages redirect and session-expired messaging appears.
12. Open a scan detail and verify the 500-character feedback limit if feedback is edited.
13. Compare a result with confidence below 60% and confirm it is clearly labeled uncertain.

## 10. Project-manager questions

1. Is the extra `webRequest` permission and network-host capture intentional, or should E1 remain counter-only?
2. Should the extension store authentication and API URL in `chrome.storage.local` permanently?
3. Is multiple-origin CORS required for hosted frontend plus local frontend and the Chrome extension?
4. Is Playwright test result blocking release if it cannot be installed on this PC?
5. Should the README’s missing `ml-service/.env.example` be added before “run anywhere” is considered complete?

## 11. Appendix

Commands run:

- `git status --short`
- `git log --oneline -15`
- `git diff --stat`
- `git ls-files` and secret-pattern search
- `npm run lint`
- `npm run build`
- `node --check` for all backend and extension JS files
- `node` temporary aggregate test
- `node` temporary percent-format test
- `node --version`
- `python --version`
- Playwright temp `npm init`, `npm install`, and Chromium install attempt

Key files read:

- `frontend/src/App.jsx`, all frontend page/component/service files, API contract, and `frontend/index.html`.
- `extension/manifest.json`, instrumentation/bridge/background/aggregate/popup/README/test page.
- `crawler/instrumentation.js`.
- `backend/src/*.js`, route files, config, app, and environment example.
- `ml-service/app/main.py`, requirements, model cards, and model folder inventory.
- `README.md`, `.gitignore`, `docs/feature_spec.md`, and `docs/api-contract.md`.
