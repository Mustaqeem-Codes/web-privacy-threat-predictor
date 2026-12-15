import math
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_FILE = os.getenv("MODEL_FILE", "rf_all_v1.joblib")

bundle = joblib.load(MODEL_DIR / MODEL_FILE)
MODEL = bundle["model"]
COLUMNS = bundle["feature_columns"]
CLASS_NAMES = bundle["class_names"]
UNCERTAIN_BELOW = bundle["uncertain_below"]
MODEL_VERSION = bundle["model_version"]
EXPLAINER = shap.TreeExplainer(MODEL)

app = FastAPI(title="Privacy Threat ML Service")


class PredictRequest(BaseModel):
    features: dict[str, Any]


class ApiError(Exception):
    def __init__(self, status, code, message, details=None):
        self.status = status
        self.code = code
        self.message = message
        self.details = details or {}


def error_body(code, message, details=None):
    return {"error": {"code": code, "message": message, "details": details or {}}}


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return JSONResponse(status_code=exc.status, content=error_body(exc.code, exc.message, exc.details))


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content=error_body("VALIDATION_ERROR", "Request body must be JSON with a features object.",
                           {"errors": [e["msg"] for e in exc.errors()]}),
    )


def validate_features(raw):
    missing = [c for c in COLUMNS if c not in raw]
    invalid = {}
    values = {}
    for c in COLUMNS:
        if c not in raw:
            continue
        v = raw[c]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v < 0:
            invalid[c] = repr(v)
        else:
            values[c] = float(v)
    if missing or invalid:
        raise ApiError(422, "VALIDATION_ERROR",
                       "Features are missing or not valid non-negative numbers.",
                       {"missing": missing, "invalid": invalid})
    return values


@app.get("/health")
def health():
    return {"status": "ok", "modelVersion": MODEL_VERSION, "nFeatures": len(COLUMNS)}


@app.post("/predict")
def predict(req: PredictRequest):
    values = validate_features(req.features)
    X = pd.DataFrame([values])[COLUMNS]

    proba = MODEL.predict_proba(X)[0]
    k = int(np.argmax(proba))
    confidence = float(proba[k])

    sv = np.array(EXPLAINER.shap_values(X))
    if sv.shape[0] == len(CLASS_NAMES) and sv.shape[-1] != len(CLASS_NAMES):
        sv = np.transpose(sv, (1, 2, 0))
    contrib = sv[0, :, k]
    order = np.argsort(-np.abs(contrib))[:5]
    reasons = [
        {
            "feature": COLUMNS[i],
            "value": values[COLUMNS[i]],
            "impact": round(float(contrib[i]), 4),
            "direction": "supports_verdict" if contrib[i] > 0 else "opposes_verdict",
        }
        for i in order
    ]

    return {
        "verdict": CLASS_NAMES[k],
        "probabilities": {name: round(float(p), 4) for name, p in zip(CLASS_NAMES, proba)},
        "confidence": round(confidence, 4),
        "uncertain": confidence < UNCERTAIN_BELOW,
        "reasons": reasons,
        "modelVersion": MODEL_VERSION,
    }
