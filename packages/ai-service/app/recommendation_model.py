import math
import os
import secrets
import tempfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import joblib
import numpy as np
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


FEATURE_NAMES = (
    "query_city_match",
    "query_area_match",
    "query_property_type_match",
    "query_budget_match",
    "query_bedrooms_match",
    "city_match",
    "area_match",
    "property_type_match",
    "budget_match",
    "bedrooms_match",
    "furnishing_match",
    "favorite_similarity",
    "view_similarity",
    "booking_similarity",
    "is_favorited",
    "is_interested",
    "view_count",
)

MIN_EXAMPLES = 100
MIN_USERS = 10
MIN_CLASS_EXAMPLES = 25
MIN_BATCHES = 10
MAX_TRAINING_ROWS = 50_000
RANDOM_SEED = 2026
MODEL_PATH = Path(
    os.getenv(
        "RENTRA_RECOMMENDATION_MODEL_PATH",
        str(Path(__file__).resolve().parent.parent / "data" / "recommendation-model.joblib"),
    )
)

router = APIRouter(prefix="/recommendations", tags=["recommendation-ml"])
model_bundle: dict | None = None


class FeatureVector(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query_city_match: float = Field(ge=0, le=1)
    query_area_match: float = Field(ge=0, le=1)
    query_property_type_match: float = Field(ge=0, le=1)
    query_budget_match: float = Field(ge=0, le=1)
    query_bedrooms_match: float = Field(ge=0, le=1)
    city_match: float = Field(ge=0, le=1)
    area_match: float = Field(ge=0, le=1)
    property_type_match: float = Field(ge=0, le=1)
    budget_match: float = Field(ge=0, le=1)
    bedrooms_match: float = Field(ge=0, le=1)
    furnishing_match: float = Field(ge=0, le=1)
    favorite_similarity: float = Field(ge=0, le=1)
    view_similarity: float = Field(ge=0, le=1)
    booking_similarity: float = Field(ge=0, le=1)
    is_favorited: float = Field(ge=0, le=1)
    is_interested: float = Field(ge=0, le=1)
    view_count: float = Field(ge=0, le=5)


class TrainingExample(BaseModel):
    model_config = ConfigDict(extra="forbid")

    batch_id: str = Field(min_length=1, max_length=80)
    occurred_at: datetime
    features: FeatureVector
    label: Literal[0, 1]
    sample_weight: float = Field(gt=0, le=1)
    # Null means the event is useful as a weak training signal but is not a
    # verified relevance judgement for offline ranking metrics.
    relevance: Literal[0, 1] | None = None
    baseline_score: float | None = Field(default=None, ge=0, le=100)


class TrainingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    examples: list[TrainingExample] = Field(min_length=1, max_length=MAX_TRAINING_ROWS)
    unique_users: int = Field(ge=0)
    # Dataset creation date is recorded for reproducibility; identifiers are
    # intentionally never sent to this service.
    dataset_created_at: datetime


class RankingCandidate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    index: int = Field(ge=0, le=500)
    features: FeatureVector


class RankingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[RankingCandidate] = Field(min_length=1, max_length=100)


def _internal_auth(x_rentra_internal_token: str | None = Header(default=None)) -> None:
    expected = os.getenv("RENTRA_AI_INTERNAL_TOKEN", "")
    if not expected:
        raise HTTPException(status_code=503, detail="Internal recommendation service is not configured.")
    if not x_rentra_internal_token or not secrets.compare_digest(x_rentra_internal_token, expected):
        raise HTTPException(status_code=401, detail="Invalid internal service credentials.")


def _matrix(examples: list[TrainingExample]) -> np.ndarray:
    return np.asarray(
        [[getattr(row.features, name) for name in FEATURE_NAMES] for row in examples],
        dtype=float,
    )


def _ranking_metrics(examples: list[TrainingExample], scores: np.ndarray) -> dict:
    groups: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(examples):
        groups[row.batch_id].append(index)

    precision_values: list[float] = []
    recall_values: list[float] = []
    ndcg_values: list[float] = []
    baseline_precision_values: list[float] = []
    baseline_recall_values: list[float] = []
    baseline_ndcg_values: list[float] = []
    for indexes in groups.values():
        judged = [index for index in indexes if examples[index].relevance is not None]
        if not judged:
            continue
        top_indexes = sorted(indexes, key=lambda i: (scores[i], -i), reverse=True)[:5]
        top_judged = [index for index in top_indexes if examples[index].relevance is not None]
        positives = sum(examples[index].relevance == 1 for index in top_judged)
        if top_judged:
            precision_values.append(positives / len(top_judged))
        total_positives = sum(examples[index].relevance == 1 for index in judged)
        if total_positives:
            recall_values.append(positives / total_positives)

        def ndcg(ranked: list[int]) -> float:
            gains = [int(examples[index].relevance == 1) for index in ranked[:5]]
            dcg = sum(gain / math.log2(rank + 2) for rank, gain in enumerate(gains))
            ideal = sorted(
                (int(examples[index].relevance == 1) for index in judged), reverse=True
            )[:5]
            idcg = sum(gain / math.log2(rank + 2) for rank, gain in enumerate(ideal))
            return dcg / idcg if idcg else 0.0

        ndcg_values.append(ndcg(top_indexes))
        baseline = sorted(
            indexes,
            key=lambda i: (
                examples[i].baseline_score
                if examples[i].baseline_score is not None
                else -1.0,
                -i,
            ),
            reverse=True,
        )[:5]
        baseline_judged = [index for index in baseline if examples[index].relevance is not None]
        baseline_positive = sum(examples[index].relevance == 1 for index in baseline_judged)
        if baseline_judged:
            baseline_precision_values.append(baseline_positive / len(baseline_judged))
        if total_positives:
            baseline_recall_values.append(baseline_positive / total_positives)
        baseline_ndcg_values.append(ndcg(baseline))

    if not precision_values:
        return {
            "precisionAt5": None,
            "recallAt5": None,
            "ndcgAt5": None,
            "baselinePrecisionAt5": None,
            "baselineRecallAt5": None,
            "baselineNdcgAt5": None,
            "evaluatedBatches": 0,
        }
    return {
        "precisionAt5": round(float(np.mean(precision_values)), 4),
        "recallAt5": round(float(np.mean(recall_values)), 4) if recall_values else None,
        "ndcgAt5": round(float(np.mean(ndcg_values)), 4),
        "baselinePrecisionAt5": round(float(np.mean(baseline_precision_values)), 4),
        "baselineRecallAt5": round(float(np.mean(baseline_recall_values)), 4) if baseline_recall_values else None,
        "baselineNdcgAt5": round(float(np.mean(baseline_ndcg_values)), 4),
        "evaluatedBatches": len(precision_values),
    }


def train_model(request: TrainingRequest) -> dict:
    global model_bundle
    examples = request.examples
    positives = sum(row.label == 1 for row in examples)
    negatives = len(examples) - positives
    batch_dates: dict[str, datetime] = {}
    for row in examples:
        batch_dates[row.batch_id] = min(
            batch_dates.get(row.batch_id, row.occurred_at), row.occurred_at
        )

    counts = {
        "labelledExamples": len(examples),
        "positiveExamples": positives,
        "negativeExamples": negatives,
        "uniqueUsers": request.unique_users,
        "recommendationBatches": len(batch_dates),
    }
    minimums = {
        "labelledExamples": MIN_EXAMPLES,
        "uniqueUsers": MIN_USERS,
        "positiveExamples": MIN_CLASS_EXAMPLES,
        "negativeExamples": MIN_CLASS_EXAMPLES,
        "recommendationBatches": MIN_BATCHES,
    }
    if (
        len(examples) < MIN_EXAMPLES
        or request.unique_users < MIN_USERS
        or positives < MIN_CLASS_EXAMPLES
        or negatives < MIN_CLASS_EXAMPLES
        or len(batch_dates) < MIN_BATCHES
    ):
        return {
            "status": "INSUFFICIENT_DATA",
            "modelActive": _load_model() is not None,
            "counts": counts,
            "minimums": minimums,
            "missing": [key for key, required in minimums.items() if counts[key] < required],
            "notice": "No model was trained; the NestJS rule-based recommender remains the fallback.",
        }

    sorted_batches = sorted(batch_dates, key=lambda batch: (batch_dates[batch], batch))
    validation_batch_count = max(2, math.ceil(len(sorted_batches) * 0.2))
    validation_batches = set(sorted_batches[-validation_batch_count:])
    train_examples = [row for row in examples if row.batch_id not in validation_batches]
    validation_examples = [row for row in examples if row.batch_id in validation_batches]
    train_classes = Counter(row.label for row in train_examples)
    validation_labels = [row for row in validation_examples if row.relevance is not None]
    validation_classes = Counter(row.relevance for row in validation_labels)
    if (
        len(train_classes) < 2
        or len(validation_classes) < 2
        or min(validation_classes.values(), default=0) < 5
    ):
        return {
            "status": "INSUFFICIENT_EVALUATION_DATA",
            "modelActive": _load_model() is not None,
            "counts": counts,
            "minimums": minimums,
            "missing": ["time-held-out batches with at least 5 explicit judgements of each class"],
            "notice": "No model was trained because a reliable temporal holdout could not be evaluated.",
        }

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=1000, random_state=RANDOM_SEED),
    )
    model.fit(
        _matrix(train_examples),
        np.asarray([row.label for row in train_examples], dtype=int),
        logisticregression__sample_weight=np.asarray(
            [row.sample_weight for row in train_examples], dtype=float
        ),
    )
    validation_matrix = _matrix(validation_examples)
    validation_scores = model.predict_proba(validation_matrix)[:, 1]
    judged_positions = [
        index for index, row in enumerate(validation_examples) if row.relevance is not None
    ]
    judged_rows = [validation_examples[index] for index in judged_positions]
    judged_scores = validation_scores[judged_positions]
    labels = np.asarray([row.relevance for row in judged_rows], dtype=int)
    ranking = _ranking_metrics(validation_examples, validation_scores)
    metrics = {
        "rocAuc": round(float(roc_auc_score(labels, judged_scores)), 4),
        "averagePrecision": round(float(average_precision_score(labels, judged_scores)), 4),
        **ranking,
    }
    bundle = {
        "model": model,
        "feature_names": FEATURE_NAMES,
        "metrics": metrics,
        "counts": counts,
        "minimums": minimums,
        "trainingExamples": len(train_examples),
        "evaluationExamples": len(validation_examples),
        "datasetCreatedAt": request.dataset_created_at.isoformat(),
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "split": "chronological by complete recommendation batch; latest 20% of batches held out",
        "randomSeed": RANDOM_SEED,
        "algorithm": "StandardScaler + balanced LogisticRegression",
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            prefix="recommendation-model-",
            suffix=".tmp",
            dir=MODEL_PATH.parent,
            delete=False,
        ) as temporary:
            temp_path = Path(temporary.name)
        joblib.dump(bundle, temp_path)
        os.replace(temp_path, MODEL_PATH)
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)
    model_bundle = bundle
    return {
        "status": "TRAINED",
        "modelActive": True,
        "counts": counts,
        "trainingExamples": len(train_examples),
        "evaluationExamples": len(validation_examples),
        "metrics": metrics,
        "algorithm": bundle["algorithm"],
        "split": bundle["split"],
        "trainedAt": bundle["trainedAt"],
        "accuracyClaimed": False,
    }


def _load_model() -> dict | None:
    global model_bundle
    if model_bundle is not None:
        return model_bundle
    if not MODEL_PATH.is_file():
        return None
    try:
        loaded = joblib.load(MODEL_PATH)
    except (OSError, ValueError, EOFError, AttributeError):
        return None
    if not isinstance(loaded, dict) or "model" not in loaded:
        return None
    model_bundle = loaded
    return loaded


@router.get("/status", dependencies=[Depends(_internal_auth)])
def recommendation_model_status() -> dict:
    bundle = _load_model()
    if not bundle:
        return {
            "modelActive": False,
            "dataStatus": "INSUFFICIENT_DATA_OR_MODEL_NOT_TRAINED",
            "required": {
                "labelledExamples": MIN_EXAMPLES,
                "uniqueUsers": MIN_USERS,
                "positiveExamples": MIN_CLASS_EXAMPLES,
                "negativeExamples": MIN_CLASS_EXAMPLES,
                "recommendationBatches": MIN_BATCHES,
            },
            "accuracyClaimed": False,
        }
    return {
        "modelActive": True,
        "algorithm": bundle.get("algorithm"),
        "counts": bundle.get("counts"),
        "metrics": bundle.get("metrics"),
        "split": bundle.get("split"),
        "trainedAt": bundle.get("trainedAt"),
        "accuracyClaimed": False,
    }


@router.post("/train", dependencies=[Depends(_internal_auth)])
def train_recommendation_model(request: TrainingRequest) -> dict:
    return train_model(request)


@router.post("/rank", dependencies=[Depends(_internal_auth)])
def rank_recommendations(request: RankingRequest) -> dict:
    bundle = _load_model()
    if not bundle:
        raise HTTPException(status_code=503, detail="Recommendation ML model is inactive; use the rule-based fallback.")
    rows = list(request.items)
    features = np.asarray(
        [[getattr(row.features, name) for name in FEATURE_NAMES] for row in rows],
        dtype=float,
    )
    predictions = bundle["model"].predict_proba(features)[:, 1]
    items = [
        {"index": row.index, "relevanceScore": round(float(score), 6)}
        for row, score in zip(rows, predictions, strict=True)
    ]
    items.sort(key=lambda item: (-item["relevanceScore"], item["index"]))
    return {
        "items": items,
        "model": "LogisticRegression",
        "trainedAt": bundle.get("trainedAt"),
        "scoreSemantics": "Relative model ranking score from historical explicit outcomes; not a probability guarantee or ML accuracy.",
    }
