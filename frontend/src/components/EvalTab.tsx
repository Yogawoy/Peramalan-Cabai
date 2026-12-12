"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { KpiCard } from "./KpiCard";
import { downloadCsv, formatPct, formatRp, formatRpCompact } from "@/lib/format";
import type { OverviewResponse } from "@/types/forecast";

export function EvalTab({ data }: { data: OverviewResponse }) {
  const { metrics2023, bestParams, testResults2023, featureImportances } = data;

  const importanceChartData = [...featureImportances]
    .reverse()
    .map((item) => ({
      ...item,
      pct: Number((item.importance * 100).toFixed(1)),
    }));

  const handleExport = () => {
    downloadCsv(
      "evaluasi_rf_2023.csv",
      ["Bulan", "Aktual (Rp)", "Prediksi (Rp)", "Selisih Absolut (Rp)", "APE (%)"],
      testResults2023.map((r) => [r.bulan, r.aktual, r.prediksi, r.selisih, r.ape])
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-4">
        <p className="text-xs font-semibold tracking-wider text-[#E14D3B] uppercase">
          Validasi &amp; Akurasi
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
          Evaluasi Model Random Forest (Data Uji 2023)
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          Skema pemisahan data kronologis: Train 2016–2022 (83 bulan) dan Test 2023 (12 bulan).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="MAE (Rata-rata Error)" value={formatRp(metrics2023.MAE)} />
        <KpiCard label="RMSE" value={formatRp(metrics2023.RMSE)} />
        <KpiCard label="MAPE (Persentase Error)" value={formatPct(metrics2023.MAPE)} hint="Sangat akurat (<10%)" />
        <KpiCard label="R² Score" value={metrics2023.R2.toFixed(4)} />
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] px-5 py-3.5 text-sm leading-relaxed text-[#334155]">
        <strong>Cara Membaca Metrik:</strong> Nilai <strong>MAPE {formatPct(metrics2023.MAPE)}</strong>{" "}
        berarti rata-rata kesalahan prediksi hanya sekitar <strong>{formatRp(metrics2023.MAE)}/kg</strong>{" "}
        (kategori sangat akurat karena di bawah 10%), dengan <strong>R² bernilai positif ({metrics2023.R2.toFixed(4)})</strong>{" "}
        pada uji 2023 menggunakan 6 fitur khusus cabai, cuaca, dan inflasi.
        <p className="mt-1 font-mono text-xs text-[#64748B]">
          Parameter terbaik: n_estimators={bestParams.n_estimators}, max_depth={String(bestParams.max_depth)},
          max_features={String(bestParams.max_features)}, min_samples_leaf={bestParams.min_samples_leaf}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-3">
          <h3 className="mb-3 text-base font-semibold text-[#0F172A]">
            Aktual vs Prediksi (Jan – Des 2023)
          </h3>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={testResults2023} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} />
                <YAxis
                  domain={[
                    (min: number) => Math.floor((min - 2000) / 1000) * 1000,
                    (max: number) => Math.ceil((max + 2000) / 1000) * 1000,
                  ]}
                  tickCount={5}
                  tickFormatter={formatRpCompact}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(val, name) => [formatRp(Number(val)), String(name)]}
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="aktual"
                  name="Harga Aktual"
                  stroke="#0F172A"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="prediksi"
                  name="Prediksi Random Forest"
                  stroke="#E14D3B"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h3 className="mb-3 text-base font-semibold text-[#0F172A]">
            Faktor Paling Berpengaruh
          </h3>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={importanceChartData}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                <XAxis
                  type="number"
                  unit="%"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tick={{ fontSize: 11, fill: "#0F172A" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(val) => [`${val}%`, "Bobot Pengaruh"]}
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="pct" fill="#E14D3B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#0F172A]">Tabel Detail Hasil Uji 2023</h3>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
                <th className="py-2.5 pr-4">Bulan</th>
                <th className="py-2.5 px-4 text-right">Harga Aktual</th>
                <th className="py-2.5 px-4 text-right">Prediksi RF</th>
                <th className="py-2.5 px-4 text-right">Selisih Absolut</th>
                <th className="py-2.5 pl-4 text-right">APE (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] font-mono tabular-nums">
              {testResults2023.map((row) => (
                <tr key={row.bulan} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 pr-4 font-sans font-medium text-[#0F172A]">{row.bulan}</td>
                  <td className="py-2.5 px-4 text-right">{formatRp(row.aktual)}</td>
                  <td className="py-2.5 px-4 text-right">{formatRp(row.prediksi)}</td>
                  <td className="py-2.5 px-4 text-right text-[#475569]">{formatRp(row.selisih)}</td>
                  <td className="py-2.5 pl-4 text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.ape <= 5
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : row.ape <= 10
                            ? "bg-[#FEF3C7] text-[#D97706]"
                            : "bg-[#FEF2F0] text-[#C83D2D]"
                      }`}
                    >
                      {formatPct(row.ape)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
