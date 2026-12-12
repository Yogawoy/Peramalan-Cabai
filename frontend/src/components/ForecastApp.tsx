"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Calculator,
  Database,
  Flame,
  LayoutDashboard,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { DashboardTab } from "./DashboardTab";
import { PredictTab } from "./PredictTab";
import { EvalTab } from "./EvalTab";
import { HistoryTab } from "./HistoryTab";
import { formatPct } from "@/lib/format";
import type { OverviewResponse, PredictResponse } from "@/types/forecast";

type TabId = "dashboard" | "predict" | "eval" | "history";

const NAV_ITEMS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "predict", label: "Simulasi Prediksi", icon: Calculator },
  { id: "eval", label: "Evaluasi Model", icon: BarChart3 },
  { id: "history", label: "Data Historis", icon: Database },
];

export function ForecastApp() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [initialPrediction, setInitialPrediction] = useState<PredictResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const res = await fetch("/api/overview");
        if (!res.ok) throw new Error("Backend FastAPI belum merespons.");
        const ov: OverviewResponse = await res.json();
        if (cancelled) return;
        setOverview(ov);

        const predRes = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ov.defaultInput),
        });
        if (predRes.ok) {
          const predJson: PredictResponse = await predRes.json();
          if (!cancelled) setInitialPrediction(predJson);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat data dari server FastAPI (port 8000)."
          );
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectTab = (tabId: TabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] lg:flex-row">
      {/* Sidebar Kiri (30% Sekunder: Slate Lembut #F1F5F9) */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E2E8F0] lg:bg-[#F1F5F9]">
        <div className="flex items-center gap-2.5 px-5 pt-6 pb-7">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E14D3B] text-white">
            <Flame className="h-4.5 w-4.5" />
          </span>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-[#0F172A]">SiPeramalan</h1>
            <p className="text-[11px] font-medium text-[#64748B]">Harga Cabai Merah</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex w-full items-center gap-3 px-5 py-2.5 text-left text-[13px] transition ${
                  isActive
                    ? "border-r-[3px] border-[#E14D3B] bg-[#FEF2F0] font-semibold text-[#E14D3B]"
                    : "border-r-[3px] border-transparent font-medium text-[#475569] hover:bg-[#E2E8F0]/60 hover:text-[#0F172A]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {overview && (
          <div className="m-4 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
            <p className="text-[10px] font-bold tracking-wider text-[#64748B] uppercase">
              Spesifikasi Model
            </p>
            <div className="mt-2 space-y-1 text-[#475569]">
              <div className="flex justify-between">
                <span>Metode</span>
                <span className="font-semibold text-[#0F172A]">Random Forest</span>
              </div>
              <div className="flex justify-between">
                <span>Jumlah Pohon</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {overview.bestParams.n_estimators}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Max Depth</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {String(overview.bestParams.max_depth)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>MAPE 2023</span>
                <span className="font-mono font-semibold text-[#059669]">
                  {formatPct(overview.metrics2023.MAPE)}
                </span>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Area Utama Kanan (60% Dominan: #F8FAFC & #FFFFFF) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#475569] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0F172A] font-mono text-[10px] font-bold text-white">
                RF
              </span>
              <span className="font-semibold text-[#0F172A]">Cabai Merah (2016–2023)</span>
            </div>

            <button
              type="button"
              onClick={() => handleSelectTab("predict")}
              title="Buat Simulasi Prediksi Baru"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#E14D3B] text-white transition hover:bg-[#C83D2D]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {overview ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
                <span className="hidden text-[#475569] sm:inline">
                  {overview.summary.totalMonths} Bulan ·{" "}
                </span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  MAPE {formatPct(overview.metrics2023.MAPE)}
                </span>
              </div>
            ) : (
              <span className="text-xs text-[#64748B]">Memuat model...</span>
            )}
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="border-b border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                      isActive
                        ? "bg-[#FEF2F0] text-[#E14D3B]"
                        : "text-[#475569] hover:bg-[#E2E8F0]/60"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-7">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <p className="font-semibold">Tidak dapat terhubung ke Backend FastAPI</p>
              <p className="mt-1">{error}</p>
              <p className="mt-2 font-mono text-xs text-red-700">
                Jalankan: python -m uvicorn backend.main:app --port 8000
              </p>
            </div>
          )}

          {!error && !overview && (
            <div className="space-y-5">
              <div className="h-56 animate-pulse rounded-2xl bg-[#E2E8F0]/70" />
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="h-72 animate-pulse rounded-2xl bg-[#E2E8F0]/70" />
                <div className="grid grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-32 animate-pulse rounded-2xl bg-[#E2E8F0]/70" />
                  ))}
                </div>
              </div>
            </div>
          )}

          {overview && (
            <>
              {activeTab === "dashboard" && (
                <DashboardTab data={overview} initialPrediction={initialPrediction} />
              )}
              {activeTab === "predict" && (
                <PredictTab data={overview} initialPrediction={initialPrediction} />
              )}
              {activeTab === "eval" && <EvalTab data={overview} />}
              {activeTab === "history" && <HistoryTab data={overview} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
