"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Cpu,
  Loader2,
  MemoryStick,
  RefreshCw,
  Search,
  Server,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";
import type {
  SuggestedTierRole,
  TelemetryDataSource,
  TelemetryHostSummary,
} from "@/lib/telemetry/types";
import type { WizardServerDraft } from "./ProjectWizard";

export interface SelectedHostTierConfig {
  tierRole: SuggestedTierRole;
  customTierLabel: string;
}

interface HostPickerStepProps {
  selectedHostIds: string[];
  tierConfigByHostId: Record<string, SelectedHostTierConfig>;
  existingServers: WizardServerDraft[];
  lookbackDays: 7 | 30 | 90;
  peakMetricMode: "MAX" | "P95";
  fetchingSnapshot: boolean;
  snapshotError: string | null;
  onToggleHost: (host: TelemetryHostSummary) => void;
  onUpdateTierConfig: (
    hostEntityId: string,
    next: SelectedHostTierConfig,
  ) => void;
  onBack: () => void;
  onFetchSnapshotAndNext: () => void;
}

type TierFilter = "ALL" | SuggestedTierRole;

export function HostPickerStep({
  selectedHostIds,
  tierConfigByHostId,
  existingServers,
  lookbackDays,
  peakMetricMode,
  fetchingSnapshot,
  snapshotError,
  onToggleHost,
  onUpdateTierConfig,
  onBack,
  onFetchSnapshotAndNext,
}: HostPickerStepProps) {
  const [hosts, setHosts] = useState<TelemetryHostSummary[]>([]);
  const [dataSource, setDataSource] = useState<TelemetryDataSource>("DEMO");
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [loadingHosts, setLoadingHosts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");

  const loadHosts = useCallback(async () => {
    setLoadingHosts(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/telemetry/hosts", {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`Failed to load host inventory (HTTP ${response.status}).`);
      }
      const data = (await response.json()) as {
        dataSource: TelemetryDataSource;
        fallbackReason?: string;
        hosts: TelemetryHostSummary[];
      };
      setDataSource(data.dataSource);
      setFallbackReason(data.fallbackReason ?? null);
      setHosts(data.hosts ?? []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load host inventory from telemetry provider.",
      );
    } finally {
      setLoadingHosts(false);
    }
  }, []);

  useEffect(() => {
    void loadHosts();
  }, [loadHosts]);

  // Merge any previously saved project servers that aren't in the active catalog
  // (e.g., created in Live Dynatrace and edited while in Demo Mode) so they stay selectable.
  const combinedHosts = useMemo(() => {
    const catalogIds = new Set(hosts.map((h) => h.hostEntityId));
    const syntheticFromSaved: TelemetryHostSummary[] = existingServers
      .filter((s) => !catalogIds.has(s.hostEntityId))
      .map((s) => ({
        hostEntityId: s.hostEntityId,
        hostname: s.hostname,
        displayName: s.hostname,
        osType: s.osType,
        installedCpuCores: s.installedCpuCores,
        installedRamGb: s.installedRamGb,
        tags: ["saved-project-host"],
        managementZones: ["Saved Snapshot"],
        suggestedTierRole: s.tierRole,
      }));
    return [...syntheticFromSaved, ...hosts];
  }, [hosts, existingServers]);

  const filteredHosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedHosts.filter((host) => {
      if (tierFilter !== "ALL" && host.suggestedTierRole !== tierFilter) {
        return false;
      }
      if (!q) return true;
      return [
        host.hostname,
        host.hostEntityId,
        host.osType ?? "",
        host.suggestedTierRole,
        ...host.tags,
        ...host.managementZones,
      ].some((field) => field.toLowerCase().includes(q));
    });
  }, [combinedHosts, searchQuery, tierFilter]);

  const selectedSet = useMemo(
    () => new Set(selectedHostIds),
    [selectedHostIds],
  );

  return (
    <div className="space-y-5">
      {/* Provenance Banner */}
      <div
        className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
          dataSource === "DYNATRACE"
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
            : "border-amber-200 bg-amber-50/80 text-amber-900"
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <DataSourceBadge dataSource={dataSource} size="sm" />
            <span className="text-xs font-semibold">
              {dataSource === "DYNATRACE"
                ? "Discovering live hosts from Dynatrace Environment API v2"
                : "Discovering simulated enterprise hosts (Demo Mode)"}
            </span>
          </div>
          {fallbackReason && (
            <p className="text-xs opacity-90">{fallbackReason}</p>
          )}
          <p className="text-xs opacity-80">
            Selected hosts will pull {lookbackDays}-day {peakMetricMode} CPU,
            RAM, and disk utilization automatically when you continue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHosts()}
          disabled={loadingHosts}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-current/20 bg-white/80 px-3 py-1.5 text-xs font-medium hover:bg-white disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingHosts ? "animate-spin" : ""}`}
          />
          Reload Hosts
        </button>
      </div>

      {/* Search & Tier Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search hostname, OS, tag, or management zone..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "APP", "BACKEND", "DATABASE", "CUSTOM"] as const).map(
            (tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tierFilter === tier
                    ? "bg-teal-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tier === "ALL" ? "All Tiers" : tier}
              </button>
            ),
          )}
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {loadError}
        </div>
      )}

      {/* Host List */}
      {loadingHosts ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs animate-pulse space-y-3">
          <div className="h-12 rounded bg-slate-100" />
          <div className="h-12 rounded bg-slate-100" />
          <div className="h-12 rounded bg-slate-100" />
        </div>
      ) : filteredHosts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-xs">
          No hosts match your search filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredHosts.map((host) => {
            const isSelected = selectedSet.has(host.hostEntityId);
            const tierConfig = tierConfigByHostId[host.hostEntityId] ?? {
              tierRole: host.suggestedTierRole,
              customTierLabel: "",
            };

            return (
              <div
                key={host.hostEntityId}
                className={`rounded-xl border p-4 transition-all ${
                  isSelected
                    ? "border-teal-600 bg-teal-50/30 ring-1 ring-teal-600"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleHost(host)}
                    aria-label={`Select host ${host.hostname}`}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      isSelected
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-300 bg-white hover:border-teal-600"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleHost(host)}
                        className="truncate text-left text-sm font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {host.hostname}
                      </button>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {host.osType ?? "UNKNOWN"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Cpu className="h-3.5 w-3.5 text-slate-400" />
                        {host.installedCpuCores !== null
                          ? `${host.installedCpuCores} Cores`
                          : "CPU via snapshot"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MemoryStick className="h-3.5 w-3.5 text-slate-400" />
                        {host.installedRamGb !== null
                          ? `${host.installedRamGb} GB RAM`
                          : "RAM via snapshot"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Server className="h-3 w-3" />
                        {host.hostEntityId}
                      </span>
                    </div>

                    {(host.managementZones.length > 0 ||
                      host.tags.length > 0) && (
                      <div className="flex flex-wrap gap-1">
                        {host.managementZones.map((mz) => (
                          <span
                            key={mz}
                            className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                          >
                            {mz}
                          </span>
                        ))}
                        {host.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Tier Role Selector when host is selected */}
                    {isSelected && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-teal-200/70 pt-2.5">
                        <label
                          htmlFor={`tier-${host.hostEntityId}`}
                          className="text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                        >
                          Server Tier:
                        </label>
                        <select
                          id={`tier-${host.hostEntityId}`}
                          value={tierConfig.tierRole}
                          onChange={(e) =>
                            onUpdateTierConfig(host.hostEntityId, {
                              ...tierConfig,
                              tierRole: e.target.value as SuggestedTierRole,
                            })
                          }
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="APP">APP</option>
                          <option value="BACKEND">BACKEND</option>
                          <option value="DATABASE">DATABASE</option>
                          <option value="CUSTOM">CUSTOM</option>
                        </select>

                        {tierConfig.tierRole === "CUSTOM" && (
                          <input
                            type="text"
                            value={tierConfig.customTierLabel}
                            onChange={(e) =>
                              onUpdateTierConfig(host.hostEntityId, {
                                ...tierConfig,
                                customTierLabel: e.target.value,
                              })
                            }
                            placeholder="Custom tier label (e.g., Kafka)"
                            className="flex-1 min-w-[140px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {snapshotError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{snapshotError}</span>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onBack}
          disabled={fetchingSnapshot}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Metadata
        </button>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-600">
            {selectedHostIds.length}{" "}
            {selectedHostIds.length === 1 ? "host" : "hosts"} selected
          </span>
          <button
            type="button"
            onClick={onFetchSnapshotAndNext}
            disabled={selectedHostIds.length === 0 || fetchingSnapshot}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            {fetchingSnapshot ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Fetching Telemetry Snapshot...
              </>
            ) : (
              <>
                Fetch Snapshot &amp; Continue
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
