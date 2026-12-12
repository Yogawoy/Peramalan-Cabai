from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV, TimeSeriesSplit

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "Dataset Cabe.xlsx"
MODEL_OUT_PATH = BASE_DIR / "model_rf_cabai.joblib"


def main() -> None:
    """Melatih ulang Random Forest fokus pada data Cabai Merah & Cabai Rawit (6 fitur)."""
    df = pd.read_excel(DATA_PATH).dropna(axis=1, how="all")
    df.columns = [" ".join(str(c).split()) for c in df.columns]
    df["Month"] = pd.to_datetime(df["Month"])
    df = df.sort_values("Month").reset_index(drop=True)

    # Fokus hanya kolom Cabai Merah, Cabai Rawit, Cuaca, dan Inflasi
    df = df[
        [
            "Month",
            "Rainfall (mm)",
            "Cayenne Price (Rp)",
            "Red Chili Price (Rp)",
            "Number of Rainy Days",
            "Inflation",
        ]
    ].copy()

    df_model = (
        pd.DataFrame(
            {
                "Month": df["Month"],
                "Rainfall_t1": df["Rainfall (mm)"].shift(1),
                "Cayenne_t1": df["Cayenne Price (Rp)"].shift(1),
                "RedChili_t1": df["Red Chili Price (Rp)"].shift(1),
                "RainyDays_t1": df["Number of Rainy Days"].shift(1),
                "Inflation_t1": df["Inflation"].shift(1),
                "Bulan_t": df["Month"].dt.month,
                "Target_RedChili_t": df["Red Chili Price (Rp)"],
            }
        )
        .dropna()
        .reset_index(drop=True)
    )

    feature_cols = [
        "Rainfall_t1",
        "Cayenne_t1",
        "RedChili_t1",
        "RainyDays_t1",
        "Inflation_t1",
        "Bulan_t",
    ]
    target_col = "Target_RedChili_t"

    train_df = df_model[df_model["Month"].dt.year <= 2022].copy()
    test_df = df_model[df_model["Month"].dt.year == 2023].copy()

    X_train, y_train = train_df[feature_cols], train_df[target_col]
    X_test, y_test = test_df[feature_cols], test_df[target_col]

    tscv = TimeSeriesSplit(n_splits=4)
    param_grid = {
        "n_estimators": [100, 200, 300],
        "max_depth": [4, 6, 8, None],
        "min_samples_leaf": [1, 2, 3],
        "max_features": ["sqrt", 1.0],
    }

    grid = GridSearchCV(
        estimator=RandomForestRegressor(random_state=42),
        param_grid=param_grid,
        cv=tscv,
        scoring="neg_mean_absolute_error",
        n_jobs=-1,
    )
    grid.fit(X_train, y_train)

    best_params = grid.best_params_
    model_eval = grid.best_estimator_
    y_pred = model_eval.predict(X_test)

    mae = float(mean_absolute_error(y_test, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
    mape = float(np.mean(np.abs((y_test - y_pred) / y_test)) * 100)
    r2 = float(r2_score(y_test, y_pred))

    hasil_test = pd.DataFrame(
        {
            "Bulan": test_df["Month"].dt.strftime("%Y-%m"),
            "Aktual (Rp)": y_test.values,
            "Prediksi (Rp)": np.round(y_pred, 2),
            "Selisih Absolut (Rp)": np.round(np.abs(y_test.values - y_pred), 2),
            "APE (%)": np.round(np.abs((y_test.values - y_pred) / y_test.values) * 100, 2),
        }
    )

    final_model = RandomForestRegressor(**best_params, random_state=42)
    final_model.fit(df_model[feature_cols], df_model[target_col])

    last_row = df.iloc[-1]
    default_input = {
        "Rainfall_t1": float(last_row["Rainfall (mm)"]),
        "Cayenne_t1": float(last_row["Cayenne Price (Rp)"]),
        "RedChili_t1": float(last_row["Red Chili Price (Rp)"]),
        "RainyDays_t1": float(last_row["Number of Rainy Days"]),
        "Inflation_t1": float(last_row["Inflation"]),
        "Bulan_t": 1,
    }

    bundle = {
        "model": final_model,
        "eval_model": model_eval,
        "feature_cols": feature_cols,
        "target_col": "Red Chili Price (Rp)",
        "best_params": best_params,
        "metrics_2023": {
            "MAE": mae,
            "RMSE": rmse,
            "MAPE": mape,
            "R2": r2,
        },
        "test_results_2023": hasil_test,
        "default_input_des_2023": default_input,
        "dataset_raw": df,
    }

    joblib.dump(bundle, MODEL_OUT_PATH)
    print("Model cabai berhasil disimpan:", MODEL_OUT_PATH)
    print("Best params:", best_params)
    print(f"MAE: {mae:.2f} | RMSE: {rmse:.2f} | MAPE: {mape:.2f}% | R2: {r2:.4f}")


if __name__ == "__main__":
    main()
