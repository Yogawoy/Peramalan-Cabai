"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { KpiCard } from "./KpiCard";
import { downloadCsv, formatPct, formatRp } from "@/lib/format";
import type { OverviewResponse } from "@/types/forecast";

export function HistoryTab({ data }: { data: OverviewResponse }) {
  const years = useMemo(
    () => Array.from(new Set(data.dataset.map((d) => d.year))).sort((a, b) => a - b),
    [data.dataset]
  );
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");

  const filtered = useMemo(
    () =>
      selectedYear === "all"
        ? data.dataset
        : data.dataset.filter((row) => row.year === selectedYear),
    [data.dataset, selectedYear]
  );

  const stats = useMemo(() => {
    const prices = filtered.map((d) => d.redChili);
    const avg = prices.reduce((a, b) => a + b, 0) / (prices.length || 1);
    return {
      count: filtered.length,
      avg,
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [filtered]);

  const handleExport = () => {
    downloadCsv(
      `dataset_cabai_${selectedYear}.csv`,
      [
        "Bulan",
        "Cabai Merah (Rp)",
        "Cabai Rawit (Rp)",
        "Curah Hujan (mm)",
        "Hari Hujan",
        "Inflasi (%)",
      ],
      filtered.map((r) => [
        r.month,
        r.redChili,
        r.cayenne,
        r.rainfall,
        r.rainyDays,
        r.inflation,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-4">
        <p className="text-xs font-semibold tracking-wider text-[#E14D3B] uppercase">Basis Data</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
          Data Historis Komoditas Cabai (2016–2023)
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          Catatan harga bulanan, curah hujan, hari hujan, dan inflasi yang digunakan melatih model.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedYear("all")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              selectedYear === "all"
                ? "border-[#0F172A] bg-[#0F172A] text-white"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]"
            }`}
          >
            Semua (2016–2023)
          </button>
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                selectedYear === yr
                  ? "border-[#E14D3B] bg-[#E14D3B] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Download className="h-3.5 w-3.5" />
          Download CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Jumlah Data" value={`${stats.count} Bulan`} />
        <KpiCard label="Rata-rata Cabai Merah" value={formatRp(stats.avg)} />
        <KpiCard label="Terendah" value={formatRp(stats.min)} />
        <KpiCard label="Tertinggi" value={formatRp(stats.max)} />
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
                <th className="py-2.5 pr-3">Bulan</th>
                <th className="py-2.5 px-3 text-right">Cabai Merah</th>
                <th className="py-2.5 px-3 text-right">Cabai Rawit</th>
                <th className="py-2.5 px-3 text-right">Hujan (mm)</th>
                <th className="py-2.5 px-3 text-right">Hari Hujan</th>
                <th className="py-2.5 pl-3 text-right">Inflasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] font-mono tabular-nums">
              {filtered.map((row) => (
                <tr key={row.month} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 pr-3 font-sans font-medium text-[#0F172A]">{row.month}</td>
                  <td className="py-2 px-3 text-right font-semibold text-[#E14D3B]">
                    {formatRp(row.redChili)}
                  </td>
                  <td className="py-2 px-3 text-right">{formatRp(row.cayenne)}</td>
                  <td className="py-2 px-3 text-right text-[#475569]">{row.rainfall.toFixed(1)}</td>
                  <td className="py-2 px-3 text-right text-[#475569]">{row.rainyDays} hr</td>
                  <td className="py-2 pl-3 text-right text-[#475569]">{formatPct(row.inflation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
