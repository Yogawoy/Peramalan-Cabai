"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { NAMA_BULAN } from "@/lib/format";

interface MonthPickerPopoverProps {
  availableMonths: string[];
  value: string;
  onChange: (ym: string) => void;
  onReset: () => void;
}

export function MonthPickerPopover({
  availableMonths,
  value,
  onChange,
  onReset,
}: MonthPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const years = useMemo(
    () =>
      Array.from(new Set(availableMonths.map((ym) => Number(ym.split("-")[0])))).sort(
        (a, b) => a - b
      ),
    [availableMonths]
  );

  const availableSet = useMemo(() => new Set(availableMonths), [availableMonths]);
  const [selectedYear, selectedMonth] = value.split("-").map(Number);
  const [viewYear, setViewYear] = useState<number>(selectedYear || years[years.length - 1] || 2023);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const minYear = years[0] ?? 2016;
  const maxYear = years[years.length - 1] ?? 2023;
  const activeLabel = `${NAMA_BULAN[selectedMonth] ?? selectedMonth} ${selectedYear}`;

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setViewYear(selectedYear || years[years.length - 1] || 2023);
          setOpen((prev) => !prev);
        }}
        className="inline-flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
      >
        <Calendar className="h-4 w-4 text-[#E14D3B]" />
        <span>{activeLabel}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onReset();
          setOpen(false);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset Des 2023
      </button>

      {open && (
        <div className="absolute top-11 right-0 z-30 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              disabled={viewYear <= minYear}
              onClick={() => setViewYear((y) => Math.max(minYear, y - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] transition hover:bg-[#F1F5F9] disabled:opacity-35"
              aria-label="Tahun sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-sm font-bold text-[#0F172A]">{viewYear}</span>
            <button
              type="button"
              disabled={viewYear >= maxYear}
              onClick={() => setViewYear((y) => Math.min(maxYear, y + 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] transition hover:bg-[#F1F5F9] disabled:opacity-35"
              aria-label="Tahun berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {Object.entries(NAMA_BULAN).map(([mStr, name]) => {
              const mNum = Number(mStr);
              const ym = `${viewYear}-${String(mNum).padStart(2, "0")}`;
              const isAvailable = availableSet.has(ym);
              const isSelected = ym === value;

              return (
                <button
                  key={ym}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => {
                    onChange(ym);
                    setOpen(false);
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-[#E14D3B] text-white"
                      : isAvailable
                        ? "bg-[#F8FAFC] text-[#0F172A] hover:bg-[#FEF2F0] hover:text-[#E14D3B]"
                        : "cursor-not-allowed bg-transparent text-[#CBD5E1]"
                  }`}
                >
                  {name.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
