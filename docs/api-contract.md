# API Contract v0.3

This file is the single source of truth for how the extension, frontend, backend and ML service talk to each other. If code and this file disagree, fix one of them in the same pull request.

## 1. General rules

- All bodies are JSON. Field names are camelCase.
- Time values are ISO 8601 strings in UTC.
- Privacy: we only ever send and store the **hostname** (for example `example.com`). Never the full URL, the page content, or cookies.
- Protected backend routes need the header `Authorization: Bearer <jwt>`.
- Every error has the same shape and an HTTP status that matches the code:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable text", "details": {} } }
```

| code | HTTP | meaning |
|---|---|---|
| VALIDATION_ERROR | 422 | body is missing fields or has invalid values |
| UNAUTHORIZED | 401 | missing, invalid or expired token |
| NOT_FOUND | 404 | scan or resource does not exist |
| RATE_LIMITED | 429 | too many requests |
| ML_UNAVAILABLE | 502 | backend could not reach the ML service |
| INTERNAL_ERROR | 500 | anything else |

## 2. The verdict (used everywhere)

The model is a 3-class Random Forest. A prediction always has this shape:

```json
{
  "verdict": "safe | suspicious | threat",
  "probabilities": { "safe": 0.0584, "suspicious": 0.3910, "threat": 0.0250 },
  "confidence": 0.5841,
  "uncertain": true,
  "reasons": [
    { "feature": "net_unique_third", "value": 22, "impact": 0.2115, "direction": "supports_verdict" }
  ],
  "modelVersion": "rf-2026-12-v1-all"
}
```

Rules:

- `verdict` is the class with the highest probability.
- `confidence` is that highest probability.
- `uncertain` is `true` when `confidence < 0.60`. The UI must show "not sure" in that case and must not present the verdict as a firm answer.
- `reasons` are the top 5 SHAP contributions for the predicted class, sorted by size.
  - `supports_verdict`: this feature pushed towards the verdict.
  - `opposes_verdict`: this feature pushed against the verdict.
- Labels come from tracker-domain lists. A verdict means "contacts many known tracker domains", not "proven to steal data". The UI wording must reflect that.
- The LLM never changes the verdict. It only rewrites `reasons` in plain English.

## 3. ML service (internal, port 8000)

Only the backend calls this. The browser and the extension never call it directly.

### GET /health

Response 200:

```json
{ "status": "ok", "modelVersion": "rf-2026-12-v1-all", "nFeatures": 56 }
```

### POST /predict

Request:

```json
{ "features": { "net_unique_third": 22, "cookie_writes": 30 } }
```

- `features` must contain every feature the model uses (56 for the `all` model). The exact names are listed in `ml-service/models/rf_all_v1.json` under `feature_columns`. That file is the source of truth.
- Extra keys are ignored, so the extension may send all 60 crawler features.
- Every value must be a finite number that is 0 or more. Booleans, strings and null are rejected.

Response 200: the verdict object from section 2.

Response 422: the error shape from section 1, with
`details: { "missing": ["featureName"], "invalid": { "featureName": "-5" } }`.

Switching to the fallback model (46 features, no network counts) is done with the environment variable `MODEL_FILE=rf_no_net_v1.joblib` on the ML service. The contract does not change.

## 4. Backend API (Express, port 5000)

### POST /api/auth/register

Request: `{ "email": "a@b.com", "password": "min 8 chars" }`
Response 201: `{ "token": "<jwt>", "user": { "id": "...", "email": "a@b.com" } }`

### POST /api/auth/login

Request: `{ "email": "a@b.com", "password": "..." }`
Response 200: same as register. Wrong credentials give 401 `UNAUTHORIZED`.

### GET /api/auth/me (protected)

Response 200: `{ "user": { "id": "...", "email": "a@b.com" } }`

The `user` object has the same shape as the user returned by register and login.

### POST /api/scan (protected)

Request:

```json
{
  "hostname": "example.com",
  "features": { "net_unique_third": 22 },
  "extensionVersion": "0.1.0"
}
```

The backend sends `features` to the ML service, saves the result, and returns it.

Response 200:

```json
{
  "scanId": "665f...",
  "hostname": "example.com",
  "scannedAt": "2026-12-15T10:00:00Z",
  "verdict": "threat",
  "probabilities": { "safe": 0.0017, "suspicious": 0.0248, "threat": 0.9735 },
  "confidence": 0.9735,
  "uncertain": false,
  "reasons": [
    { "feature": "net_unique_third", "value": 22, "impact": 0.2115, "direction": "supports_verdict" }
  ],
  "modelVersion": "rf-2026-12-v1-all"
}
```

### POST /api/scan/guest

This guest trial endpoint uses the same ML prediction and explanation flow as
`POST /api/scan`, but does not create a `Scan` document. It is limited to 5
requests per minute per IP.

Request: the same body as `POST /api/scan`.

Response 200: the same prediction fields, plus `explanation` and
`"saved": false`. No saved-scan ID is returned.

### GET /api/history (protected)

Query: `limit` (default 20, max 100), `before` (optional ISO time, return scans older than this).
Response 200:

```json
{ "items": [ { "scanId": "...", "hostname": "example.com", "scannedAt": "...", "verdict": "safe", "confidence": 0.91, "uncertain": false } ], "nextBefore": "2026-12-14T09:00:00Z" }
```

`nextBefore` is `null` when there are no more items. The list holds only the summary fields. Use GET /api/scan/:scanId for the full result.

`GET /api/scans` is a protected alias for this history endpoint.

### GET /api/scan/:scanId (protected)

Response 200: the same object as the POST /api/scan response. A scan that belongs to another user gives 404.

### POST /api/explain (protected)

Request: `{ "scanId": "665f..." }`
The backend gives the LLM only the verdict and the `reasons` list. It never sends the hostname, the URL or the raw page data. This route is limited to 10 requests per minute per user.

Response 200:

```json
{
  "scanId": "665f...",
  "explanation": "Plain English text.",
  "generatedBy": "gemini",
  "cached": false
}
```

`generatedBy` is `"gemini"` when the LLM generated the explanation and `"template"` when the fallback was used. `cached` is `true` when a previously saved Gemini explanation was returned, and `false` for a newly generated response.

Only Gemini explanations are cached on the scan. If Gemini is unavailable, the backend returns a 200 response with a fixed template explanation built from the verdict and reasons, marked `"generatedBy": "template"`; template responses are not cached, so a later request can try Gemini again.

### POST /api/feedback (protected)

Request: `{ "scanId": "665f...", "agree": false, "comment": "optional, max 500 chars" }`
Response 201: `{ "ok": true }`

Feedback is saved for later review. It is never used to retrain the model automatically.

## 5. Versioning

- Any breaking change to a request or response bumps this file's version (v0.3, v0.4 and so on) and is announced to the team.
- Adding a new optional field is not breaking.
