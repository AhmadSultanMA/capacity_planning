"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { ServerForecastResult } from "@/lib/capacity/types";

interface SpecRecommendationTableProps {
  servers: ServerForecastResult[];
  forecastYears: number;
}

export function SpecRecommendationTable({
  servers,
  forecastYears,
}: SpecRecommendationTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">
          Executive Recommended Server Specifications (Year {forecastYears}{" "}
          Target)
        </h2>
        <p className="mt-0.5 text-xs text-slate-600">
          Procurement-rounded target specs on a 1-server baseline (no automatic
          HA/cluster multiplier).
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Server &amp; Tier</th>
              <th className="px-4 py-3">CPU (Installed → Rec.)</th>
              <th className="px-4 py-3">RAM (Installed → Rec.)</th>
              <th className="px-4 py-3">Storage (Installed → Rec.)</th>
              <th className="px-4 py-3">Scheduler Impact</th>
              <th className="px-5 py-3 text-right">Action Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white tabular-nums">
            {servers.map((server) => (
              <tr key={server.hostEntityId} className="hover:bg-slate-50/60">
                <td className="px-5 py-3.5">
                  <div className="font-semibold text-slate-900">
                    {server.hostname}
                  </div>
                  <div className="text-xs text-slate-500">
                    {server.tierRole}
                    {server.customTierLabel
                      ? ` (${server.customTierLabel})`
                      : ""}{" "}
                    · {server.osType ?? "UNKNOWN"}
                  </div>
                </td>

                <td className="px-4 py-3.5 whitespace-nowrap">
                  <div className="font-semibold text-slate-900">
                    {server.cpu.installed} →{" "}
                    <span
                      className={
                        server.cpu.gap > 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }
                    >
                      {server.cpu.recommendedSpec} Cores
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Req {roundToDecimals(server.cpu.required, 2)} · Gap{" "}
                    {roundToDecimals(server.cpu.gap, 2)}
                  </div>
                </td>

                <td className="px-4 py-3.5 whitespace-nowrap">
                  <div className="font-semibold text-slate-900">
                    {server.ram.installed} →{" "}
                    <span
                      className={
                        server.ram.gap > 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }
                    >
                      {server.ram.recommendedSpec} GB
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Req {roundToDecimals(server.ram.required, 2)} · Gap{" "}
                    {roundToDecimals(server.ram.gap, 2)}
                  </div>
                </td>

                <td className="px-4 py-3.5 whitespace-nowrap">
                  <div className="font-semibold text-slate-900">
                    {server.storageSummary.installedGb.toLocaleString()} →{" "}
                    <span
                      className={
                        server.storageSummary.gapGb > 0
                          ? "text-amber-800"
                          : "text-emerald-700"
                      }
                    >
                      {server.storageSummary.recommendedSpecGb.toLocaleString()}{" "}
                      GB
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Req {roundToDecimals(server.storageSummary.requiredGb, 1)} ·
                    Gap {roundToDecimals(server.storageSummary.gapGb, 1)}
                  </div>
                </td>

                <td className="px-4 py-3.5 text-xs">
                  {server.schedulerMode === "NONE" ? (
                    <span className="text-slate-400">No scheduler</span>
                  ) : server.schedulerMode === "INCLUDED_IN_PEAK" ? (
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      <Clock className="h-3 w-3" />
                      Included in Peak
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-900 border border-amber-200">
                      <Clock className="h-3 w-3" />+{server.schedulerCpuCores}C
                      / +{server.schedulerRamGb}GB
                    </span>
                  )}
                </td>

                <td className="px-5 py-3.5 whitespace-nowrap text-right">
                  {server.needsAnyAction ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {server.needsComputeUpgrade &&
                      server.needsStorageExpansion
                        ? "Upgrade & Expand"
                        : server.needsComputeUpgrade
                          ? "Upgrade Required"
                          : "Expand Storage"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Keep Current Spec
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
