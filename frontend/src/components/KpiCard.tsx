interface KpiCardProps {
  label: string;
  value: string;
  hint?: string;
}

export function KpiCard({ label, value, hint }: KpiCardProps) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4">
      <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">{label}</p>
      <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#475569]">{hint}</p>}
    </div>
  );
}
