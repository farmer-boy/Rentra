from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


MODEL_PATH = Path(__file__).resolve().parent / "model.joblib"
app = FastAPI(title="Rentra Fair Rent Estimator", version="1.0.0")
model_bundle: dict | None = None


class RentPredictionInput(BaseModel):
    city: str = Field(min_length=2, max_length=100)
    area: str = Field(min_length=2, max_length=100)
    bedrooms: int = Field(ge=0, le=30)
    bathrooms: int = Field(ge=0, le=30)
    size_marla: float = Field(gt=0, le=1000)
    furnished: bool
    listed_rent: int | None = Field(default=None, gt=0)


def price_badge(listed_rent: int | None, fair_rent: int) -> Literal["Fair", "Overpriced", "Good deal"] | None:
    if listed_rent is None:
        return None
    if listed_rent * 100 > fair_rent * 115:
        return "Overpriced"
    if listed_rent * 10 < fair_rent * 9:
        return "Good deal"
    return "Fair"


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "modelLoaded": MODEL_PATH.is_file(),
        "dataNotice": "Model uses placeholder synthetic rents; replace with verified real data.",
    }


@app.post("/predict")
def predict_rent(payload: RentPredictionInput) -> dict:
    global model_bundle
    if model_bundle is None:
        if not MODEL_PATH.is_file():
            raise HTTPException(
                status_code=503,
                detail="Trained rent model is unavailable. Run train.py first.",
            )
        try:
            model_bundle = joblib.load(MODEL_PATH)
        except (OSError, ValueError, EOFError) as error:
            raise HTTPException(status_code=503, detail="Trained rent model could not be loaded.") from error

    model = model_bundle["model"]
    row = pd.DataFrame(
        [
            {
                "city": payload.city,
                "area": payload.area,
                "furnished": str(payload.furnished),
                "bedrooms": payload.bedrooms,
                "bathrooms": payload.bathrooms,
                "size_marla": payload.size_marla,
            }
        ]
    )
    fair_rent = max(1, round(float(model.predict(row)[0])))
    margin = max(1000, round(float(model_bundle["mae"])))
    lower_bound = max(1, fair_rent - margin)
    upper_bound = fair_rent + margin
    return {
        "fair_rent": fair_rent,
        "badge": price_badge(payload.listed_rent, fair_rent),
        "confidence_range": {"lower": lower_bound, "upper": upper_bound},
        "notice": "Estimate is based on placeholder synthetic training data, not verified market evidence.",
    }
