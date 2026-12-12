"use client";

import { useState } from "react";
import { HelpCircle, TrendingDown, TrendingUp } from "lucide-react";

interface MiniKpiCardProps {
  label: string;
  value: string;
  badgeText?: string;
  badgeTone?: "up" | "down" | "neutral";
  tooltip: string;
  icon: React.ReactNode;
  iconBgClass?: string;
}

export function MiniKpiCard({
  label,
  value,
  badgeText,
  badgeTone = "neutral",
  tooltip,
  icon,
  iconBgClass = "bg-[#FEF2F0] text-[#E14D3B]",
}: MiniKpiCardProps) {
  const [showTip, setShowTip] = useState(false);

  return (
    <div className="relative flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#CBD5E1]">
      <div className="flex items-start justify-between gap-2">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconBgClass}`}>
          {icon}
        </div>

        {badgeText && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
              badgeTone === "up"
                ? "bg-[#FEF2F0] text-[#C83D2D]"
                : badgeTone === "down"
                  ? "bg-[#ECFDF5] text-[#059669]"
                  : "bg-[#F1F5F9] text-[#475569]"
            }`}
          >
            {badgeTone === "up" && <TrendingUp className="h-3 w-3" />}
            {badgeTone === "down" && <TrendingDown className="h-3 w-3" />}
            {badgeText}
          </span>
        )}
      </div>

      <div className="mt-5">
        <p className="font-mono text-[1.45rem] font-bold tracking-tight text-[#0F172A] tabular-nums">
          {value}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#64748B]">{label}</p>
          <div
            className="relative"
            onMouseEnter={() => setShowTip(true)}
            onMouseLeave={() => setShowTip(false)}
          >
            <button
              type="button"
              onClick={() => setShowTip((prev) => !prev)}
              aria-label={`Penjelasan ${label}`}
              className="flex h-5 w-5 items-center justify-center rounded-full text-[#94A3B8] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            {showTip && (
              <div className="absolute right-0 bottom-7 z-30 w-56 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg">
                {tooltip}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
