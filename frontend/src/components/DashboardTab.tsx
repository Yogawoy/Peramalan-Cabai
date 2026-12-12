"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Flame, ShieldCheck, Sparkles } from "lucide-react";
import { MiniKpiCard } from "./MiniKpiCard";
import { NAMA_BULAN, formatPct, formatRp, formatRpCompact } from "@/lib/format";
import type { OverviewResponse, PredictResponse } from "@/types/forecast";

interface DashboardTabProps {
  data: OverviewResponse;
  initialPrediction: PredictResponse | null;
}

type RangeMode = "all" | "24m" | "2023";
type SplitRightMode = "validation" | "weather";

export function DashboardTab({ data, initialPrediction }: DashboardTabProps) {
  const [rangeMode, setRangeMode] = useState<RangeMode>("all");
  const [splitMode, setSplitMode] = useState<SplitRightMode>("validation");

  const { summary, metrics2023, dataset, testResults2023 } = data;

  const commodityRows = useMemo(() => {
    const last = dataset[dataset.length - 1];
    const calcAvg = (getter: (r: (typeof dataset)[number]) => number) =>
      dataset.reduce((acc, r) => acc + getter(r), 0) / (dataset.length || 1);

    const items = [
      { name: "Cabai Merah", color: "#E14D3B", lastVal: last.redChili, avgVal: calcAvg((r) => r.redChili), unit: "rp" as const },
      { name: "Cabai Rawit", color: "#D97706", lastVal: last.cayenne, avgVal: calcAvg((r) => r.cayenne), unit: "rp" as const },
      { name: "Curah Hujan", color: "#3B82F6", lastVal: last.rainfall, avgVal: calcAvg((r) => r.rainfall), unit: "mm" as const },
      { name: "Inflasi", color: "#475569", lastVal: last.inflation, avgVal: calcAvg((r) => r.inflation), unit: "pct" as const },
    ];
    return items.map((item) => ({
      ...item,
      diffPct: item.avgVal > 0 ? ((item.lastVal - item.avgVal) / item.avgVal) * 100 : 0,
    }));
  }, [dataset]);

  const filteredTrend = useMemo(() => {
    if (rangeMode === "2023") return dataset.filter((d) => d.year === 2023);
    if (rangeMode === "24m") return dataset.slice(-24);
    return dataset;
  }, [dataset, rangeMode]);

  const formattedTest2023 = useMemo(
    () =>
      testResults2023.map((row) => {
        const mNum = Number(row.bulan.split("-")[1]);
        return {
          ...row,
          shortMonth: (NAMA_BULAN[mNum] || row.bulan).slice(0, 3),
        };
      }),
    [testResults2023]
  );

  const predValue = initialPrediction ? formatRp(initialPrediction.prediction) : "—";
  const predBadge = initialPrediction
    ? `${initialPrediction.diffPct >= 0 ? "+" : ""}${formatPct(initialPrediction.diffPct)}`
    : undefined;
  const predTone =
    initialPrediction?.trend === "up"
      ? "up"
      : initialPrediction?.trend === "down"
        ? "down"
        : "neutral";

  return (
    <div className="space-y-5">
      {/* Baris 1: Kartu Lebar Split */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-col gap-2 border-b border-[#F1F5F9] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Ringkasan Komoditas Cabai &amp; Validasi Model
            </h2>
            <p className="text-xs text-[#64748B]">
              Perbandingan indikator Cabai Merah &amp; Cabai Rawit ({summary.lastMonthLabel})
              terhadap rata-rata 8 tahun dan kinerja uji 2023
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={() => setSplitMode("validation")}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                splitMode === "validation"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Validasi 2023
            </button>
            <button
              type="button"
              onClick={() => setSplitMode("weather")}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                splitMode === "weather"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Curah Hujan 2023
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Kiri: Tabel Ringkas 4 Komoditas */}
          <div className="border-b border-[#F1F5F9] p-6 lg:col-span-6 lg:border-r lg:border-b-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-2">Variabel</th>
                    <th className="py-2.5 px-2 text-right">Des 2023</th>
                    <th className="py-2.5 px-2 text-right">Rata-rata</th>
                    <th className="rounded-r-lg py-2.5 pl-2 pr-3 text-right">vs Rata-rata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] font-mono text-[13px] tabular-nums">
                  {commodityRows.map((row) => (
                    <tr key={row.name} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 pl-3 pr-2 font-sans font-semibold text-[#0F172A]">
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: row.color }}
                          />
                          {row.name}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 text-right font-semibold text-[#0F172A]">
                        {row.unit === "rp"
                          ? formatRp(row.lastVal)
                          : row.unit === "mm"
                            ? `${row.lastVal.toFixed(1)} mm`
                            : formatPct(row.lastVal)}
                      </td>
                      <td className="py-3.5 px-2 text-right text-[#475569]">
                        {row.unit === "rp"
                          ? formatRp(row.avgVal)
                          : row.unit === "mm"
                            ? `${row.avgVal.toFixed(1)} mm`
                            : formatPct(row.avgVal)}
                      </td>
                      <td className="py-3.5 pl-2 pr-3 text-right">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            row.diffPct >= 0
                              ? "bg-[#FEF2F0] text-[#C83D2D]"
                              : "bg-[#ECFDF5] text-[#059669]"
                          }`}
                        >
                          {row.diffPct >= 0 ? "+" : ""}
                          {formatPct(row.diffPct)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kanan: Visualisasi Validasi 2023 atau Cuaca */}
          <div className="p-6 lg:col-span-6">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-[#475569]">
                {splitMode === "validation"
                  ? "Aktual vs Prediksi Random Forest (2023)"
                  : "Tren Curah Hujan (mm) Sepanjang 2023"}
              </p>
              <span className="font-mono text-xs font-semibold text-[#E14D3B]">
                {splitMode === "validation" ? `MAPE ${formatPct(metrics2023.MAPE)}` : "12 Bulan 2023"}
              </span>
            </div>

            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {splitMode === "validation" ? (
                  <ComposedChart
                    data={formattedTest2023}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="actualEvalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F172A" stopOpacity={0.1} />
                        <stop offset="95%" stopColor="#0F172A" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis
                      dataKey="shortMonth"
                      interval={0}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      tickLine={false}
                      axisLine={false}
                    />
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
                      width={46}
                    />
                    <Tooltip content={<DarkTooltip isCurrency />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="aktual"
                      name="Harga Aktual"
                      stroke="#0F172A"
                      strokeWidth={2.5}
                      fill="url(#actualEvalGrad)"
                      dot={{ r: 3.5, fill: "#0F172A", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5, fill: "#0F172A", stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="prediksi"
                      name="Prediksi RF"
                      stroke="#E14D3B"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      dot={{ r: 3.5, fill: "#E14D3B", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5, fill: "#E14D3B", stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                  </ComposedChart>
                ) : (
                  <AreaChart
                    data={dataset.filter((d) => d.year === 2023)}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 10, fill: "#64748B" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#64748B" }}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip content={<DarkTooltip isCurrency={false} unit="mm" />} />
                    <Area
                      type="monotone"
                      dataKey="rainfall"
                      name="Curah Hujan"
                      stroke="#3B82F6"
                      fill="url(#rainGrad)"
                      strokeWidth={2.2}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Baris 2: Kiri Grafik Kurva Halus + Kanan Grid 2x2 Mini KPI Cards */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Tren Harga Cabai Merah</h3>
              <div className="mt-2 inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                {(
                  [
                    ["all", "2016–2023"],
                    ["24m", "24 Bln"],
                    ["2023", "2023"],
                  ] as [RangeMode, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRangeMode(id)}
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      rangeMode === id
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-right">
              <p className="font-mono text-2xl font-bold text-[#E14D3B] tabular-nums">
                {formatRp(summary.lastRedChili)}
              </p>
              <p className="text-[11px] font-medium text-[#64748B]">
                Harga {summary.lastMonthLabel}
              </p>
            </div>
          </div>

          <div className="mt-4 h-[235px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={filteredTrend}
                margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="chiliAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E14D3B" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#E14D3B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                />
                <YAxis
                  domain={[
                    (min: number) => Math.max(0, Math.floor((min - 3000) / 5000) * 5000),
                    (max: number) => Math.ceil((max + 3000) / 5000) * 5000,
                  ]}
                  tickCount={5}
                  tickFormatter={formatRpCompact}
                  tick={{ fontSize: 10, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                  width={46}
                />
                <Tooltip content={<DarkTooltip isCurrency />} />
                <Area
                  type="monotone"
                  dataKey="redChili"
                  name="Cabai Merah"
                  stroke="#E14D3B"
                  strokeWidth={2.5}
                  fill="url(#chiliAreaGrad)"
                  activeDot={{ r: 5, fill: "#E14D3B", stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
          <MiniKpiCard
            label="Rata-rata Historis"
            value={formatRp(summary.avgRedChili)}
            badgeText={`${summary.totalMonths} Bln`}
            badgeTone="neutral"
            tooltip="Rata-rata harga Cabai Merah bulanan sepanjang Januari 2016 hingga Desember 2023 (96 bulan)."
            icon={<Activity className="h-4.5 w-4.5" />}
            iconBgClass="bg-[#F1F5F9] text-[#475569]"
          />

          <MiniKpiCard
            label="Puncak Tertinggi"
            value={formatRp(summary.maxRedChili)}
            badgeText={summary.maxMonthLabel}
            badgeTone="neutral"
            tooltip="Harga Cabai Merah bulanan tertinggi yang pernah tercatat dalam dataset historis."
            icon={<Flame className="h-4.5 w-4.5" />}
            iconBgClass="bg-[#FEF3C7] text-[#D97706]"
          />

          <MiniKpiCard
            label="MAPE Uji 2023"
            value={formatPct(metrics2023.MAPE)}
            badgeText="Akurat"
            badgeTone="down"
            tooltip={`Mean Absolute Percentage Error pada data uji 2023 (MAE ${formatRp(metrics2023.MAE)}). Nilai di bawah 10% tergolong sangat akurat.`}
            icon={<ShieldCheck className="h-4.5 w-4.5" />}
            iconBgClass="bg-[#ECFDF5] text-[#059669]"
          />

          <MiniKpiCard
            label="Prediksi Jan 2024"
            value={predValue}
            badgeText={predBadge}
            badgeTone={predTone}
            tooltip="Estimasi harga Cabai Merah bulan Januari 2024 dari 200 pohon Random Forest memakai input Desember 2023."
            icon={<Sparkles className="h-4.5 w-4.5" />}
            iconBgClass="bg-[#FEF2F0] text-[#E14D3B]"
          />
        </div>
      </section>
    </div>
  );
}

interface DarkTooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  isCurrency?: boolean;
  unit?: string;
}

function DarkTooltip({ active, payload, label, isCurrency = true, unit = "" }: DarkTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-[#0F172A] px-3.5 py-2.5 text-white shadow-lg">
      <p className="mb-1 text-[10px] font-medium text-[#94A3B8]">{label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-2 font-mono text-xs font-semibold tabular-nums">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || "#E14D3B" }}
          />
          <span>{entry.name}:</span>
          <span>
            {isCurrency
              ? formatRp(Number(entry.value ?? 0))
              : `${Number(entry.value ?? 0)} ${unit}`.trim()}
          </span>
        </div>
      ))}
    </div>
  );
}
