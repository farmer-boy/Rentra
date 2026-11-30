# Rentra ML Service

This FastAPI service estimates a listing's rent with a scikit-learn
`GradientBoostingRegressor` pipeline. Its checked-in CSV is synthetic placeholder
data for Lahore only; replace it with verified real rental data before using
estimates for business decisions.

## Local setup

From the repository root:

```powershell
python -m pip install -r apps\ml-service\requirements.txt
pnpm ml:train
pnpm ml:dev
```

The API listens on `http://127.0.0.1:8001`.

## Training

```powershell
python apps\ml-service\scripts\generate_seed_data.py
python apps\ml-service\train.py
```

Training prints MAE and R2, then saves `apps/ml-service/model.joblib`.
`GET /health` reports whether a trained model file exists. `POST /predict`
accepts `city`, `area`, `bedrooms`, `bathrooms`, `size_marla`, `furnished`, and
an optional `listed_rent`. The badge is `Overpriced` above 115% of the estimate,
`Good deal` below 90%, and `Fair` otherwise. Without `listed_rent`, `badge` is
`null`. The confidence range uses the validation MAE as an approximate margin;
it is not a statistical guarantee.

## Docker

Train the model first so `model.joblib` is available in the build context:

```powershell
docker build -t rentra-ml-service apps\ml-service
docker run --rm -p 8001:8001 rentra-ml-service
```

Configure the backend with `ML_SERVICE_URL=http://127.0.0.1:8001` for local
development. When both services run in Docker, use the ML service's private
Compose/service hostname instead.
