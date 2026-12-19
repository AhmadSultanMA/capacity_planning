"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Save,
  Server,
} from "lucide-react";
import { useMemo } from "react";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";
import { calculateProjectForecast } from "@/lib/capacity/engine";
import type { CapacityPolicyInput } from "@/lib/capacity/types";
import type { TelemetryDataSource } from "@/lib/telemetry/types";
import type { WizardServerDraft } from "./ProjectWizard";
import { ServerCriteriaCard } from "./ServerCriteriaCard";

interface ServerCriteriaStepProps {
  mode: "create" | "edit";
  servers: WizardServerDraft[];
  policy: CapacityPolicyInput;
  dataSource: TelemetryDataSource;
  fallbackReason: string | null;
  saving: boolean;
  saveError: string | null;
  onChangeServers: (next: WizardServerDraft[]) => void;
  onBack: () => void;
  onSave: () => void;
}

export function ServerCriteriaStep({
  mode,
  servers,
  policy,
  dataSource,
  fallbackReason,
  saving,
  saveError,
  onChangeServers,
  onBack,
  onSave,
}: ServerCriteriaStepProps) {
  const { projectPreview, hasValidationIssue } = useMemo(() => {
    try {
      const result = calculateProjectForecast({
        forecastYears: policy.forecastYears,
        cpuTargetPct: policy.cpuTargetPct,
        ramTargetPct: policy.ramTargetPct,
        storageTargetPct: policy.storageTargetPct,
        servers: servers.map((s) => ({
          hostEntityId: s.hostEntityId,
          hostname: s.hostname,
          osType: s.osType,
          tierRole: s.tierRole,
          customTierLabel: s.customTierLabel,
          installedCpuCores: s.installedCpuCores,
          installedRamGb: s.installedRamGb,
          cpuAvgPct: s.cpuAvgPct,
          cpuPeakPct: s.cpuPeakPct,
          ramAvgPct: s.ramAvgPct,
          ramPeakPct: s.ramPeakPct,
          computeGrowthPct: s.computeGrowthPct,
          storageGrowthPct: s.storageGrowthPct,
          retentionYears: s.retentionYears,
          hasScheduler: s.hasScheduler,
          schedulerName: s.schedulerName,
          schedulerSchedule: s.schedulerSchedule,
          schedulerAlreadyInPeak: s.schedulerAlreadyInPeak,
          schedulerCpuCores: s.schedulerCpuCores,
          schedulerRamGb: s.schedulerRamGb,
          storageItems: s.storageItems.map((item) => ({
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
        })),
      });
      return { projectPreview: result, hasValidationIssue: false };
    } catch {
      return { projectPreview: null, hasValidationIssue: true };
    }
  }, [servers, policy]);

  function handleUpdateServer(index: number, nextServer: WizardServerDraft) {
    const next = [...servers];
    next[index] = nextServer;
    onChangeServers(next);
  }

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Server className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              3. Server Growth, Storage &amp; Optional Scheduler Criteria (
              {servers.length} {servers.length === 1 ? "Server" : "Servers"})
            </h2>
            <DataSourceBadge dataSource={dataSource} size="sm" />
          </div>
          <p className="text-xs text-slate-600">
            Adjust annual growth rates, add optional manual logical storage, or
            enable batch schedulers only for servers that run scheduled jobs.
          </p>
          {fallbackReason && (
            <p className="text-xs text-amber-800">{fallbackReason}</p>
          )}
        </div>

        {/* Live Project-Level Preview Pill */}
        {projectPreview ? (
          projectPreview.summary.overallStatus === "ACTION_REQUIRED" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4" />
              {projectPreview.summary.serversNeedingActionCount} of{" "}
              {projectPreview.summary.serverCount} servers need action
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              All {projectPreview.summary.serverCount} servers within target
              (OK)
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
            <AlertTriangle className="h-4 w-4" />
            Fix validation errors before saving
          </span>
        )}
      </div>

      {/* Per-Server Criteria Cards */}
      <div className="space-y-4">
        {servers.map((server, idx) => (
          <ServerCriteriaCard
            key={server.hostEntityId}
            server={server}
            policy={policy}
            onChange={(nextServer) => handleUpdateServer(idx, nextServer)}
          />
        ))}
      </div>

      {saveError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Host Picker
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={saving || hasValidationIssue}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving
            ? "Saving..."
            : mode === "edit"
              ? "Save Changes & View Forecast"
              : "Create Project & View Forecast"}
        </button>
      </div>
    </div>
  );
}
