"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  HardDrive,
  Info,
  MemoryStick,
} from "lucide-react";
import { useMemo } from "react";
import {
  CapacityValidationError,
  calculateServerForecast,
} from "@/lib/capacity/engine";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { CapacityPolicyInput } from "@/lib/capacity/types";
import type { WizardServerDraft } from "./ProjectWizard";
import { StorageItemsEditor } from "./StorageItemsEditor";

interface ServerCriteriaCardProps {
  server: WizardServerDraft;
  policy: CapacityPolicyInput;
  onChange: (next: WizardServerDraft) => void;
}

export function ServerCriteriaCard({
  server,
  policy,
  onChange,
}: ServerCriteriaCardProps) {
  const { forecast, validationError } = useMemo(() => {
    try {
      const result = calculateServerForecast(
        {
          hostEntityId: server.hostEntityId,
          hostname: server.hostname,
          osType: server.osType,
          tierRole: server.tierRole,
          customTierLabel: server.customTierLabel,
          installedCpuCores: server.installedCpuCores,
          installedRamGb: server.installedRamGb,
          cpuAvgPct: server.cpuAvgPct,
          cpuPeakPct: server.cpuPeakPct,
          ramAvgPct: server.ramAvgPct,
          ramPeakPct: server.ramPeakPct,
          computeGrowthPct: server.computeGrowthPct,
          storageGrowthPct: server.storageGrowthPct,
          retentionYears: server.retentionYears,
          hasScheduler: server.hasScheduler,
          schedulerName: server.schedulerName,
          schedulerSchedule: server.schedulerSchedule,
          schedulerAlreadyInPeak: server.schedulerAlreadyInPeak,
          schedulerCpuCores: server.schedulerCpuCores,
          schedulerRamGb: server.schedulerRamGb,
          storageItems: server.storageItems.map((item) => ({
            id: item.id,
            source: item.source,
            category: item.category,
            label: item.label,
            installedGb: item.installedGb,
            usedAvgPct: item.usedAvgPct,
            usedPeakPct: item.usedPeakPct,
            growthPct: item.growthPct,
            retentionYears: item.retentionYears,
          })),
        },
        policy,
      );
      return { forecast: result, validationError: null };
    } catch (err) {
      return {
        forecast: null,
        validationError:
          err instanceof CapacityValidationError
            ? err.message
            : "Invalid server criteria values.",
      };
    }
  }, [server, policy]);

  function updateField<K extends keyof WizardServerDraft>(
    key: K,
    value: WizardServerDraft[K],
  ) {
    onChange({ ...server, [key]: value });
  }

  function handleToggleScheduler(enabled: boolean) {
    if (!enabled) {
      onChange({
        ...server,
        hasScheduler: false,
        schedulerName: null,
        schedulerSchedule: null,
        schedulerAlreadyInPeak: false,
        schedulerCpuCores: 0,
        schedulerRamGb: 0,
      });
    } else {
      onChange({
        ...server,
        hasScheduler: true,
      });
    }
  }

  function applyDefaultStorageGrowthToAllDisks() {
    onChange({
      ...server,
      storageItems: server.storageItems.map((item) => ({
        ...item,
        growthPct: server.storageGrowthPct,
      })),
    });
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Card Header + Instant Live Forecast Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {server.hostname}
            </h3>
            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 border border-teal-200">
              {server.tierRole}
              {server.tierRole === "CUSTOM" && server.customTierLabel
                ? `: ${server.customTierLabel}`
                : ""}
            </span>
            <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
              {server.osType ?? "UNKNOWN"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Installed: {server.installedCpuCores} Cores ·{" "}
            {server.installedRamGb} GB RAM ·{" "}
            {server.storageItems.reduce((s, d) => s + d.installedGb, 0)} GB
            Storage ({server.storageItems.length} items)
          </div>
        </div>

        {/* Live Client-Side Preview Status Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          {validationError ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Check Inputs
            </span>
          ) : forecast ? (
            <>
              {!forecast.needsAnyAction && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  OK (Keep Current Spec)
                </span>
              )}
              {forecast.needsComputeUpgrade && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 tabular-nums">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Upgrade Required ({forecast.cpu.recommendedSpec}C /{" "}
                  {forecast.ram.recommendedSpec}GB)
                </span>
              )}
              {forecast.needsStorageExpansion && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 tabular-nums">
                  <HardDrive className="h-3.5 w-3.5" />
                  Expand Storage (+
                  {roundToDecimals(forecast.storageSummary.gapGb, 1)} GB gap)
                </span>
              )}
            </>
          ) : null}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Live Telemetry & Year-N Preview Strip */}
        {forecast && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs tabular-nums">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Cpu className="h-3.5 w-3.5" /> CPU ({policy.forecastYears}Y)
                </span>
                <span>
                  Obs: {server.cpuAvgPct}% / {server.cpuPeakPct}%
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-semibold text-slate-900">
                  Req: {roundToDecimals(forecast.cpu.required, 2)} Cores
                </span>
                <span
                  className={
                    forecast.cpu.gap > 0
                      ? "font-semibold text-rose-700"
                      : "text-emerald-700 font-medium"
                  }
                >
                  {forecast.cpu.actionLabel}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium">
                  <MemoryStick className="h-3.5 w-3.5" /> RAM (
                  {policy.forecastYears}Y)
                </span>
                <span>
                  Obs: {server.ramAvgPct}% / {server.ramPeakPct}%
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-semibold text-slate-900">
                  Req: {roundToDecimals(forecast.ram.required, 2)} GB
                </span>
                <span
                  className={
                    forecast.ram.gap > 0
                      ? "font-semibold text-rose-700"
                      : "text-emerald-700 font-medium"
                  }
                >
                  {forecast.ram.actionLabel}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium">
                  <HardDrive className="h-3.5 w-3.5" /> Storage (
                  {policy.forecastYears}Y)
                </span>
                <span>
                  {forecast.storageSummary.itemsNeedingExpansionCount} of{" "}
                  {forecast.storageSummary.itemCount} expand
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-semibold text-slate-900">
                  Req: {roundToDecimals(forecast.storageSummary.requiredGb, 1)}{" "}
                  GB
                </span>
                <span
                  className={
                    forecast.storageSummary.gapGb > 0
                      ? "font-semibold text-amber-800"
                      : "text-emerald-700 font-medium"
                  }
                >
                  {forecast.storageSummary.actionLabel}
                </span>
              </div>
            </div>
          </div>
        )}

        {validationError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {validationError}
          </div>
        )}

        {/* Minimal Growth & Retention Criteria */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor={`computeGrowth-${server.hostEntityId}`}
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Compute Annual Growth (%)
            </label>
            <input
              id={`computeGrowth-${server.hostEntityId}`}
              type="number"
              min={0}
              max={500}
              step="1"
              value={server.computeGrowthPct}
              onChange={(e) =>
                updateField("computeGrowthPct", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor={`storageGrowth-${server.hostEntityId}`}
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Default Storage Growth (%)
              </label>
              {server.storageItems.length > 0 && (
                <button
                  type="button"
                  onClick={applyDefaultStorageGrowthToAllDisks}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  Apply to all disks
                </button>
              )}
            </div>
            <input
              id={`storageGrowth-${server.hostEntityId}`}
              type="number"
              min={0}
              max={500}
              step="1"
              value={server.storageGrowthPct}
              onChange={(e) =>
                updateField("storageGrowthPct", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor={`retention-${server.hostEntityId}`}
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Retention Policy (Years, Optional)
            </label>
            <input
              id={`retention-${server.hostEntityId}`}
              type="number"
              min={1}
              max={50}
              step="1"
              value={server.retentionYears ?? ""}
              onChange={(e) =>
                updateField(
                  "retentionYears",
                  e.target.value ? Number(e.target.value) : null,
                )
              }
              placeholder="e.g., 5"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        {/* Optional Per-Server Batch Scheduler Toggle */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={server.hasScheduler}
                onChange={(e) => handleToggleScheduler(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-700"
              />
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" />
                Has Scheduler / Batch Job on this server?
              </span>
            </label>
            <span className="text-xs text-slate-500">
              {server.hasScheduler
                ? server.schedulerAlreadyInPeak
                  ? "Documented (excluded from additive math)"
                  : `+${server.schedulerCpuCores} Cores / +${server.schedulerRamGb} GB added inside target divisor`
                : "No scheduler (default)"}
            </span>
          </div>

          {server.hasScheduler && (
            <div className="space-y-4 border-t border-slate-200 pt-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`schedName-${server.hostEntityId}`}
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Scheduler / Job Name
                  </label>
                  <input
                    id={`schedName-${server.hostEntityId}`}
                    type="text"
                    value={server.schedulerName ?? ""}
                    onChange={(e) =>
                      updateField("schedulerName", e.target.value || null)
                    }
                    placeholder="e.g., EOD BI-FAST Settlement Batch"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`schedWindow-${server.hostEntityId}`}
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Schedule Window
                  </label>
                  <input
                    id={`schedWindow-${server.hostEntityId}`}
                    type="text"
                    value={server.schedulerSchedule ?? ""}
                    onChange={(e) =>
                      updateField("schedulerSchedule", e.target.value || null)
                    }
                    placeholder="e.g., Daily 23:30 - 01:30 WIB"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Double-Count Guard Checkbox */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={server.schedulerAlreadyInPeak}
                    onChange={(e) =>
                      updateField("schedulerAlreadyInPeak", e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded border-amber-400 accent-teal-700"
                  />
                  <div className="text-xs text-amber-950">
                    <div className="font-semibold">
                      Already captured in Dynatrace observed peak?
                    </div>
                    <p className="mt-0.5 flex items-start gap-1 text-[11px] text-amber-900/90">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Check this if the batch job already ran during the
                        telemetry lookback window—its CPU/RAM load will be{" "}
                        <strong>excluded from additive math</strong> to prevent
                        double-counting. Leave unchecked only for new or
                        unobserved batch workloads.
                      </span>
                    </p>
                  </div>
                </label>
              </div>

              <div
                className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
                  server.schedulerAlreadyInPeak ? "opacity-65" : ""
                }`}
              >
                <div>
                  <label
                    htmlFor={`schedCpu-${server.hostEntityId}`}
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Additional CPU Cores{" "}
                    {server.schedulerAlreadyInPeak && "(Excluded from math)"}
                  </label>
                  <input
                    id={`schedCpu-${server.hostEntityId}`}
                    type="number"
                    min={0}
                    step="0.5"
                    value={server.schedulerCpuCores}
                    onChange={(e) =>
                      updateField("schedulerCpuCores", Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`schedRam-${server.hostEntityId}`}
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Additional RAM (GB){" "}
                    {server.schedulerAlreadyInPeak && "(Excluded from math)"}
                  </label>
                  <input
                    id={`schedRam-${server.hostEntityId}`}
                    type="number"
                    min={0}
                    step="1"
                    value={server.schedulerRamGb}
                    onChange={(e) =>
                      updateField("schedulerRamGb", Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Storage Mounts & Manual Logical Storage Editor */}
        <StorageItemsEditor
          items={server.storageItems}
          forecasts={forecast?.storageItems ?? []}
          defaultGrowthPct={server.storageGrowthPct}
          defaultRetentionYears={server.retentionYears}
          onChange={(nextItems) => updateField("storageItems", nextItems)}
        />
      </div>
    </article>
  );
}
