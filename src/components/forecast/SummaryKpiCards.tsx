"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  MemoryStick,
} from "lucide-react";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { ProjectForecastSummary } from "@/lib/capacity/types";

interface SummaryKpiCardsProps {
  summary: ProjectForecastSummary;
  forecastYears: number;
}

export function SummaryKpiCards({
  summary,
  forecastYears,
}: SummaryKpiCardsProps) {
  const isActionRequired = summary.overallStatus === "ACTION_REQUIRED";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Overall Status */}
      <div
        className={`rounded-xl border p-5 shadow-xs ${
          isActionRequired
            ? "border-rose-200 bg-rose-50/40"
            : "border-emerald-200 bg-emerald-50/40"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-600">
          <span>Overall Status ({forecastYears}Y)</span>
          {isActionRequired ? (
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          )}
        </div>
        <div
          className={`mt-2 text-2xl font-bold ${
            isActionRequired ? "text-rose-700" : "text-emerald-700"
          }`}
        >
          {isActionRequired ? "Action Required" : "Within Target"}
        </div>
        <div className="mt-1 text-xs text-slate-600">
          {isActionRequired
            ? `${summary.serversNeedingActionCount} of ${summary.serverCount} servers need upgrade/expansion`
            : `All ${summary.serverCount} servers meet target utilization`}
        </div>
      </div>

      {/* Total CPU */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs tabular-nums">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>Total CPU (Cores)</span>
          <Cpu className="h-4 w-4 text-teal-700" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">
            {summary.totals.cpu.recommendedSpec}
          </span>
          <span className="text-xs text-slate-500">
            rec. (installed {summary.totals.cpu.installed})
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-600">
          Req: {roundToDecimals(summary.totals.cpu.required, 2)} ·{" "}
          <span
            className={
              summary.totals.cpu.gap > 0
                ? "font-semibold text-rose-700"
                : "text-emerald-700 font-medium"
            }
          >
            {summary.totals.cpu.gap > 0
              ? `+${roundToDecimals(summary.totals.cpu.gap, 2)} gap`
              : "No gap"}
          </span>
        </div>
      </div>

      {/* Total RAM */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs tabular-nums">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>Total RAM (GB)</span>
          <MemoryStick className="h-4 w-4 text-teal-700" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">
            {summary.totals.ram.recommendedSpec}
          </span>
          <span className="text-xs text-slate-500">
            rec. (installed {summary.totals.ram.installed})
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-600">
          Req: {roundToDecimals(summary.totals.ram.required, 2)} ·{" "}
          <span
            className={
              summary.totals.ram.gap > 0
                ? "font-semibold text-rose-700"
                : "text-emerald-700 font-medium"
            }
          >
            {summary.totals.ram.gap > 0
              ? `+${roundToDecimals(summary.totals.ram.gap, 2)} GB gap`
              : "No gap"}
          </span>
        </div>
      </div>

      {/* Total Storage */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs tabular-nums">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>Total Storage (GB)</span>
          <HardDrive className="h-4 w-4 text-teal-700" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">
            {summary.totals.storage.recommendedSpec.toLocaleString()}
          </span>
          <span className="text-xs text-slate-500">
            rec. (installed {summary.totals.storage.installed.toLocaleString()})
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-600">
          Req: {roundToDecimals(summary.totals.storage.required, 1)} ·{" "}
          <span
            className={
              summary.totals.storage.gap > 0
                ? "font-semibold text-amber-800"
                : "text-emerald-700 font-medium"
            }
          >
            {summary.totals.storage.gap > 0
              ? `+${roundToDecimals(summary.totals.storage.gap, 1)} GB gap`
              : "No gap"}
          </span>
        </div>
      </div>
    </div>
  );
}
