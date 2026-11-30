from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "rents.csv"
MODEL_PATH = ROOT / "model.joblib"
CATEGORICAL_FEATURES = ["city", "area", "furnished"]
NUMERIC_FEATURES = ["bedrooms", "bathrooms", "size_marla"]
FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES


def main() -> None:
    rents = pd.read_csv(DATA_PATH, comment="#")
    features = rents[FEATURES].copy()
    features["furnished"] = features["furnished"].astype(str)
    target = rents["rent"]

    preprocessing = ColumnTransformer(
        transformers=[
            ("categorical", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
            ("numeric", "passthrough", NUMERIC_FEATURES),
        ]
    )
    model = Pipeline(
        steps=[
            ("preprocessing", preprocessing),
            ("regressor", GradientBoostingRegressor(random_state=2026)),
        ]
    )
    x_train, x_test, y_train, y_test = train_test_split(
        features, target, test_size=0.2, random_state=2026
    )
    model.fit(x_train, y_train)
    predictions = model.predict(x_test)
    mae = mean_absolute_error(y_test, predictions)
    r2 = r2_score(y_test, predictions)
    print(f"MAE: {mae:,.0f} PKR")
    print(f"R2: {r2:.3f}")

    joblib.dump({"model": model, "mae": float(mae), "r2": float(r2)}, MODEL_PATH)
    print(f"Saved trained model to {MODEL_PATH}")


if __name__ == "__main__":
    main()
