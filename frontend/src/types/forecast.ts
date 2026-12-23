export interface DatasetRow {
  month: string;
  label: string;
  year: number;
  rainfall: number;
  cayenne: number;
  redChili: number;
  rainyDays: number;
  inflation: number;
}

export interface TestResultRow {
  bulan: string;
  aktual: number;
  prediksi: number;
  selisih: number;
  ape: number;
}

export interface FeatureImportance {
  key: string;
  label: string;
  importance: number;
}

export interface OverviewResponse {
  summary: {
    totalMonths: number;
    avgRedChili: number;
    lastMonthLabel: string;
    lastRedChili: number;
    maxRedChili: number;
    maxMonthLabel: string;
    minRedChili: number;
    minMonthLabel: string;
  };
  bestParams: {
    max_depth: number | null;
    max_features: string | number;
    min_samples_leaf: number;
    n_estimators: number;
  };
  metrics2023: {
    MAE: number;
    RMSE: number;
    MAPE: number;
    R2: number;
  };
  defaultInput: PredictRequest;
  featureImportances: FeatureImportance[];
  testResults2023: TestResultRow[];
  dataset: DatasetRow[];
}

export interface PredictRequest {
  Rainfall_t1: number;
  Cayenne_t1: number;
  RedChili_t1: number;
  RainyDays_t1: number;
  Inflation_t1: number;
  Bulan_t: number;
}

export interface PredictResponse {
  targetMonth: number;
  targetMonthName: string;
  prediction: number;
  prevPrice: number;
  diffRp: number;
  diffPct: number;
  trend: "up" | "down" | "flat";
  recommendation: string;
  treeMin: number;
  treeMax: number;
  treeStd: number;
  treeCount: number;
  histogram: { range: string; count: number }[];
}

export interface BatchPredictRow extends PredictRequest {
  targetMonthName: string;
  prediction: number;
  diffRp: number;
  diffPct: number;
  trend: "up" | "down" | "flat";
}

export interface BatchPredictResponse {
  count: number;
  results: BatchPredictRow[];
}
