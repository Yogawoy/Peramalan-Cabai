"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { downloadCsv, formatPct, formatRp, formatRpCompact } from "@/lib/format";
import type { BatchPredictResponse, BatchPredictRow, PredictRequest } from "@/types/forecast";

const REQUIRED_COLS: (keyof PredictRequest)[] = [
  "Rainfall_t1",
  "Cayenne_t1",
  "RedChili_t1",
  "RainyDays_t1",
  "Inflation_t1",
  "Bulan_t",
];

const DISPLAY_COLS: string[] = [
  "Rainfall (t-1)",
  "Cayenne (t-1)",
  "RedChili (t-1)",
  "RainyDays (t-1)",
  "Inflation (t-1)",
  "Bulan (t)",
];

const HEADER_ALIASES: Record<string, keyof PredictRequest> = {
  Rainfall_t1: "Rainfall_t1",
  "Rainfall (t-1)": "Rainfall_t1",
  "Rainfall_t-1": "Rainfall_t1",
  "Curah Hujan (t-1)": "Rainfall_t1",
  Cayenne_t1: "Cayenne_t1",
  "Cayenne (t-1)": "Cayenne_t1",
  "Cayenne_t-1": "Cayenne_t1",
  "Cabai Rawit (t-1)": "Cayenne_t1",
  RedChili_t1: "RedChili_t1",
  "RedChili (t-1)": "RedChili_t1",
  "RedChili_t-1": "RedChili_t1",
  "Cabai Merah (t-1)": "RedChili_t1",
  RainyDays_t1: "RainyDays_t1",
  "RainyDays (t-1)": "RainyDays_t1",
  "RainyDays_t-1": "RainyDays_t1",
  "Hari Hujan (t-1)": "RainyDays_t1",
  Inflation_t1: "Inflation_t1",
  "Inflation (t-1)": "Inflation_t1",
  "Inflation_t-1": "Inflation_t1",
  "Inflasi (t-1)": "Inflation_t1",
  Bulan_t: "Bulan_t",
  "Bulan (t)": "Bulan_t",
  "Bulan Target (t)": "Bulan_t",
};

const SAMPLE_ROWS: PredictRequest[] = [
  { Rainfall_t1: 322.0, Cayenne_t1: 57845, RedChili_t1: 41250, RainyDays_t1: 24, Inflation_t1: 1.74, Bulan_t: 1 },
  { Rainfall_t1: 237.6, Cayenne_t1: 67284, RedChili_t1: 45818, RainyDays_t1: 16, Inflation_t1: 0.77, Bulan_t: 2 },
  { Rainfall_t1: 162.3, Cayenne_t1: 72229, RedChili_t1: 46099, RainyDays_t1: 13, Inflation_t1: 1.0, Bulan_t: 3 },
];

function parseCsvRows(text: string): { rows: PredictRequest[]; error?: string } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], error: "File CSV harus memiliki header dan minimal 1 baris data." };
  }

  const delimiter = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const rawHeaders = lines[0].split(delimiter).map((h) => h.trim().replace(/^"|"$/g, ""));
  const headers = rawHeaders.map((h) => HEADER_ALIASES[h] ?? h);
  const missing = REQUIRED_COLS.filter((col, idx) => !headers.includes(col) && Boolean(DISPLAY_COLS[idx]));

  if (missing.length > 0) {
    const missingDisplay = missing.map((col) => DISPLAY_COLS[REQUIRED_COLS.indexOf(col)] ?? col);
    return {
      rows: [],
      error: `Kolom berikut belum ditemukan di CSV: ${missingDisplay.join(", ")}`,
    };
  }

  const colIndex = Object.fromEntries(headers.map((h, idx) => [h, idx]));
  const parsedRows: PredictRequest[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ""));
    const getNum = (col: keyof PredictRequest) => {
      const raw = (cells[colIndex[col]] ?? "").replace(",", ".");
      return Number(raw);
    };

    const row: PredictRequest = {
      Rainfall_t1: getNum("Rainfall_t1"),
      Cayenne_t1: getNum("Cayenne_t1"),
      RedChili_t1: getNum("RedChili_t1"),
      RainyDays_t1: Math.round(getNum("RainyDays_t1")),
      Inflation_t1: getNum("Inflation_t1"),
      Bulan_t: Math.round(getNum("Bulan_t")),
    };

    const hasNaN = Object.values(row).some((v) => Number.isNaN(v));
    if (hasNaN || row.Bulan_t < 1 || row.Bulan_t > 12 || row.RainyDays_t1 < 0 || row.RainyDays_t1 > 31) {
      return {
        rows: [],
        error: `Data tidak valid pada baris ke-${i + 1}. Pastikan angka benar, Bulan_t (1–12), dan Hari Hujan (0–31).`,
      };
    }
    parsedRows.push(row);
  }

  return { rows: parsedRows };
}

export function CsvBatchSection() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [results, setResults] = useState<BatchPredictRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownloadSample = () => {
    downloadCsv(
      "prediksi_jan_mar.csv",
      DISPLAY_COLS,
      SAMPLE_ROWS.map((r) => REQUIRED_COLS.map((c) => r[c]))
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    setLoading(true);

    try {
      const content = await file.text();
      const parsed = parseCsvRows(content);
      if (parsed.error) {
        setResults(null);
        setError(parsed.error);
        return;
      }

      const res = await fetch("/api/predict-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsed.rows }),
      });
      if (!res.ok) {
        throw new Error("Gagal memproses prediksi massal di server.");
      }
      const data: BatchPredictResponse = await res.json();
      setResults(data.results);
    } catch (err) {
      setResults(null);
      setError(err instanceof Error ? err.message : "Gagal membaca file CSV.");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const handleDownloadResults = () => {
    if (!results) return;
    downloadCsv(
      "hasil_prediksi_cabai.csv",
      [...DISPLAY_COLS, "Bulan_Target_Nama", "Prediksi_Cabai_Merah (Rp)", "Selisih (Rp)", "Perubahan (%)"],
      results.map((r) => [
        r.Rainfall_t1,
        r.Cayenne_t1,
        r.RedChili_t1,
        r.RainyDays_t1,
        r.Inflation_t1,
        r.Bulan_t,
        r.targetMonthName,
        r.prediction,
        r.diffRp,
        r.diffPct,
      ])
    );
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
      <div className="flex flex-col gap-3 border-b border-[#F1F5F9] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
            <FileSpreadsheet className="h-4.5 w-4.5 text-[#E14D3B]" />
            Prediksi Banyak Sekaligus (Upload CSV)
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Unggah file <code className="font-mono text-[#0F172A]">.csv</code> dengan kolom:{" "}
            <span className="font-mono text-[#334155]">{DISPLAY_COLS.join(", ")}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F1F5F9]"
          >
            <Download className="h-3.5 w-3.5" />
            Download Contoh CSV
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B]">
            <Upload className="h-3.5 w-3.5" />
            {loading ? "Memproses..." : "Upload File CSV"}
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
          </label>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {results && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#475569]">
              File <strong className="text-[#0F172A]">{fileName}</strong> ·{" "}
              <strong className="text-[#059669]">{results.length} baris</strong> berhasil diprediksi
            </p>
            <button
              type="button"
              onClick={handleDownloadResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Download className="h-3.5 w-3.5" />
              Download Hasil (CSV)
            </button>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4">
            <p className="mb-2 text-xs font-semibold text-[#475569]">
              Grafik Perbandingan Cabai Merah (t-1) vs Prediksi (t)
            </p>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={results.map((r, idx) => ({
                    label: `#${idx + 1} ${r.targetMonthName.slice(0, 3)}`,
                    aktual: r.RedChili_t1,
                    prediksi: r.prediction,
                  }))}
                  margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} />
                  <YAxis
                    domain={[
                      (min: number) => Math.max(0, Math.floor((min - 3000) / 5000) * 5000),
                      (max: number) => Math.ceil((max + 3000) / 5000) * 5000,
                    ]}
                    tickCount={5}
                    tickFormatter={formatRpCompact}
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatRp(Number(val)),
                      name === "aktual" ? "Cabai Merah (t-1)" : "Prediksi (t)",
                    ]}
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
                    name="Cabai Merah (t-1)"
                    stroke="#475569"
                    strokeWidth={2.3}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="prediksi"
                    name="Prediksi (t)"
                    stroke="#E14D3B"
                    strokeWidth={2.8}
                    strokeDasharray="5 4"
                    dot={{ r: 4.5, fill: "#E14D3B" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase">
                  <th className="py-2.5 pl-3 pr-2">#</th>
                  <th className="py-2.5 px-2">Target</th>
                  <th className="py-2.5 px-2 text-right">Cabai Merah (t-1)</th>
                  <th className="py-2.5 px-2 text-right">Cabai Rawit (t-1)</th>
                  <th className="py-2.5 px-2 text-right">Hujan / Hari</th>
                  <th className="py-2.5 px-2 text-right">Prediksi (t)</th>
                  <th className="py-2.5 pl-2 pr-3 text-right">Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] font-mono text-[13px] tabular-nums">
                {results.map((r, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 pl-3 pr-2 text-xs text-[#64748B]">{idx + 1}</td>
                    <td className="py-2.5 px-2 font-sans font-semibold text-[#0F172A]">
                      {r.targetMonthName}
                    </td>
                    <td className="py-2.5 px-2 text-right">{formatRp(r.RedChili_t1)}</td>
                    <td className="py-2.5 px-2 text-right text-[#475569]">
                      {formatRp(r.Cayenne_t1)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-[#475569]">
                      {r.Rainfall_t1}mm / {r.RainyDays_t1}hr
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-[#E14D3B]">
                      {formatRp(r.prediction)}
                    </td>
                    <td className="py-2.5 pl-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          r.trend === "up"
                            ? "bg-[#FEF2F0] text-[#C83D2D]"
                            : r.trend === "down"
                              ? "bg-[#ECFDF5] text-[#059669]"
                              : "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {r.diffPct >= 0 ? "+" : ""}
                        {formatPct(r.diffPct)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
