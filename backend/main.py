import warnings
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "model_rf_cabai.joblib"

NAMA_BULAN = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember",
}

FEATURE_LABELS = {
    "Rainfall_t1": "Curah Hujan (t-1)",
    "Cayenne_t1": "Harga Cabai Rawit (t-1)",
    "RedChili_t1": "Harga Cabai Merah (t-1)",
    "RainyDays_t1": "Jumlah Hari Hujan (t-1)",
    "Inflation_t1": "Inflasi (t-1)",
    "Bulan_t": "Bulan Target (t)",
}

app = FastAPI(
    title="API Peramalan Harga Cabai Merah (Random Forest)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def load_model_bundle() -> dict[str, Any]:
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model file not found: {MODEL_PATH}")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return joblib.load(MODEL_PATH)


BUNDLE = load_model_bundle()


class PredictRequest(BaseModel):
    Rainfall_t1: float = Field(..., ge=0)
    Cayenne_t1: float = Field(..., ge=0)
    RedChili_t1: float = Field(..., ge=0)
    RainyDays_t1: int = Field(..., ge=0, le=31)
    Inflation_t1: float
    Bulan_t: int = Field(..., ge=1, le=12)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    df_raw: pd.DataFrame = BUNDLE["dataset_raw"].copy()
    df_raw["Month"] = pd.to_datetime(df_raw["Month"])
    df_raw = df_raw.sort_values("Month").reset_index(drop=True)

    eval_model = BUNDLE["eval_model"]
    feature_cols = BUNDLE["feature_cols"]
    test_results = BUNDLE["test_results_2023"].copy()

    avg_red = float(df_raw["Red Chili Price (Rp)"].mean())
    max_idx = int(df_raw["Red Chili Price (Rp)"].idxmax())
    min_idx = int(df_raw["Red Chili Price (Rp)"].idxmin())
    last_row = df_raw.iloc[-1]

    dataset_records = [
        {
            "month": row["Month"].strftime("%Y-%m"),
            "label": row["Month"].strftime("%b %Y"),
            "year": int(row["Month"].year),
            "rainfall": float(row["Rainfall (mm)"]),
            "cayenne": int(row["Cayenne Price (Rp)"]),
            "redChili": int(row["Red Chili Price (Rp)"]),
            "rainyDays": int(row["Number of Rainy Days"]),
            "inflation": float(row["Inflation"]),
        }
        for _, row in df_raw.iterrows()
    ]

    test_records = [
        {
            "bulan": str(row["Bulan"]),
            "aktual": float(row["Aktual (Rp)"]),
            "prediksi": float(row["Prediksi (Rp)"]),
            "selisih": float(row["Selisih Absolut (Rp)"]),
            "ape": float(row["APE (%)"]),
        }
        for _, row in test_results.iterrows()
    ]

    importances = sorted(
        [
            {
                "key": col,
                "label": FEATURE_LABELS.get(col, col),
                "importance": float(imp),
            }
            for col, imp in zip(feature_cols, eval_model.feature_importances_)
        ],
        key=lambda item: item["importance"],
        reverse=True,
    )

    return {
        "summary": {
            "totalMonths": len(df_raw),
            "avgRedChili": round(avg_red, 0),
            "lastMonthLabel": last_row["Month"].strftime("%b %Y"),
            "lastRedChili": int(last_row["Red Chili Price (Rp)"]),
            "maxRedChili": int(df_raw.loc[max_idx, "Red Chili Price (Rp)"]),
            "maxMonthLabel": df_raw.loc[max_idx, "Month"].strftime("%b %Y"),
            "minRedChili": int(df_raw.loc[min_idx, "Red Chili Price (Rp)"]),
            "minMonthLabel": df_raw.loc[min_idx, "Month"].strftime("%b %Y"),
        },
        "bestParams": BUNDLE["best_params"],
        "metrics2023": BUNDLE["metrics_2023"],
        "defaultInput": BUNDLE["default_input_des_2023"],
        "featureImportances": importances,
        "testResults2023": test_records,
        "dataset": dataset_records,
    }


class BatchPredictRequest(BaseModel):
    rows: list[PredictRequest] = Field(..., min_length=1, max_length=500)


@app.post("/api/predict-batch")
def predict_batch(payload: BatchPredictRequest) -> dict[str, Any]:
    final_model = BUNDLE["model"]
    feature_cols = BUNDLE["feature_cols"]

    try:
        records = [item.model_dump() for item in payload.rows]
        input_df = pd.DataFrame(records)[feature_cols]
        preds = final_model.predict(input_df)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    results = []
    for item, pred_raw in zip(payload.rows, preds):
        pred = round(float(pred_raw), 0)
        prev = round(float(item.RedChili_t1), 0)
        diff_rp = round(pred - prev, 0)
        diff_pct = round((diff_rp / prev * 100), 2) if prev > 0 else 0.0
        trend = "up" if diff_pct > 3 else "down" if diff_pct < -3 else "flat"
        results.append(
            {
                **item.model_dump(),
                "targetMonthName": NAMA_BULAN[item.Bulan_t],
                "prediction": pred,
                "diffRp": diff_rp,
                "diffPct": diff_pct,
                "trend": trend,
            }
        )

    return {"count": len(results), "results": results}


@app.post("/api/predict")
def predict(payload: PredictRequest) -> dict[str, Any]:
    final_model = BUNDLE["model"]
    feature_cols = BUNDLE["feature_cols"]

    try:
        input_df = pd.DataFrame([payload.model_dump()])[feature_cols]
        pred = float(final_model.predict(input_df)[0])
        tree_preds = np.array(
            [tree.predict(input_df.values)[0] for tree in final_model.estimators_]
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    prev_price = payload.RedChili_t1
    diff_rp = pred - prev_price
    diff_pct = (diff_rp / prev_price * 100) if prev_price > 0 else 0.0

    if diff_pct > 3:
        trend = "up"
        recommendation = (
            "Harga diprediksi naik cukup signifikan. Sebaiknya amankan stok dan pantau pasokan lebih awal."
        )
    elif diff_pct < -3:
        trend = "down"
        recommendation = (
            "Harga diprediksi melandai dibanding bulan ini; tekanan pasokan cenderung lebih ringan."
        )
    else:
        trend = "flat"
        recommendation = (
            "Pergerakan harga diprediksi berada pada kisaran stabil dibanding bulan sebelumnya."
        )

    counts, edges = np.histogram(tree_preds, bins=12)
    histogram = [
        {
            "range": f"Rp {int(edges[i] / 1000)}k–{int(edges[i + 1] / 1000)}k",
            "count": int(counts[i]),
        }
        for i in range(len(counts))
    ]

    return {
        "targetMonth": payload.Bulan_t,
        "targetMonthName": NAMA_BULAN[payload.Bulan_t],
        "prediction": round(pred, 0),
        "prevPrice": round(prev_price, 0),
        "diffRp": round(diff_rp, 0),
        "diffPct": round(diff_pct, 2),
        "trend": trend,
        "recommendation": recommendation,
        "treeMin": round(float(tree_preds.min()), 0),
        "treeMax": round(float(tree_preds.max()), 0),
        "treeStd": round(float(tree_preds.std()), 0),
        "treeCount": len(tree_preds),
        "histogram": histogram,
    }
