# Project Audit: PrivacyLens

Audit type: read-only repository review. No services were started, no packages were installed, no external services were called, and no existing source file was edited.

## 0. One-paragraph verdict

The repository has a substantial **[VERIFIED]** backend, ML model bundle, FastAPI service, and frontend shell, but the end-to-end product is still incomplete. Overall, I estimate about **55-65%** of the planned project exists and **30-45%** has meaningful runtime wiring: the landing page and demo are implemented, the ML and Express code are present, and authentication/scan/history/explanation routes exist, while login/register/history/detail pages are placeholders and the Chrome extension and crawler folders contain no code. M1 work is partly present in one or more notebooks, M2 has saved model evidence and artifacts, but three of the named ML notebooks are empty 0-byte files. Deployment and a usability evaluation are not present.

## 1. Status table

| Area | Planned | What exists | Evidence (file names) | What is missing or weak | Confidence |
|---|---|---|---|---|---|
| Repo and git hygiene | Monorepo, source control, clean dependency/data handling | Main planned folders exist; useful `.gitignore` rules cover `.env`, `venv/`, `node_modules/`, and `dist/`; 40-commit history visible; working tree has modified/untracked frontend and notebook files | `README.md`, `.gitignore`, `git log`, `git status` | Several frontend files are uncommitted/modified; `frontend/dist/` and dependency folders exist locally; `data/` files are ignored and untracked; actual extension/crawler folders are empty | [VERIFIED] |
| Data science (M1) | Cleaning, EDA, preprocessing | `dataset.csv` is 1518 rows x 88 columns; `features.csv` is 728 rows x 64 columns. A 30-cell cleaning/EDA notebook and a 27-cell consolidated notebook have saved outputs | `data/dataset.csv`, `data/features.csv`, `ml/01_cleaning_and_eda.ipynb`, `ml/Cleaned.ipynb` | `ml/02_*`, `ml/03_*`, `ml/04_*`, and `ml/05_*` are 0-byte placeholders; raw-vs-cleaned lineage is not fully documented outside the notebooks | [VERIFIED] |
| Machine learning (M2) | Classical ML, group-aware CV, comparison, SHAP, export | Random Forest, XGBoost, logistic regression, 5-fold stratified group CV, saved Random Forest bundles, cross-validation and SHAP-related code in a consolidated notebook | `ml/Cleaned.ipynb`, `ml/models/rf_all_v1.json`, `ml/models/rf_no_net_v1.json` | Some notebook deliverables are empty; no model package-size or external validation evidence outside saved outputs; labels are tracker-list-derived | [VERIFIED] / [INFERRED] |
| ML service | FastAPI prediction/health service | Health and prediction endpoints, Pydantic request object, validation, SHAP top-5 reasons, uncertainty rule, contract-style errors | `ml-service/app/main.py`, `ml-service/models/*.json`, `ml-service/tests/smoke_test.py`, `ml-service/requirements.txt` | Runtime behavior was not checked; smoke test is a manual HTTP script, not an automated test suite | [VERIFIED] / [NOT CHECKED] |
| Backend | Express JWT/Mongo routes | Health, auth, me, scan, history, detail, explain and feedback routes; bcrypt, JWT, Helmet, CORS, JSON limit, rate limits, Mongoose models | `backend/src/**/*.js`, `backend/package.json` | Runtime/database/Gemini/ML integration not checked; no automated backend tests; `helmet`/CORS exist but deployment/security configuration is not proven | [VERIFIED] / [NOT CHECKED] |
| Frontend pages | React routes and product UI | Routing, auth context/provider, protected routes, landing page, live demo, not-found and placeholder pages | `frontend/src/App.jsx`, `frontend/src/pages/*.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/services/api.js` | Login/register are not real forms; dashboard and scan detail are placeholders; no real scan submission or history UI | [VERIFIED] |
| HCI and accessibility | Usability and accessibility | Skip link, main landmark, focus management, labels, alt handling, live regions, reduced-motion CSS, forced-colors CSS, loading/error states in sample demo | `frontend/src/App.jsx`, `frontend/src/styles/global.css`, `frontend/src/components/Header.jsx`, `frontend/src/components/LiveDemo.jsx` | No user-study evidence; placeholder accessibility/theme slots; login/dashboard states not implemented; compliance cannot be claimed | [VERIFIED] / [NOT CHECKED] |
| Extension | MV3 extension that collects browser features | Folder exists | `extension/` directory | The folder contains no files; no manifest, permissions, content scripts or service worker | [VERIFIED] |
| Crawler | Browser crawler and feature extraction | Folder exists | `crawler/` directory | The folder contains no scripts or feature extraction code | [VERIFIED] |
| Evaluation | Crawler/extension feature comparison and usability study | Dataset/model saved CV metrics exist | `ml/Cleaned.ipynb`, model cards | No evaluation between crawler and extension because neither exists; no usability study artifacts | [VERIFIED] / [INFERRED] |
| Deployment | Docker/cloud/CI deployment | None found | Repository-wide search | No Docker, compose, Render, Vercel, Netlify, or `.github/workflows` configuration | [VERIFIED] |
| Documentation | README, API contract, reports and study material | README and API contract v0.2; project proposal PDF | `README.md`, `docs/api-contract.md`, `docs/Project Proposal Template.pdf` | No final report, presentation, wireframes, or user-study report found | [VERIFIED] / [INFERRED] |

## 2. Short repo map

Tree depth is shown to approximately 3 levels, excluding `node_modules`, `venv`, `dist`, `.git`, and `__pycache__`.

- Root: `DT.ipynb`, `README.md`, `PROJECT_AUDIT.md`
- `backend/`: `package.json`, `package-lock.json`, `.env.example`, `dev-helpers.ps1`, `src/`
- `crawler/`: empty
- `data/`: `dataset.csv` and `features.csv`
- `docs/`: API contract and proposal PDF
- `extension/`: empty
- `frontend/`: package files, public assets, source files, generated local `dist/`
- `ml/`: six `.ipynb` files plus `models/`
- `ml-service/`: app, model bundles, tests, requirements

Data and model sizes:

| File | Size | Interpretation |
|---|---:|---|
| `data/dataset.csv` | 850,170 bytes | 1518 rows x 88 columns; likely raw/master crawl data |
| `data/features.csv` | 225,368 bytes | 728 rows x 64 columns; likely cleaned/feature data |
| `ml/models/rf_all_v1.joblib` | 2,813,939 bytes | All-feature model |
| `ml/models/rf_no_net_v1.joblib` | 3,677,519 bytes | No-network model |
| `ml-service/models/rf_all_v1.joblib` | 2,813,939 bytes | Same size as ML copy |
| `ml-service/models/rf_no_net_v1.joblib` | 3,677,519 bytes | Same size as ML copy |

Both model-card JSON copies are also identical in size: all model card 1664 bytes; no-network card 1425 bytes.

### Git history and status

The last 40 commits include a 2026-12-15 sequence for model service and backend implementation. The working tree contains:

- Modified: `README.md`, frontend configuration/source files, including package and lock files
- Deleted: tracked `frontend/src/pages/landing_page.jsx`
- Untracked: `DT.ipynb`; backend `src/services/api.js`; several frontend auth, page, service, utility and CSS files

This information appears [VERIFIED] from `git status --short`. The untracked frontend files look important because they implement routes, auth and page shells. `DT.ipynb` appears unrelated to the main `ml/` notebooks.

### Git hygiene

`git check-ignore -v` confirms that `.env`, `venv/`, `node_modules/`, `dist/`, and `data/*.csv` are ignored. The `.gitignore` also ignores these patterns. Three actual environment files exist: root `.env`, `backend/.env`, and `frontend/.env`; their values were not opened. `backend/.env.example` and `frontend/.env.example` exist. No real `.env` file is tracked. `venv/` and `node_modules/` exist locally but are ignored and are not tracked. The `.joblib` model files are tracked and the `.csv` data files are not tracked. A tracked-text secret-pattern search found no real-looking MongoDB URI, Google AI key, private key, or secret assignment outside the placeholder `.env.example`; the only secret-like assignment found was `JWT_SECRET=change-me-to-a-long-random-string` in `backend/.env.example`, which is a placeholder.

## 3. README and documentation version

- `README.md` has no formal project or document version. It describes the architecture and setup commands.
- `docs/api-contract.md` declares API Contract v0.2.
- The README generally matches the implementation: React, Express, MongoDB, FastAPI, Gemini and the route/component folders are described.
- Weaknesses: it says `features_final.csv`, but the actual file is `features.csv`; frontend env example uses `VITE_API_BASE_URL` while code reads `VITE_API_URL`; the README team table is still empty; it does not describe completed vs placeholder UI state.

## 4. Data science (M1)

### Data files

- `data/dataset.csv`: 1518 rows and 88 columns. Header examples include `domain`, `tranco_rank`, `source`, `crawled_at`, `status`, `load_ms`, `final_url`, `final_domain`, and `y3`.
- `data/features.csv`: 728 rows and 64 columns. Header examples include `group_domain`, `label`, `y_binary`, `y3`, and model-like feature columns.

The names and the column sets support this reading:

- `dataset.csv` is the raw/master crawl dataset.
- `features.csv` is the cleaned/feature table.

This is [INFERRED] from the raw crawl fields in `dataset.csv`, the feature/label schema in `features.csv`, and the README.

### Notebook inventory

| Notebook | Purpose | Cells | Code | Saved-output code cells | Notable evidence |
|---|---|---:|---:|---:|---|
| `ml/01_cleaning_and_eda.ipynb` | Cleaning and EDA | 30 | 30 | 20 | groupby, resample, to_datetime, value_counts, isna, duplicated, drop, corr; saved PNG charts |
| `ml/02_preprocessing_features_final.ipynb` | Preprocessing and final feature preparation | 0 bytes | 0 | 0 | No contents available |
| `ml/03_baselines_and_models.ipynb` | Baseline and model comparison | 0 bytes | 0 | 0 | No contents available |
| `ml/04_ablations_and_shap.ipynb` | Ablation and SHAP | 0 bytes | 0 | 0 | No contents available |
| `ml/05_calibration_and_export.ipynb` | Calibration and model export | 0 bytes | 0 | 0 | No contents available |
| `ml/Cleaned.ipynb` | Consolidated cleaning, feature engineering, baseline comparison, 3-class modeling and export | 27 | 27 | 24 | describe, groupby, value_counts, isna, duplicated, drop, astype, corr |

Cleaning/EDA is clearly separated from later ML concepts in `ml/01_cleaning_and_eda.ipynb`, but `ml/Cleaned.ipynb` is a consolidated end-to-end notebook that mixes cleaning, CV, ablation, calibration and export. The three-name `02-05` deliverables exist only as empty files.

The 01 notebook's saved content includes approximately 20 code cells with outputs, including charts and summaries. The notebook JSON showed pandas operations for `groupby`, `resample`, `to_datetime`, `value_counts`, `isna`, `duplicated`, `drop`, and `corr`. `ml/Cleaned.ipynb` additionally showed `describe`, `astype`, and label/model output tables.

## 5. Machine learning (M2)

### Methods and models

The consolidated notebook shows:

- Binary-label work compares Logistic Regression, Random Forest, and XGBClassifier.
- 3-class work compares Random Forest and XGBoost.
- Feature sets: `behavior_only`, `no_net`, and `all`.
- CV: `StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)`; group seeds 42, 7, 123, 2024, and 99 are also used in repeated evaluation.
- Binary metrics include PR-AUC, ROC-AUC, F1, precision, recall and accuracy.
- 3-class metrics include macro F1, log loss, balanced accuracy, accuracy and class recall.

### Saved 3-class numbers

These are exact saved values from `ml/Cleaned.ipynb` and its model cards:

- All-feature Random Forest: `cv_macro_f1 = 0.814`; `cv_log_loss = 0.445`; 1518 trained rows.
- No-network Random Forest: `cv_macro_f1 = 0.741`; `cv_log_loss = 0.574`; 1518 trained rows.

Additional exact saved notebook values include:

- All Random Forest summary: `macro_f1 0.814`, `log_loss 0.445`.
- No-network Random Forest summary: `macro_f1 0.741`, `log_loss 0.574`.
- The notebook also has a 3-class XGBoost/all result around `macro_f1 0.815`, `log_loss 0.450`, and XGBoost/no-net `macro_f1 0.735`, `log_loss 0.620`, but these are not the saved exported Random Forest model cards.

The exact 3-class class counts in the saved notebook are `{safe: 354, suspicious: 790, threat: 374}`.

### Model cards

All model:

- `model_version`: `rf-2026-12-v1-all`
- `feature_set`: `all`
- `trained_rows`: 1518
- `cv_macro_f1`: 0.814
- `cv_log_loss`: 0.445
- `uncertain_below`: 0.6
- `class_names`: safe, suspicious, threat
- `sklearn_version`: 1.8.0
- Feature columns: 56

No-network model:

- `model_version`: `rf-2026-12-v1-no_net`
- `feature_set`: `no_net`
- `trained_rows`: 1518
- `cv_macro_f1`: 0.741
- `cv_log_loss`: 0.574
- `uncertain_below`: 0.6
- `class_names`: safe, suspicious, threat
- `sklearn_version`: 1.8.0
- Feature columns: 46

Both cards report `shap_version: 0.54.1`. The `.joblib` file in `ml/` and `ml-service/` has the same size for each model version.

### Leakage check

The all-model `feature_columns` list was checked against the forbidden label/identity/network metadata list. No overlap was found: none of `hits_strict`, `hits_fp`, `hits_any`, `hits_invasive`, `listed_examples`, `label_rule`, `rules_fired`, `label_source`, `label`, `y3`, `y_binary`, `domain`, `title`, `final_url`, `final_domain`, `tranco_rank`, `load_ms`, `source`, `crawled_at`, `page_quality`, `user_gesture`, or `geo_pre_gesture` appears in the model feature columns.

This is a [VERIFIED] feature-name overlap check only; it does not prove that no source leakage exists indirectly.

### ML quality judgment

[VERIFIED] The all-feature model has a saved 5-fold group-aware macro F1 of 0.814 and log loss of 0.445, and the no-network fallback is lower at 0.741/0.574. The notebook also records class imbalance and repeated CV. This supports a limited conclusion that the all-feature model performed better than the no-network model on this dataset.

[NOT CHECKED] It cannot be confirmed from files alone that the CV implementation reproduced identically outside the notebook, that the exact split groups are complete, or that there is a held-out external test set. No web behavior ground truth is saved. The README says labels come from public tracker-domain lists rather than observed exfiltration.

## 6. ML service (FastAPI)

- `GET /health`: returns status, model version and feature count.
- `POST /predict`: accepts `{ "features": { ... } }`.
- Exact feature names come from the selected model card/bundle.
- Extras are accepted and ignored because validation checks only the bundle's `COLUMNS`.
- Boolean, string, null, negative, and non-finite values are rejected. Missing names and invalid values are reported together.
- Prediction returns the 3-class verdict, rounded 4-decimal probabilities, confidence, uncertainty, top 5 SHAP reasons and model version.
- Uncertainty is `confidence < 0.60`.
- SHAP contributions are generated with `shap.TreeExplainer`, selected for the predicted class, and sorted by absolute impact.
- Validation errors use the contract-style `{ error: { code, message, details } }` shape.
- `MODEL_FILE=rf_no_net_v1.joblib` can select the fallback model.
- The test is `ml-service/tests/smoke_test.py`: it loads the all-model card, selects one row for each of the three labels from `data/dataset.csv`, posts to port 8000, and sends one intentionally missing/negative request.
- It is a manual smoke script, not an assert-based test suite.
- Runtime endpoints, SHAP output and loaded model behavior were [NOT CHECKED].

`ml-service/requirements.txt` is pinned for the project stack: FastAPI, uvicorn, Pydantic, scikit-learn 1.8.0, SHAP 0.54.1, NumPy, pandas, SciPy and joblib. `ml/requirements.txt` appears to be an overwritten UTF-16 global environment freeze containing many unrelated packages and was not judged a sensible project-only requirement file.

## 7. Backend (Express)

### Route inventory

| Method | Path | Protection | Main behavior |
|---|---|---|---|
| GET | `/api/health` | Public | Backend/Mongo status |
| POST | `/api/auth/register` | Public + register limiter | Validate email/password, bcrypt hash, create user, issue JWT |
| POST | `/api/auth/login` | Public + login limiter | Dummy-hash comparison, bcrypt verify, issue JWT |
| GET | `/api/auth/me` | Bearer JWT | Return current user |
| POST | `/api/scan` | Bearer JWT + scan limiter | Validate hostname/features, call ML service, save scan |
| GET | `/api/scan/:scanId` | Bearer JWT | User-isolated full scan |
| GET | `/api/history` | Bearer JWT | Cursor history summary |
| POST | `/api/explain` | Bearer JWT + explain limiter | Gemini explanation or template fallback, cached for Gemini |
| POST | `/api/feedback` | Bearer JWT | Upsert one feedback row per user/scan |

### Middleware and models

- Helmet, CORS, 100 KB JSON limit.
- Contract-style `HttpError` and error handler.
- JWT verification uses HS256 and `JWT_SECRET`.
- Passwords use bcrypt with cost 12.
- Login limiter counts only failed attempts.
- Register limiter: 20 per hour/IP.
- Login limiter: 10 failures/15 minutes/IP.
- Scan limiter: 30/minute/user.
- Explain limiter: 10/minute/user.
- `User`: email and passwordHash.
- `Scan`: user ID, hostname, extension version, verdict, probabilities, confidence, uncertainty, reasons, model version, optional explanation source/text.
- `Feedback`: user ID, scan ID, agree, comment; unique per user/scan.

### Environment variable names

Only names are listed: `PORT`, `CORS_ORIGIN`, `ML_SERVICE_URL`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_MODEL`.

`GEMINI_API_KEY` and `GEMINI_MODEL` are optional for template fallback. The server refuses to start if MongoDB URI or JWT secret is missing.

### ML and Gemini calls

- `services/mlClient.js` POSTs `{ features }` to `${ML_SERVICE_URL}/predict`, with a 15-second timeout.
- 422 errors are translated to contract validation errors.
- Gemini is called in `services/explainer.js` with only verdict, uncertainty and reasons. Hostname, URL and raw page data are not included.
- Gemini output is cached on the scan only; template fallback is not cached, allowing a later retry.

### Backend contract comparison

| Route | Contract | Code | Match? |
|---|---|---|---|
| GET `/api/health` | Contract does not list it; general health not required | Implemented | Extra, compatible |
| POST `/api/auth/register` | Protected: no; `/api/auth/register` | Implemented | Yes |
| POST `/api/auth/login` | Protected: no; `/api/auth/login` | Implemented | Yes |
| GET `/api/auth/me` | Not listed | Implemented extra | Not in contract |
| POST `/api/scan` | Protected; hostname/features/extensionVersion | Implemented | Yes |
| GET `/api/history` | Protected; limit/before; summary items | Implemented | Mostly yes |
| GET `/api/scan/:scanId` | Protected; user-isolated full result | Implemented | Yes |
| POST `/api/explain` | Protected; cached Gemini/template | Implemented | Yes |
| POST `/api/feedback` | Protected; agree/comment, upsert | Implemented | Mostly yes |

Differences/risks:

- Contract says 422 validation; login/register and feedback are largely contract-shaped.
- History limit `0` is rejected, but values above 100 are clamped without an error; the contract only says max 100, so clamping is reasonable but not explicitly stated.
- `GET /api/scan/:scanId` and history are user-isolated.
- The contract does not document `/api/auth/me`.

All 20 backend `.js` files passed `node --check`. No automated backend test script exists (`backend/package.json` has a failing placeholder test command).

## 8. Frontend

### Packages and router

`react-router-dom` is installed and used with `BrowserRouter`, `Routes`, `Route`, `Navigate` and `ProtectedRoute`.

Routes:

- `/`
- `/login`
- `/register`
- `/dashboard`
- `/scan/:scanId`
- `/how-it-works`
- `*`

### Page-by-page status

| File | Route | Status | Fields and buttons | States found |
|---|---|---|---|---|
| `frontend/src/pages/LandingPage.jsx` | `/` | STATIC | It renders components, not its own form | Landing demo loading/result/not-found |
| `frontend/src/pages/LoginPage.jsx` | `/login` | STATIC | 0 inputs, 0 handlers, placeholder text only | No loading/error/empty state |
| `frontend/src/pages/RegisterPage.jsx` | `/register` | STATIC | 0 inputs, 0 handlers, placeholder text only | No loading/error/empty state |
| `frontend/src/pages/DashboardPage.jsx` | `/dashboard` | STATIC | 0 inputs, 0 handlers, placeholder text only | No loading/error/empty state |
| `frontend/src/pages/ScanDetailPage.jsx` | `/scan/:scanId` | STATIC | 0 inputs, 0 handlers, placeholder text only | No loading/error/empty state |
| `frontend/src/pages/HowItWorksPage.jsx` | `/how-it-works` | STATIC | 0 inputs, 0 handlers, placeholder text only | No loading/error/empty state |
| `frontend/src/pages/NotFoundPage.jsx` | `*` | STATIC | 2 navigation links; no form | Static not-found UI |

The login and register pages exist but are placeholders. They have no real input fields and do not call the backend. A dashboard and scan detail route exist but only display placeholder copy. No history or feedback UI is connected. The How It Works/privacy page exists only as a placeholder.

Classification of auth-related code: the auth context and API service are real code, but the login/register pages do not use them. The protected route correctly uses auth status and loading UI, and the dashboard/detail pages are protected.

### Landing and component inventory

Landing sections found:

- Hero
- Signal strip
- Live demo
- How it works
- Verdict levels
- Features
- Privacy honesty
- FAQ
- Final call to action

The landing demo uses built-in sample data and a 900 ms fake delay. It has one real text input, four scan/chip submit handlers, input validation, loading, result and not-found states, and Yes/No feedback buttons that do nothing. The Hero and FinalCta Chrome buttons also have no handler that adds the extension.

Every component file:

- `Header.jsx`: responsive nav, auth-aware links, account menu, skip link, mobile menu and logout.
- `Footer.jsx`: section links and back-to-top navigation.
- `Hero.jsx`: static marketing hero and sample mockup.
- `SignalsStrip.jsx`: static signal summary.
- `LiveDemo.jsx`: mock interactive sample scan.
- `HowItWorks.jsx`: static landing-section explanation.
- `VerdictLevels.jsx`: static verdict descriptions.
- `Features.jsx`: static feature cards.
- `PrivacyHonesty.jsx`: static privacy limitations.
- `Faq.jsx`: static FAQ details.
- `FinalCta.jsx`: demo navigation and inactive Chrome button.
- `ProtectedRoute.jsx`: auth loading and redirect logic.

Mock data: `frontend/src/mocks/scan.json` contains a threat example. It is separate from `LiveDemo.jsx`, which has its own inline sample constants. The mock file is not a reusable wired API response.

Stray/duplicate files:

- Tracked `frontend/src/pages/landing_page.jsx` is deleted from the working tree and `LandingPage.jsx` is the untracked replacement.
- `frontend/src/constants/FinalCta.css` appears separate from the main `frontend/src/styles/FinalCta.css`; it should be checked for whether it is used.
- `frontend/src/App.css` exists, but the actual entry imports `main.jsx`, `index.css`, and `styles/global.css`; use of `App.css` is not central.
- The services and context directories contain both tracked and untracked implementations, and `main.jsx` imports `styles/global.css`, which exists.

### API wiring

`frontend/src/services/api.js` implements fetch calls for login, registration, current user, history, scan detail, explanation and feedback, and stores a token in `localStorage`. However, no real page uses the history/detail/explain/feedback functions. `LoginPage.jsx` and `RegisterPage.jsx` do not call auth functions. The `.env.example` mismatch is a configuration risk:

- Code: `VITE_API_URL`
- Example: `VITE_API_BASE_URL`
- Example points to `http://localhost:3000`, while backend defaults to port 5000.

### Frontend lint

`npm run lint` completed with **0 errors and 2 warnings**:

- `AuthContext.jsx` exports a context and hook from a component file, triggering react-refresh warnings.

No frontend build was run, as required.

### HCI/accessibility evidence

Present:

- Skip link and `main` target.
- `:focus-visible`, heading/route focus management, 44 px controls.
- `aria-labelledby`, `aria-describedby`, `aria-invalid`, `role=alert`, live regions and labels.
- Reduced-motion and forced-colors CSS.
- Document title updates through `useDocumentTitle`.
- Loading and error states in the live demo and protected-route session check.

Absent or weak:

- No user-study artifacts or results.
- No evidence of screen-reader or keyboard testing.
- Placeholder accessibility/theme toolbar slots have no controls.
- Real login/register/dashboard/scan screens lack forms, loading, validation and empty states.
- The mock feedback, Chrome and add-to-Chrome controls are not functional.

This is code evidence only, not a claim of WCAG compliance.

## 9. Extension, crawler and deployment

### Extension

`extension/` exists but has no files. It has no `manifest.json`, permissions, content scripts or service worker. Feature-name comparison could not be performed against an extension implementation. The model has 56 all-feature columns, but no extension code exists that could match or mismatch them.

### Crawler

`crawler/` exists but has no files. It has no crawler script or feature extraction code. It cannot be evaluated against the 56 model feature names.

### Deployment

No Dockerfile, compose file, Render, Vercel, Netlify or CI workflow files were found. The frontend contains a local `dist/` directory, but it is ignored and no deployment configuration explains it.

## 10. ML quality

The saved evidence proves only cross-validation performance on the bundled dataset. The all-feature model card reports:

- `cv_macro_f1`: 0.814
- `cv_log_loss`: 0.445
- `trained_rows`: 1518

The no-network model card reports:

- `cv_macro_f1`: 0.741
- `cv_log_loss`: 0.574

It does not prove real-world exfiltration detection. The saved labels are based on tracker-domain lists, and the README notes that the crawler visits homepages only, does not click, and does not accept consent banners. The evidence does not establish external validity, extension parity, a hidden test set or low-fidelity real-browser behavior.

## 11. Documentation and deliverables

Found:

- `README.md`
- `docs/api-contract.md`
- `docs/Project Proposal Template.pdf`
- M1/M2 notebooks

Missing for a typical semester submission, as an [INFERRED] delivery gap:

- Final data/report
- Presentation deck
- Demo or deployment guide
- User study protocol/results
- Usability findings and recommendations
- Crawler/extension implementation or evaluation
- Clean, populated 02-05 notebook deliverables

## 12. How the system fits together today

The code currently has the following intended real links:

- React auth service -> Express auth routes
- React API service -> Express protected-route endpoints
- Express scan route -> FastAPI `/predict`
- FastAPI -> saved `joblib` model and SHAP
- Express explain route -> Gemini, with template fallback
- Express -> MongoDB for users, scans and feedback

The browser and extension do not yet call this system because the extension is empty. The login/register/dashboard/detail React pages do not yet call the existing API. The landing live demo is independent sample data, not a call to the backend or ML service. The crawler is absent, so no real feature collection supplies the model.

## 13. Top 10 problems or risks

1. **No Chrome extension.** Evidence: empty `extension/` folder. This blocks the central real-time browser-collection feature.
2. **No crawler.** Evidence: empty `crawler/` folder. This prevents crawler-vs-extension evaluation and feature parity validation.
3. **Core frontend pages are placeholders.** Evidence: login, register, dashboard, scan detail and How It Works pages contain no forms or API calls.
4. **Frontend live demo is fake data.** Evidence: `LiveDemo.jsx` contains inline `SAMPLES` and a fake timeout; it does not call `/api/scan`.
5. **Frontend auth API mismatch.** Evidence: code reads `VITE_API_URL`, example declares `VITE_API_BASE_URL`, and the example host is port 3000 while backend defaults to 5000.
6. **Three ML notebooks are 0 bytes.** Evidence: `02_preprocessing_features_final.ipynb`, `03_baselines_and_models.ipynb`, `04_ablations_and_shap.ipynb`, `05_calibration_and_export.ipynb`.
7. **ML requirements file is a global environment dump.** Evidence: `ml/requirements.txt` is UTF-16 and contains hundreds of unrelated packages.
8. **Labels do not prove real exfiltration.** Evidence: README and notebook/contracts describe tracker-domain-list labels, not observed user-data theft.
9. **No deployment or CI.** Evidence: no Docker, cloud, or workflow configuration.
10. **No automated backend tests or backend test command.** Evidence: package script is a placeholder and no backend test files were found.

## 14. Questions unanswered and required evidence

| Question | What would answer it |
|---|---|
| Do the ML service and backend start with the bundled dependencies? | A successful read-only package check plus a later local test run is needed; this audit did not start services |
| Do MongoDB, auth, scan and Gemini actually work together? | Run backend with configured environment and exercise protected endpoints |
| Is the XGBoost or RF model SHAP-compatible in the installed environment? | Run the prediction smoke test and inspect output |
| Are 02-05 notebooks recoverable or intended to be deleted? | Git history/backup or a new clean notebook export |
| Does the frontend build pass? | An allowed `npm run build` was not run under the audit rules |
| Does the UI meet keyboard/screen-reader expectations? | Browser testing and a usability or accessibility review |
| Is the dataset label/domain split free of indirect leakage? | Domain-group code review, leak audit and held-out domain evaluation |
| Is the extension planned or started elsewhere? | Explicit repository or branch information |

## 15. How to run the parts today

These commands are [INFERRED] from package scripts and README, and were not run.

ML service:

```powershell
cd ml-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Names: `MODEL_FILE`.

Backend:

```powershell
cd backend
npm install
npm run dev
```

Names: `PORT`, `CORS_ORIGIN`, `ML_SERVICE_URL`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_MODEL`.

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Code environment name: `VITE_API_URL`. The example currently declares `VITE_API_BASE_URL`, which should be reconciled before setup.

## 16. Todo and placeholder scan

Important matches:

- `frontend/src/pages/LoginPage.jsx`: "Log in form coming in Step 4."
- `frontend/src/pages/RegisterPage.jsx`: "Registration form coming in Step 3."
- `frontend/src/pages/DashboardPage.jsx`: "Scan history dashboard coming in Step 6."
- `frontend/src/pages/ScanDetailPage.jsx`: "Detailed scan breakdown coming in Step 7."
- `frontend/src/pages/HowItWorksPage.jsx`: "Detailed methodology and privacy documentation coming in Step 8."
- `frontend/src/constants/site.js`: placeholder contact email `privacylens-team@example.edu`.
- `frontend/src/components/Header.jsx`: accessibility/theme slot placeholders.
- `backend/src/routes/auth.js`: dummy password hash is intentional for timing resistance, not a TODO.
- `frontend/src/components/LiveDemo.jsx`: inline sample/mock data and fake feedback buttons.
- `frontend/src/components/Hero.jsx` and `FinalCta.jsx`: Chrome/add-extension buttons have no implementation.

No general `TODO`, `FIXME`, or `HACK` matches were found in tracked source text. The exact match list above is the important placeholder set.

## 17. Appendix: files read and commands run

### Main files read

- `README.md`
- `docs/api-contract.md`
- `backend/package.json`
- `frontend/package.json`
- `frontend/src/main.jsx`
- `frontend/src/App.jsx`
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/services/api.js`
- All frontend page and component source files
- All backend source `.js` files
- `ml-service/app/main.py`
- `ml-service/tests/smoke_test.py`
- `ml-service/requirements.txt`
- `ml/requirements.txt`
- Both ML model cards
- Notebook JSON for `ml/01_cleaning_and_eda.ipynb`, `ml/Cleaned.ipynb`, and existence/size checks for zero-byte notebooks

### Commands run

- `git log --oneline -40`
- `git status --short`
- `git ls-files`
- `git check-ignore -v`
- `git grep` secret-pattern searches
- Directory and file listing/size commands
- `node --check` on every `.js` file under `backend/src`
- `npm run lint` inside `frontend`
- CSV row/column summary read
- Notebook JSON and saved-output summary reads
- Model size/date comparison
- Repository searches for TODO/placeholders, accessibility terms, API calls, deployment files and extension/crawler files

No git-changing command, package install, service start, build, external request or `.env` value read was performed.
