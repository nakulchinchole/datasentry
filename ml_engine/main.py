import io
import numpy as np
import pandas as pd

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.ensemble import IsolationForest

app = FastAPI(title="DataSentry ML Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 15 * 1024 * 1024
MAX_ROWS = 50000

# Initial demonstration setting.
# This is an expected anomaly fraction, not measured accuracy.
CONTAMINATION = 0.10


@app.get("/")
def home():
    return {
        "message": "DataSentry ML Engine is running",
        "model": "Isolation Forest",
        "status": "ready"
    }


@app.get("/health")
def health():
    return {"status": "healthy", "model": "IsolationForest"}


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):

    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Please upload a CSV file.")

    content = await file.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(413, "File exceeds the 15 MB limit.")

    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(400, f"Could not read CSV: {str(exc)}")

    if len(df) < 10:
        raise HTTPException(400, "At least 10 rows are required.")

    if len(df) > MAX_ROWS:
        raise HTTPException(400, "Maximum supported rows: 50,000.")

    if df.empty:
        raise HTTPException(400, "The CSV file is empty.")

    # Identify numeric features.
    numeric_columns = df.select_dtypes(
        include=[np.number]
    ).columns.tolist()

    usable_numeric = [
        col for col in numeric_columns
        if df[col].nunique(dropna=True) > 1
    ]

    # Only use categorical columns with limited unique values.
    # Exclude IDs, names, dates and other high-cardinality columns.
    categorical_columns = df.select_dtypes(
        include=["object", "category", "bool"]
    ).columns.tolist()

    usable_categorical = []

    for col in categorical_columns:
        unique_count = df[col].nunique(dropna=True)

        if 1 < unique_count <= min(15, max(2, int(len(df) * 0.3))):
            usable_categorical.append(col)

    feature_df = df[usable_numeric + usable_categorical].copy()

    if feature_df.empty:
        raise HTTPException(400, "No suitable ML features found.")

    # Numeric preprocessing.
    for col in usable_numeric:
        feature_df[col] = pd.to_numeric(
            feature_df[col], errors="coerce"
        )

        median = feature_df[col].median()

        feature_df[col] = feature_df[col].fillna(
            median if pd.notna(median) else 0
        )

    # Categorical preprocessing.
    for col in usable_categorical:
        feature_df[col] = (
            feature_df[col]
            .fillna("Missing")
            .astype(str)
            .str.strip()
            .str.lower()
        )

    # Convert categorical values to numerical features.
    features = pd.get_dummies(
        feature_df,
        columns=usable_categorical,
        dtype=float
    )

    if features.empty:
        raise HTTPException(400, "Could not prepare ML features.")

    # Train Isolation Forest.
    model = IsolationForest(
        n_estimators=200,
        contamination=CONTAMINATION,
        random_state=42,
        n_jobs=-1
    )

    predictions = model.fit_predict(features)

    decision_scores = model.decision_function(features)

    # Higher score means more anomalous.
    anomaly_scores = -decision_scores

    # Build results.
    results = df.copy()

    results["anomaly"] = [
        "Anomaly" if prediction == -1 else "Normal"
        for prediction in predictions
    ]

    results["anomaly_score"] = np.round(
        anomaly_scores, 6
    )

    explanations = []

    for index, row in df.iterrows():

        signals = []

        for col in usable_numeric:

            value = pd.to_numeric(
                row[col], errors="coerce"
            )

            if pd.isna(value):
                continue

            series = pd.to_numeric(
                df[col], errors="coerce"
            ).dropna()

            if len(series) < 4:
                continue

            q1 = series.quantile(0.25)
            q3 = series.quantile(0.75)
            iqr = q3 - q1

            if iqr > 0 and (
                value < q1 - 1.5 * iqr
                or value > q3 + 1.5 * iqr
            ):
                signals.append(
                    f"Statistically unusual value in {col}"
                )

        # Flag negative values in numeric columns.
        for col in usable_numeric:
            value = pd.to_numeric(
                row[col], errors="coerce"
            )

            if pd.notna(value) and value < 0:
                message = f"Negative value in {col}"

                if message not in signals:
                    signals.append(message)

        if not signals and predictions[index] == -1:
            signals.append(
                "Unusual combination of feature values detected by ML"
            )

        explanations.append(signals)

    results["explanation"] = explanations

    records = results.astype(object).where(
        pd.notna(results), None
    ).to_dict(orient="records")

    anomaly_count = int(np.sum(predictions == -1))

    return {
        "success": True,
        "filename": file.filename,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "features_used": features.shape[1],
        "numeric_features": usable_numeric,
        "categorical_features": usable_categorical,
        "excluded_columns": [
            col for col in df.columns
            if col not in usable_numeric + usable_categorical
        ],
        "anomaly_count": anomaly_count,
        "normal_count": len(df) - anomaly_count,
        "anomaly_percentage": round(
            anomaly_count / len(df) * 100, 2
        ),
        "contamination_setting": CONTAMINATION,
        "model": "Isolation Forest",
        "records": records
    }