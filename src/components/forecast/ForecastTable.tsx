"use client";

import { Clock, Server } from "lucide-react";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { ServerForecastResult } from "@/lib/capacity/types";

interface ForecastTableProps {
  servers: ServerForecastResult[];
  forecastYears: number;
}

function StatusPill({
  status,
}: {
  status: "OK" | "UPGRADE_REQUIRED" | "EXPAND_STORAGE";
}) {
  if (status === "OK") {
    return (
      <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        OK
      </span>
    );
  }
  if (status === "UPGRADE_REQUIRED") {
    return (
      <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
        Upgrade Required
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
      Expand Storage
    </span>
  );
}

export function ForecastTable({ servers, forecastYears }: ForecastTableProps) {
  const yearHeaders = Array.from({ length: forecastYears }, (_, i) => i + 1);

  return (
    <div className="space-y-5">
      {servers.map((server) => (
        <section
          key={server.hostEntityId}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          {/* Server Subheader */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Server className="h-4 w-4 text-teal-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                {server.hostname}
              </h3>
              <span className="rounded bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 border border-teal-200">
                {server.tierRole}
                {server.customTierLabel ? `: ${server.customTierLabel}` : ""}
              </span>
              <span className="text-xs text-slate-500">
                {server.osType ?? "UNKNOWN"}
                {server.retentionYears
                  ? ` · Retention: ${server.retentionYears} yrs`
                  : ""}
              </span>
            </div>

            {server.hasScheduler && (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-900">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  <strong>{server.schedulerName || "Batch Scheduler"}</strong>
                  {server.schedulerSchedule
                    ? ` (${server.schedulerSchedule})`
                    : ""}
                  :{" "}
                  {server.schedulerAlreadyInPeak
                    ? "Already captured in observed peak (0 additive)"
                    : `+${server.schedulerCpuCores} Cores / +${server.schedulerRamGb} GB added inside divisor`}
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Resource / Storage Mount</th>
                  <th className="px-3 py-2.5">Installed</th>
                  <th className="px-3 py-2.5">Current (Avg / Peak)</th>
                  {yearHeaders.map((yr) => (
                    <th key={yr} className="px-3 py-2.5">
                      Year {yr} Peak
                    </th>
                  ))}
                  <th className="px-3 py-2.5">Exact Required</th>
                  <th className="px-3 py-2.5">Capacity Gap</th>
                  <th className="px-3 py-2.5">Recommended</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white tabular-nums">
                {/* CPU Row */}
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    CPU (Cores)
                    <div className="text-[11px] font-normal text-slate-500">
                      Growth {server.cpu.growthPct}%/yr · Target{" "}
                      {server.cpu.targetPct}%
                    </div>
                  </td>
                  <td className="px-3 py-3 font-medium text-slate-800">
                    {server.cpu.installed} C
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {roundToDecimals(server.cpu.currentAvg, 2)} /{" "}
                    <span className="font-semibold text-slate-900">
                      {roundToDecimals(server.cpu.currentPeak, 2)}
                    </span>
                    <div className="text-[10px] text-slate-400">
                      {server.cpu.avgPct}% / {server.cpu.peakPct}%
                    </div>
                  </td>
                  {server.cpu.yearlyProjections.map((pt) => (
                    <td key={pt.year} className="px-3 py-3 text-slate-800">
                      <span className="font-medium">
                        {roundToDecimals(pt.peak, 2)}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        avg {roundToDecimals(pt.avg, 2)}
                      </div>
                    </td>
                  ))}
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    {roundToDecimals(server.cpu.required, 2)} C
                  </td>
                  <td
                    className={`px-3 py-3 font-semibold ${
                      server.cpu.gap > 0 ? "text-rose-700" : "text-slate-500"
                    }`}
                  >
                    {server.cpu.gap > 0
                      ? `+${roundToDecimals(server.cpu.gap, 2)} C`
                      : "0"}
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    {server.cpu.recommendedSpec} Cores
                  </td>
                  <td className="px-4 py-3 text-right">
                    <StatusPill status={server.cpu.status} />
                  </td>
                </tr>

                {/* RAM Row */}
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    RAM (GB)
                    <div className="text-[11px] font-normal text-slate-500">
                      Growth {server.ram.growthPct}%/yr · Target{" "}
                      {server.ram.targetPct}%
                    </div>
                  </td>
                  <td className="px-3 py-3 font-medium text-slate-800">
                    {server.ram.installed} GB
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {roundToDecimals(server.ram.currentAvg, 2)} /{" "}
                    <span className="font-semibold text-slate-900">
                      {roundToDecimals(server.ram.currentPeak, 2)}
                    </span>
                    <div className="text-[10px] text-slate-400">
                      {server.ram.avgPct}% / {server.ram.peakPct}%
                    </div>
                  </td>
                  {server.ram.yearlyProjections.map((pt) => (
                    <td key={pt.year} className="px-3 py-3 text-slate-800">
                      <span className="font-medium">
                        {roundToDecimals(pt.peak, 2)}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        avg {roundToDecimals(pt.avg, 2)}
                      </div>
                    </td>
                  ))}
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    {roundToDecimals(server.ram.required, 2)} GB
                  </td>
                  <td
                    className={`px-3 py-3 font-semibold ${
                      server.ram.gap > 0 ? "text-rose-700" : "text-slate-500"
                    }`}
                  >
                    {server.ram.gap > 0
                      ? `+${roundToDecimals(server.ram.gap, 2)} GB`
                      : "0"}
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    {server.ram.recommendedSpec} GB
                  </td>
                  <td className="px-4 py-3 text-right">
                    <StatusPill status={server.ram.status} />
                  </td>
                </tr>

                {/* Per-Storage-Item Rows */}
                {server.storageItems.map((item, idx) => (
                  <tr
                    key={item.id ?? `${item.label}-${idx}`}
                    className="bg-slate-50/30"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {item.category} ·{" "}
                        {item.source === "MANUAL_LOGICAL"
                          ? "Manual Logical"
                          : item.source === "DYNATRACE_DISK"
                            ? "Dynatrace Disk"
                            : "Demo Disk"}{" "}
                        · {item.growthPct}%/yr
                        {item.retentionYears
                          ? ` · ${item.retentionYears}y ret.`
                          : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {item.installedGb} GB
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {roundToDecimals(item.currentAvgGb, 1)} /{" "}
                      <span className="font-semibold text-slate-900">
                        {roundToDecimals(item.currentPeakGb, 1)}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        {item.usedAvgPct}% / {item.usedPeakPct}%
                      </div>
                    </td>
                    {item.yearlyProjections.map((pt) => (
                      <td key={pt.year} className="px-3 py-2.5 text-slate-700">
                        {roundToDecimals(pt.peak, 1)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {roundToDecimals(item.requiredGb, 1)} GB
                    </td>
                    <td
                      className={`px-3 py-2.5 font-semibold ${
                        item.gapGb > 0 ? "text-amber-800" : "text-slate-500"
                      }`}
                    >
                      {item.gapGb > 0
                        ? `+${roundToDecimals(item.gapGb, 1)} GB`
                        : "0"}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {item.recommendedSpecGb} GB
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusPill status={item.status} />
                    </td>
                  </tr>
                ))}

                {/* Server Storage Total Row */}
                {server.storageItems.length > 0 && (
                  <tr className="bg-slate-100/70 font-semibold text-slate-900">
                    <td className="px-4 py-2.5">
                      Total Storage ({server.storageSummary.itemCount} items)
                    </td>
                    <td className="px-3 py-2.5">
                      {server.storageSummary.installedGb} GB
                    </td>
                    <td className="px-3 py-2.5">
                      {roundToDecimals(server.storageSummary.currentAvgGb, 1)} /{" "}
                      {roundToDecimals(server.storageSummary.currentPeakGb, 1)}
                    </td>
                    {server.storageSummary.yearlyProjections.map((pt) => (
                      <td key={pt.year} className="px-3 py-2.5">
                        {roundToDecimals(pt.peak, 1)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5">
                      {roundToDecimals(server.storageSummary.requiredGb, 1)} GB
                    </td>
                    <td
                      className={`px-3 py-2.5 ${
                        server.storageSummary.gapGb > 0
                          ? "text-amber-800"
                          : "text-slate-600"
                      }`}
                    >
                      {server.storageSummary.gapGb > 0
                        ? `+${roundToDecimals(server.storageSummary.gapGb, 1)} GB`
                        : "0"}
                    </td>
                    <td className="px-3 py-2.5">
                      {server.storageSummary.recommendedSpecGb} GB
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusPill status={server.storageSummary.status} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
