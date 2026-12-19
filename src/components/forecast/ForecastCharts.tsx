"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { ServerForecastResult } from "@/lib/capacity/types";

interface ForecastChartsProps {
  servers: ServerForecastResult[];
  forecastYears: number;
  storageTargetPct: number;
}

interface ChartPoint {
  label: string;
  projectedPeak: number;
  requiredCapacity: number;
}

export function ForecastCharts({
  servers,
  forecastYears,
  storageTargetPct,
}: ForecastChartsProps) {
  const [selectedHostId, setSelectedHostId] = useState<string>(
    servers[0]?.hostEntityId ?? "",
  );

  const activeServer = useMemo(
    () =>
      servers.find((s) => s.hostEntityId === selectedHostId) ?? servers[0],
    [servers, selectedHostId],
  );

  const chartData = useMemo(() => {
    if (!activeServer) {
      return { cpu: [], ram: [], storage: [] };
    }

    const cpuData: ChartPoint[] = [
      {
        label: "Current",
        projectedPeak: roundToDecimals(activeServer.cpu.currentPeak, 2),
        requiredCapacity: roundToDecimals(
          activeServer.cpu.currentPeak / (activeServer.cpu.targetPct / 100),
          2,
        ),
      },
      ...activeServer.cpu.yearlyProjections.map((pt) => ({
        label: `Y${pt.year}`,
        projectedPeak: roundToDecimals(pt.peak, 2),
        requiredCapacity: roundToDecimals(
          (pt.peak +
            (pt.year === forecastYears
              ? activeServer.cpu.unobservedBatchLoad
              : 0)) /
            (activeServer.cpu.targetPct / 100),
          2,
        ),
      })),
    ];

    const ramData: ChartPoint[] = [
      {
        label: "Current",
        projectedPeak: roundToDecimals(activeServer.ram.currentPeak, 2),
        requiredCapacity: roundToDecimals(
          activeServer.ram.currentPeak / (activeServer.ram.targetPct / 100),
          2,
        ),
      },
      ...activeServer.ram.yearlyProjections.map((pt) => ({
        label: `Y${pt.year}`,
        projectedPeak: roundToDecimals(pt.peak, 2),
        requiredCapacity: roundToDecimals(
          (pt.peak +
            (pt.year === forecastYears
              ? activeServer.ram.unobservedBatchLoad
              : 0)) /
            (activeServer.ram.targetPct / 100),
          2,
        ),
      })),
    ];

    const storageTarget =
      activeServer.storageItems[0]?.targetPct ?? storageTargetPct;
    const storageData: ChartPoint[] = [
      {
        label: "Current",
        projectedPeak: roundToDecimals(
          activeServer.storageSummary.currentPeakGb,
          1,
        ),
        requiredCapacity: roundToDecimals(
          activeServer.storageSummary.currentPeakGb / (storageTarget / 100),
          1,
        ),
      },
      ...activeServer.storageSummary.yearlyProjections.map((pt) => ({
        label: `Y${pt.year}`,
        projectedPeak: roundToDecimals(pt.peak, 1),
        requiredCapacity: roundToDecimals(pt.peak / (storageTarget / 100), 1),
      })),
    ];

    return { cpu: cpuData, ram: ramData, storage: storageData };
  }, [activeServer, forecastYears, storageTargetPct]);

  if (!activeServer) {
    return null;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Growth Projection vs. Installed Capacity
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Comparing Year 1–{forecastYears} projected peak demand and target
            required capacity against the dashed installed capacity ceiling.
          </p>
        </div>

        {/* Server Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {servers.map((srv) => (
            <button
              key={srv.hostEntityId}
              type="button"
              onClick={() => setSelectedHostId(srv.hostEntityId)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                srv.hostEntityId === activeServer.hostEntityId
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {srv.hostname}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* CPU Chart */}
        <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              CPU Projection (Cores)
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Installed: {activeServer.cpu.installed} Cores
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData.cpu}
                margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.ceil(
                        Math.max(dataMax, activeServer.cpu.installed) * 1.15,
                      ),
                  ]}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="projectedPeak"
                  name="Projected Peak"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="requiredCapacity"
                  name="Required (Target)"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
                <ReferenceLine
                  y={activeServer.cpu.installed}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: `Installed (${activeServer.cpu.installed})`,
                    position: "insideTopRight",
                    fill: "#dc2626",
                    fontSize: 10,
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* RAM Chart */}
        <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              RAM Projection (GB)
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Installed: {activeServer.ram.installed} GB
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData.ram}
                margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.ceil(
                        Math.max(dataMax, activeServer.ram.installed) * 1.15,
                      ),
                  ]}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="projectedPeak"
                  name="Projected Peak"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="requiredCapacity"
                  name="Required (Target)"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
                <ReferenceLine
                  y={activeServer.ram.installed}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: `Installed (${activeServer.ram.installed})`,
                    position: "insideTopRight",
                    fill: "#dc2626",
                    fontSize: 10,
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Storage Chart */}
        <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Total Storage Projection (GB)
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Installed: {activeServer.storageSummary.installedGb} GB
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData.storage}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.ceil(
                        Math.max(
                          dataMax,
                          activeServer.storageSummary.installedGb,
                          1,
                        ) * 1.15,
                      ),
                  ]}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="projectedPeak"
                  name="Projected Peak"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="requiredCapacity"
                  name="Required (Target)"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
                <ReferenceLine
                  y={activeServer.storageSummary.installedGb}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: `Installed (${activeServer.storageSummary.installedGb})`,
                    position: "insideTopRight",
                    fill: "#dc2626",
                    fontSize: 10,
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
