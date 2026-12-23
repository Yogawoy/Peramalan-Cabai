"use client";

import { useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from "lucide-react";
import { CsvBatchSection } from "./CsvBatchSection";
import { MonthPickerPopover } from "./MonthPickerPopover";
import { NAMA_BULAN, formatPct, formatRp, formatRpCompact } from "@/lib/format";
import type { OverviewResponse, PredictRequest, PredictResponse } from "@/types/forecast";

interface PredictTabProps {
  data: OverviewResponse;
  initialPrediction: PredictResponse | null;
}

export function PredictTab({ data, initialPrediction }: PredictTabProps) {
  const [form, setForm] = useState<PredictRequest>(data.defaultInput);
  const [contextMonth, setContextMonth] = useState<string>("2023-12");
  const [result, setResult] = useState<PredictResponse | null>(initialPrediction);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const availableMonths = data.dataset.map((d) => d.month);

  const runPredict = async (payload: PredictRequest, shouldScroll = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal menghitung prediksi dari backend.");
      const json: PredictResponse = await res.json();
      setResult(json);
      setLastUpdated(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setHighlight(true);
      setTimeout(() => setHighlight(false), 1200);
      if (shouldScroll) {
        setTimeout(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 60);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setForm(data.defaultInput);
    setContextMonth("2023-12");
    void runPredict(data.defaultInput, false);
  };

  const handleMonthPick = (ym: string) => {
    const row = data.dataset.find((d) => d.month === ym);
    if (!row) return;
    const monthNum = Number(row.month.split("-")[1]);
    const nextMonth = (monthNum % 12) + 1;
    const nextForm: PredictRequest = {
      Rainfall_t1: row.rainfall,
      Cayenne_t1: row.cayenne,
      RedChili_t1: row.redChili,
      RainyDays_t1: row.rainyDays,
      Inflation_t1: row.inflation,
      Bulan_t: nextMonth,
    };
    setForm(nextForm);
    setContextMonth(row.month);
    void runPredict(nextForm, false);
  };

  const [ctxYear, ctxMonthNum] = contextMonth.split("-").map(Number);
  const targetMonthNum = (ctxMonthNum % 12) + 1;
  const targetYear = ctxYear + (ctxMonthNum === 12 ? 1 : 0);

  const updateField = (key: keyof PredictRequest, val: string) => {
    const parsed = Number(val);
    setForm((prev) => ({ ...prev, [key]: Number.isNaN(parsed) ? 0 : parsed }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPredict(form, true);
  };

  // Bangun konteks 12 bulan terakhir + titik prediksi
  const ctxEndIdx = data.dataset.findIndex((d) => d.month === contextMonth);
  const sliceEnd = ctxEndIdx >= 0 ? ctxEndIdx + 1 : data.dataset.length;
  const recent12 = data.dataset.slice(Math.max(0, sliceEnd - 12), sliceEnd);
  const contextChartData = [
    ...recent12.map((d, idx) => {
      const mNum = Number(d.month.split("-")[1]);
      return {
        bulan: (NAMA_BULAN[mNum] || d.month).slice(0, 3),
        fullLabel: d.label,
        aktual: d.redChili,
        prediksi: idx === recent12.length - 1 ? d.redChili : null,
      };
    }),
    ...(result
      ? [
          {
            bulan: `${NAMA_BULAN[result.targetMonth].slice(0, 3)}*`,
            fullLabel: `${result.targetMonthName} (Prediksi)`,
            aktual: null,
            prediksi: result.prediction,
          },
        ]
      : []),
  ];

  const avgRed =
    data.dataset.reduce((acc, r) => acc + r.redChili, 0) / (data.dataset.length || 1);
  const avgCayenne =
    data.dataset.reduce((acc, r) => acc + r.cayenne, 0) / (data.dataset.length || 1);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-4">
        <p className="text-xs font-semibold tracking-wider text-[#E14D3B] uppercase">
          Simulasi Peramalan
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
          Prediksi Harga Cabai Merah Bulan Berikutnya
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          Masukkan kondisi bulan berjalan (t-1) dan bulan target (t) untuk memperoleh estimasi
          harga dari 200 pohon Random Forest.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#E2E8F0] bg-white"
      >
        {/* Header Bar Pemilih Bulan */}
        <div className="flex flex-col gap-3 rounded-t-2xl border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
              Acuan Data Historis (2016–2023)
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">
              Bulan berjalan:{" "}
              <strong className="text-[#0F172A]">
                {NAMA_BULAN[ctxMonthNum]} {ctxYear}
              </strong>{" "}
              → Target prediksi:{" "}
              <strong className="text-[#E14D3B]">
                {NAMA_BULAN[targetMonthNum]} {targetYear}
              </strong>
            </p>
          </div>

          <MonthPickerPopover
            availableMonths={availableMonths}
            value={contextMonth}
            onChange={handleMonthPick}
            onReset={handleReset}
          />
        </div>

        {/* 2 Panel Input Seimbang */}
        <div className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-4 lg:col-span-5">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0F172A] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#E14D3B]" />
                1. Harga Cabai Bulan Ini (t-1)
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Masukkan harga rata-rata cabai pada bulan berjalan.
              </p>
            </div>

            <div className="space-y-3.5">
              <NumberField
                label="Cabai Merah"
                value={form.RedChili_t1}
                step={500}
                prefix="Rp"
                suffix="/ kg"
                hint={`Rata-rata historis: ${formatRp(avgRed)}`}
                onChange={(v) => updateField("RedChili_t1", v)}
              />
              <NumberField
                label="Cabai Rawit"
                value={form.Cayenne_t1}
                step={500}
                prefix="Rp"
                suffix="/ kg"
                hint={`Rata-rata historis: ${formatRp(avgCayenne)}`}
                onChange={(v) => updateField("Cayenne_t1", v)}
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-4 lg:col-span-7">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0F172A] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#475569]" />
                2. Cuaca, Inflasi (t-1) &amp; Bulan Target (t)
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Variabel iklim, inflasi bulanan, dan bulan tujuan peramalan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <NumberField
                label="Curah Hujan"
                value={form.Rainfall_t1}
                step={5}
                suffix="mm"
                hint="Total curah hujan bulanan"
                onChange={(v) => updateField("Rainfall_t1", v)}
              />
              <NumberField
                label="Jumlah Hari Hujan"
                value={form.RainyDays_t1}
                step={1}
                min={0}
                max={31}
                suffix="hari"
                hint="Rentang 0 – 31 hari"
                onChange={(v) => updateField("RainyDays_t1", v)}
              />
              <NumberField
                label="Inflasi Bulanan"
                value={form.Inflation_t1}
                step={0.05}
                suffix="%"
                hint="Persentase inflasi bulan t-1"
                onChange={(v) => updateField("Inflation_t1", v)}
              />
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Bulan Target Prediksi (t)
                </label>
                <select
                  value={form.Bulan_t}
                  onChange={(e) => updateField("Bulan_t", e.target.value)}
                  className="h-[40px] w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-[#0F172A] focus:border-[#E14D3B] focus:ring-2 focus:ring-[#FEF2F0] focus:outline-none"
                >
                  {Object.entries(NAMA_BULAN).map(([num, name]) => (
                    <option key={num} value={num}>
                      {num} — {name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#64748B]">Bulan yang akan diprediksi</p>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="px-6 pb-3">
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          </div>
        )}

        {/* Footer Action Bar */}
        <div className="flex flex-col gap-3 border-t border-[#F1F5F9] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#64748B]">
            Estimasi dihitung dari rata-rata ensemble 200 pohon Random Forest.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E14D3B] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#C83D2D] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? "Menghitung Prediksi..." : "Hitung Prediksi Harga"}
          </button>
        </div>
      </form>

      {result && (
        <div ref={resultRef} className="space-y-5">
          {/* Baris 1: Kiri Ringkasan Hasil & Kanan Grafik Tren (Tinggi Seimbang) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div
                className={`rounded-2xl border bg-white p-5 transition-all duration-300 border-l-4 border-l-[#E14D3B] ${
                  highlight
                    ? "border-[#E14D3B] ring-4 ring-[#FEF2F0]"
                    : "border-[#E2E8F0]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wider text-[#64748B] uppercase">
                    Estimasi Cabai Merah — {result.targetMonthName}
                  </p>
                  {lastUpdated && (
                    <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                      ✓ {lastUpdated}
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono text-3xl font-bold text-[#0F172A] tabular-nums">
                  {formatRp(result.prediction)}
                  <span className="text-base font-normal text-[#64748B]"> / kg</span>
                </p>
                <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                  Acuan bulan ini (t-1): <strong>{formatRp(result.prevPrice)}</strong>
                </p>

                <div className="mt-3">
                  {result.trend === "up" && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F0] px-2.5 py-1 text-xs font-semibold text-[#C83D2D] tabular-nums">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Naik {formatRp(Math.abs(result.diffRp))} (+{formatPct(result.diffPct)}) vs t-1
                    </span>
                  )}
                  {result.trend === "down" && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#059669] tabular-nums">
                      <ArrowDownRight className="h-3.5 w-3.5" />
                      Turun {formatRp(Math.abs(result.diffRp))} (-{formatPct(Math.abs(result.diffPct))}) vs t-1
                    </span>
                  )}
                  {result.trend === "flat" && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#475569] tabular-nums">
                      <Minus className="h-3.5 w-3.5" />
                      Stabil ({result.diffRp >= 0 ? "+" : ""}
                      {formatRp(result.diffRp)} / {formatPct(result.diffPct)}) vs t-1
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                  <p className="text-xs font-medium text-[#64748B]">
                    Rentang {result.treeCount} Pohon
                  </p>
                  <div className="mt-1.5 space-y-0.5 font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                    <p>Min: {formatRp(result.treeMin)}</p>
                    <p>Max: {formatRp(result.treeMax)}</p>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                  <p className="text-xs font-medium text-[#64748B]">Simpangan Pohon</p>
                  <p className="mt-1.5 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                    {formatRp(result.treeStd)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">Standar deviasi</p>
                </div>
              </div>

              <div className="flex-1 rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] p-4 text-sm leading-relaxed text-[#334155]">
                <strong>Rekomendasi:</strong> {result.recommendation}
              </div>
            </div>

            <div className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Posisi Prediksi terhadap Tren 12 Bulan Terakhir
                </h3>
                <div className="flex items-center gap-4 text-xs text-[#475569]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#475569]" />
                    Aktual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E14D3B]" />
                    Prediksi ({result.targetMonthName.slice(0, 3)}*)
                  </span>
                </div>
              </div>

              <div className="min-h-[280px] flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={contextChartData}
                    margin={{ top: 12, right: 24, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis
                      dataKey="bulan"
                      interval={0}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      tickLine={false}
                      axisLine={{ stroke: "#E2E8F0" }}
                    />
                    <YAxis
                      domain={[
                        (min: number) => Math.max(0, Math.floor((min - 2500) / 2000) * 2000),
                        (max: number) => Math.ceil((max + 2500) / 2000) * 2000,
                      ]}
                      tickCount={5}
                      tickFormatter={formatRpCompact}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                    />
                    <Tooltip
                      labelFormatter={(_label, payload) =>
                        String(payload?.[0]?.payload?.fullLabel ?? _label)
                      }
                      formatter={(val, name) => [
                        formatRp(Number(val)),
                        name === "aktual" ? "Harga Aktual" : "Prediksi RF",
                      ]}
                      contentStyle={{
                        backgroundColor: "#0F172A",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="aktual"
                      stroke="#475569"
                      strokeWidth={2.3}
                      dot={{ r: 3.5, fill: "#475569", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="prediksi"
                      stroke="#E14D3B"
                      strokeWidth={2.8}
                      strokeDasharray="5 4"
                      dot={(dotProps) => {
                        if (dotProps.index !== contextChartData.length - 1 || dotProps.value == null) {
                          return <g key={`empty-${dotProps.index}`} />;
                        }
                        return (
                          <circle
                            key={`target-dot-${dotProps.index}`}
                            cx={dotProps.cx}
                            cy={dotProps.cy}
                            r={6}
                            fill="#E14D3B"
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                        );
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Baris 2: Kartu Lebar Penuh Sebaran Output 200 Decision Tree */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Sebaran Output {result.treeCount} Decision Tree
              </h3>
              <p className="text-xs text-[#64748B] tabular-nums">
                Rata-rata keseluruhan pohon:{" "}
                <strong className="text-[#E14D3B]">{formatRp(result.prediction)}</strong>
              </p>
            </div>
            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={result.histogram}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={false}
                    width={34}
                  />
                  <Tooltip
                    formatter={(val) => [`${val} pohon`, "Jumlah"]}
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#475569" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <CsvBatchSection />
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  onChange: (value: string) => void;
}

function NumberField({
  label,
  value,
  step,
  min,
  max,
  prefix,
  suffix,
  hint,
  onChange,
}: NumberFieldProps) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-[#334155]">{label}</label>
      <div className="flex h-[40px] items-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-white focus-within:border-[#E14D3B] focus-within:ring-2 focus-within:ring-[#FEF2F0]">
        {prefix && (
          <span className="border-r border-[#F1F5F9] bg-[#F8FAFC] px-2.5 py-2 font-mono text-xs font-semibold text-[#64748B]">
            {prefix}
          </span>
        )}
        <input
          type="number"
          value={value}
          step={step}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 bg-transparent px-3 py-1.5 font-mono text-sm font-semibold text-[#0F172A] tabular-nums focus:outline-none"
        />
        {suffix && (
          <span className="px-2.5 text-xs font-medium text-[#64748B]">{suffix}</span>
        )}
      </div>
      {hint && <p className="mt-1 text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
}
