"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { parseTRCurrency, formatCurrency } from "@/lib/utils";

const MONTH_NAMES = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-stone-950 text-white px-3 py-2 rounded-xl shadow-lg">
        <p className="text-[11px] text-stone-300 mb-0.5">{label}</p>
        <p className="text-sm font-semibold">
          {new Intl.NumberFormat("tr-TR", {
            style: "currency",
            currency: "TRY",
            minimumFractionDigits: 0,
          }).format(payload[0].value)}
        </p>
      </div>
    );
  }
  return null;
};

function getYearMonthFromDate(dateStr: string): string {
  if (!dateStr) return "";
  const dotParts = dateStr.split(".");
  if (dotParts.length === 3) return `${dotParts[2]}-${dotParts[1]}`;
  const dashParts = dateStr.split("-");
  if (dashParts.length === 3 && dashParts[0].length === 4) return `${dashParts[0]}-${dashParts[1]}`;
  return "";
}

export function ProductionChart({ policies = [] }: { policies?: any[] }) {
  // Build last 12 months data from policies
  const now = new Date();
  const trendData: { name: string; uretim: number }[] = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`;

    let total = 0;
    policies.forEach(p => {
      if (!p.type?.includes("iptal") && getYearMonthFromDate(p.issueDate) === key) {
        total += parseTRCurrency(p.premium || "0");
      }
    });

    trendData.push({ name: label, uretim: total });
  }

  // En yüksek üretim ayını vurgula (Modulix tarzı)
  const maxIdx = trendData.reduce((mi, d, i, arr) => (d.uretim > arr[mi].uretim ? i : mi), 0);

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={trendData} barCategoryGap="28%">
        <XAxis
          dataKey="name"
          stroke="#a8a29e"
          fontSize={11}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#a8a29e"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => value >= 1000 ? `₺${(value / 1000).toFixed(0)}k` : `₺${value}`}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(0,0,0,0.03)" }} />
        <Bar dataKey="uretim" radius={[6, 6, 6, 6]}>
          {trendData.map((_, i) => (
            <Cell key={i} fill={i === maxIdx ? "var(--foreground)" : "var(--border)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

const BRANCH_COLORS: Record<string, { color: string; textColor: string }> = {
  "Kasko": { color: "bg-foreground", textColor: "text-foreground" },
  "Trafik": { color: "bg-foreground/80", textColor: "text-foreground" },
  "DASK": { color: "bg-foreground/60", textColor: "text-muted-foreground" },
  "Konut": { color: "bg-foreground/45", textColor: "text-muted-foreground" },
  "Sağlık": { color: "bg-foreground/70", textColor: "text-foreground" },
  "Diğer": { color: "bg-foreground/35", textColor: "text-muted-foreground" },
};

function normalizeBranch(branch: string): string {
  if (!branch) return "Diğer";
  const lower = branch.toLowerCase();
  if (lower.includes("kasko")) return "Kasko";
  if (lower.includes("trafik")) return "Trafik";
  if (lower.includes("dask")) return "DASK";
  if (lower.includes("konut")) return "Konut";
  if (lower.includes("sağlık") || lower.includes("tss") || lower.includes("öss") || lower.includes("tamamlayıcı")) return "Sağlık";
  return "Diğer";
}

export function BranchPieChart({ policies = [] }: { policies?: any[] }) {
  // Build branch breakdown from policies
  const branchMap = new Map<string, { count: number; amount: number }>();
  let totalAmount = 0;

  policies.forEach(p => {
    if (p.type?.includes("iptal")) return;
    const branch = normalizeBranch(p.branch);
    const amount = parseTRCurrency(p.premium || "0");
    totalAmount += amount;
    const existing = branchMap.get(branch) || { count: 0, amount: 0 };
    existing.count += 1;
    existing.amount += amount;
    branchMap.set(branch, existing);
  });

  const branchProgressData = Array.from(branchMap.entries())
    .map(([name, data]) => ({
      name,
      count: data.count,
      amount: formatCurrency(data.amount),
      percentage: totalAmount > 0 ? Math.round((data.amount / totalAmount) * 100) : 0,
      color: BRANCH_COLORS[name]?.color || "bg-slate-500",
      textColor: BRANCH_COLORS[name]?.textColor || "text-slate-700",
    }))
    .sort((a, b) => b.percentage - a.percentage);

  return (
    <div className="flex flex-col gap-6 pt-2 h-full">
      {branchProgressData.length > 0 ? branchProgressData.map((item) => (
        <div key={item.name} className="flex flex-col gap-1.5">
          <div className="flex justify-between items-end">
             <span className={`font-bold text-sm tracking-wide ${item.textColor}`}>{item.name}</span>
             <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">%{item.percentage}</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
             <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.percentage}%` }} />
          </div>
          <div className="flex justify-between items-center mt-0.5">
            <span className="text-xs font-medium text-slate-500">{item.count} adet</span>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{item.amount}</span>
          </div>
        </div>
      )) : (
        <div className="flex items-center justify-center h-full text-slate-400 text-sm">
          Henüz yeterli branş verisi yok.
        </div>
      )}
    </div>
  );
}
