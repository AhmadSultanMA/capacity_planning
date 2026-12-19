"use client";

import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Save,
  Server,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";
import type {
  SuggestedTierRole,
  TelemetryDataSource,
  TelemetryHostSnapshot,
  TelemetryHostSummary,
} from "@/lib/telemetry/types";
import {
  HostPickerStep,
  type SelectedHostTierConfig,
} from "./HostPickerStep";
import { ProjectMetadataStep } from "./ProjectMetadataStep";

export interface WizardStorageItemDraft {
  localKey: string;
  id?: string;
  source: "DYNATRACE_DISK" | "DEMO_DISK" | "MANUAL_LOGICAL";
  category:
    | "OS_MOUNT"
    | "DB_DATA"
    | "DOCUMENT"
    | "AUDIT"
    | "LOG"
    | "BACKUP"
    | "OTHER";
  label: string;
  installedGb: number;
  usedAvgPct: number;
  usedPeakPct: number;
  growthPct: number;
  retentionYears: number | null;
}

export interface WizardServerDraft {
  hostEntityId: string;
  hostname: string;
  osType: string | null;
  tierRole: SuggestedTierRole;
  customTierLabel: string | null;
  installedCpuCores: number;
  installedRamGb: number;
  cpuAvgPct: number;
  cpuPeakPct: number;
  ramAvgPct: number;
  ramPeakPct: number;
  computeGrowthPct: number;
  storageGrowthPct: number;
  retentionYears: number | null;
  hasScheduler: boolean;
  schedulerName: string | null;
  schedulerSchedule: string | null;
  schedulerAlreadyInPeak: boolean;
  schedulerCpuCores: number;
  schedulerRamGb: number;
  storageItems: WizardStorageItemDraft[];
}

export interface WizardMetadataDraft {
  name: string;
  ownerUnit: string;
  picAsp: string;
  picIog: string;
  picIdg: string;
  picUser: string;
  forecastYears: number;
  lookbackDays: 7 | 30 | 90;
  peakMetricMode: "MAX" | "P95";
  cpuTargetPct: number;
  ramTargetPct: number;
  storageTargetPct: number;
  notes: string;
}

interface ProjectWizardProps {
  mode: "create" | "edit";
  projectId?: string;
}

interface LoadedProjectPayload {
  project: {
    id: string;
    name: string;
    ownerUnit: string;
    picAsp: string | null;
    picIog: string | null;
    picIdg: string | null;
    picUser: string | null;
    forecastYears: number;
    lookbackDays: number;
    peakMetricMode: "MAX" | "P95";
    dataSource: TelemetryDataSource;
    telemetryFetchedAt: string | null;
    cpuTargetPct: number;
    ramTargetPct: number;
    storageTargetPct: number;
    notes: string | null;
    servers: Array<{
      id: string;
      hostEntityId: string;
      hostname: string;
      osType: string | null;
      tierRole: SuggestedTierRole;
      customTierLabel: string | null;
      installedCpuCores: number;
      installedRamGb: number;
      cpuAvgPct: number;
      cpuPeakPct: number;
      ramAvgPct: number;
      ramPeakPct: number;
      computeGrowthPct: number;
      storageGrowthPct: number;
      retentionYears: number | null;
      hasScheduler: boolean;
      schedulerName: string | null;
      schedulerSchedule: string | null;
      schedulerAlreadyInPeak: boolean;
      schedulerCpuCores: number;
      schedulerRamGb: number;
      storageItems: Array<{
        id: string;
        source: "DYNATRACE_DISK" | "DEMO_DISK" | "MANUAL_LOGICAL";
        category:
          | "OS_MOUNT"
          | "DB_DATA"
          | "DOCUMENT"
          | "AUDIT"
          | "LOG"
          | "BACKUP"
          | "OTHER";
        label: string;
        installedGb: number;
        usedAvgPct: number;
        usedPeakPct: number;
        growthPct: number;
        retentionYears: number | null;
      }>;
    }>;
  };
}

function makeLocalKey(prefix: string, index: number): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ProjectWizard({ mode, projectId }: ProjectWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [metadata, setMetadata] = useState<WizardMetadataDraft>({
    name: "",
    ownerUnit: "",
    picAsp: "",
    picIog: "",
    picIdg: "",
    picUser: "",
    forecastYears: 3,
    lookbackDays: 30,
    peakMetricMode: "MAX",
    cpuTargetPct: 80,
    ramTargetPct: 80,
    storageTargetPct: 70,
    notes: "",
  });

  const [selectedHostIds, setSelectedHostIds] = useState<string[]>([]);
  const [tierConfigByHostId, setTierConfigByHostId] = useState<
    Record<string, SelectedHostTierConfig>
  >({});
  const [servers, setServers] = useState<WizardServerDraft[]>([]);
  const [dataSource, setDataSource] = useState<TelemetryDataSource>("DEMO");
  const [telemetryFetchedAt, setTelemetryFetchedAt] = useState<string | null>(
    null,
  );
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  const [fetchingSnapshot, setFetchingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const initializeWizard = useCallback(async () => {
    setInitializing(true);
    setInitError(null);
    try {
      if (mode === "create") {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (res.ok) {
          const settings = (await res.json()) as {
            defaultCpuTargetPct?: number;
            defaultRamTargetPct?: number;
            defaultStorageTargetPct?: number;
            effectiveDataSource?: TelemetryDataSource;
          };
          setMetadata((prev) => ({
            ...prev,
            cpuTargetPct: settings.defaultCpuTargetPct ?? 80,
            ramTargetPct: settings.defaultRamTargetPct ?? 80,
            storageTargetPct: settings.defaultStorageTargetPct ?? 70,
          }));
          if (settings.effectiveDataSource) {
            setDataSource(settings.effectiveDataSource);
          }
        }
      } else if (mode === "edit" && projectId) {
        const res = await fetch(`/api/projects/${projectId}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(
            res.status === 404
              ? "Project not found."
              : `Failed to load project (HTTP ${res.status}).`,
          );
        }
        const payload = (await res.json()) as LoadedProjectPayload;
        const p = payload.project;
        const normalizedLookback =
          p.lookbackDays === 7 || p.lookbackDays === 90 ? p.lookbackDays : 30;

        setMetadata({
          name: p.name,
          ownerUnit: p.ownerUnit,
          picAsp: p.picAsp ?? "",
          picIog: p.picIog ?? "",
          picIdg: p.picIdg ?? "",
          picUser: p.picUser ?? "",
          forecastYears: p.forecastYears,
          lookbackDays: normalizedLookback,
          peakMetricMode: p.peakMetricMode,
          cpuTargetPct: p.cpuTargetPct,
          ramTargetPct: p.ramTargetPct,
          storageTargetPct: p.storageTargetPct,
          notes: p.notes ?? "",
        });
        setDataSource(p.dataSource);
        setTelemetryFetchedAt(p.telemetryFetchedAt);

        const loadedServers: WizardServerDraft[] = p.servers.map((s) => ({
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
          storageItems: s.storageItems.map((item, idx) => ({
            localKey: makeLocalKey("saved-disk", idx),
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
        }));

        setServers(loadedServers);
        setSelectedHostIds(loadedServers.map((s) => s.hostEntityId));
        setTierConfigByHostId(
          Object.fromEntries(
            loadedServers.map((s) => [
              s.hostEntityId,
              {
                tierRole: s.tierRole,
                customTierLabel: s.customTierLabel ?? "",
              },
            ]),
          ),
        );
      }
    } catch (err) {
      setInitError(
        err instanceof Error ? err.message : "Failed to initialize wizard.",
      );
    } finally {
      setInitializing(false);
    }
  }, [mode, projectId]);

  useEffect(() => {
    void initializeWizard();
  }, [initializeWizard]);

  function handleToggleHost(host: TelemetryHostSummary) {
    setSnapshotError(null);
    setSelectedHostIds((prev) => {
      if (prev.includes(host.hostEntityId)) {
        return prev.filter((id) => id !== host.hostEntityId);
      }
      return [...prev, host.hostEntityId];
    });
    setTierConfigByHostId((prev) => {
      if (prev[host.hostEntityId]) return prev;
      return {
        ...prev,
        [host.hostEntityId]: {
          tierRole: host.suggestedTierRole,
          customTierLabel: "",
        },
      };
    });
  }

  function handleUpdateTierConfig(
    hostEntityId: string,
    next: SelectedHostTierConfig,
  ) {
    setTierConfigByHostId((prev) => ({
      ...prev,
      [hostEntityId]: next,
    }));
  }

  async function handleFetchSnapshotAndNext() {
    if (selectedHostIds.length === 0) return;

    setFetchingSnapshot(true);
    setSnapshotError(null);

    try {
      const response = await fetch("/api/telemetry/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostEntityIds: selectedHostIds,
          lookbackDays: metadata.lookbackDays,
          peakMetricMode: metadata.peakMetricMode,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errBody.error ??
            `Failed to fetch telemetry snapshot (HTTP ${response.status}).`,
        );
      }

      const envelope = (await response.json()) as {
        dataSource: TelemetryDataSource;
        fallbackReason?: string;
        fetchedAt: string;
        snapshots: TelemetryHostSnapshot[];
      };

      const snapshotById = new Map(
        envelope.snapshots.map((snap) => [snap.hostEntityId, snap]),
      );
      const existingById = new Map(servers.map((s) => [s.hostEntityId, s]));

      const mergedServers: WizardServerDraft[] = [];

      for (const hostId of selectedHostIds) {
        const snap = snapshotById.get(hostId);
        const existing = existingById.get(hostId);
        const tierCfg = tierConfigByHostId[hostId];

        if (snap) {
          const existingAutoByLabel = new Map(
            (existing?.storageItems ?? [])
              .filter((item) => item.source !== "MANUAL_LOGICAL")
              .map((item) => [item.label.trim().toLowerCase(), item]),
          );
          const existingManualItems = (existing?.storageItems ?? []).filter(
            (item) => item.source === "MANUAL_LOGICAL",
          );

          const refreshedAutoDisks: WizardStorageItemDraft[] = snap.disks.map(
            (disk, idx) => {
              const prevDisk = existingAutoByLabel.get(
                disk.mountLabel.trim().toLowerCase(),
              );
              return {
                localKey: prevDisk?.localKey ?? makeLocalKey("disk", idx),
                id: prevDisk?.id,
                source: disk.source,
                category: prevDisk?.category ?? disk.suggestedCategory,
                label: disk.mountLabel,
                installedGb: disk.installedGb,
                usedAvgPct: disk.usedAvgPct,
                usedPeakPct: disk.usedPeakPct,
                growthPct:
                  prevDisk?.growthPct ?? existing?.storageGrowthPct ?? 20,
                retentionYears:
                  prevDisk?.retentionYears ?? existing?.retentionYears ?? null,
              };
            },
          );

          mergedServers.push({
            hostEntityId: snap.hostEntityId,
            hostname: snap.hostname,
            osType: snap.osType,
            tierRole:
              tierCfg?.tierRole ?? existing?.tierRole ?? snap.suggestedTierRole,
            customTierLabel:
              (tierCfg?.tierRole ?? existing?.tierRole) === "CUSTOM"
                ? tierCfg?.customTierLabel?.trim() ||
                  existing?.customTierLabel ||
                  null
                : null,
            installedCpuCores: snap.installedCpuCores,
            installedRamGb: snap.installedRamGb,
            cpuAvgPct: snap.cpuAvgPct,
            cpuPeakPct: snap.cpuPeakPct,
            ramAvgPct: snap.ramAvgPct,
            ramPeakPct: snap.ramPeakPct,
            computeGrowthPct: existing?.computeGrowthPct ?? 20,
            storageGrowthPct: existing?.storageGrowthPct ?? 20,
            retentionYears: existing?.retentionYears ?? null,
            hasScheduler: existing?.hasScheduler ?? false,
            schedulerName: existing?.schedulerName ?? null,
            schedulerSchedule: existing?.schedulerSchedule ?? null,
            schedulerAlreadyInPeak: existing?.schedulerAlreadyInPeak ?? false,
            schedulerCpuCores: existing?.schedulerCpuCores ?? 0,
            schedulerRamGb: existing?.schedulerRamGb ?? 0,
            storageItems: [...refreshedAutoDisks, ...existingManualItems],
          });
        } else if (existing) {
          // Keep previously saved server snapshot intact if hostEntityId isn't in the active provider
          mergedServers.push({
            ...existing,
            tierRole: tierCfg?.tierRole ?? existing.tierRole,
            customTierLabel:
              (tierCfg?.tierRole ?? existing.tierRole) === "CUSTOM"
                ? tierCfg?.customTierLabel?.trim() ||
                  existing.customTierLabel ||
                  null
                : null,
          });
        }
      }

      if (mergedServers.length === 0) {
        throw new Error(
          "No telemetry snapshots returned for the selected hosts.",
        );
      }

      setServers(mergedServers);
      if (envelope.snapshots.length > 0) {
        setDataSource(envelope.dataSource);
        setTelemetryFetchedAt(envelope.fetchedAt);
      }
      setFallbackReason(envelope.fallbackReason ?? null);
      setStep(3);
    } catch (err) {
      setSnapshotError(
        err instanceof Error
          ? err.message
          : "Unable to fetch telemetry snapshot.",
      );
    } finally {
      setFetchingSnapshot(false);
    }
  }

  async function handleSaveProject() {
    setSaving(true);
    setSaveError(null);

    const payload = {
      name: metadata.name.trim(),
      ownerUnit: metadata.ownerUnit.trim(),
      picAsp: metadata.picAsp.trim() || null,
      picIog: metadata.picIog.trim() || null,
      picIdg: metadata.picIdg.trim() || null,
      picUser: metadata.picUser.trim() || null,
      forecastYears: metadata.forecastYears,
      lookbackDays: metadata.lookbackDays,
      peakMetricMode: metadata.peakMetricMode,
      dataSource,
      telemetryFetchedAt: telemetryFetchedAt ?? new Date().toISOString(),
      cpuTargetPct: metadata.cpuTargetPct,
      ramTargetPct: metadata.ramTargetPct,
      storageTargetPct: metadata.storageTargetPct,
      notes: metadata.notes.trim() || null,
      servers: servers.map((s) => ({
        hostEntityId: s.hostEntityId,
        hostname: s.hostname,
        osType: s.osType,
        tierRole: s.tierRole,
        customTierLabel: s.tierRole === "CUSTOM" ? s.customTierLabel : null,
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
        schedulerName: s.hasScheduler ? s.schedulerName : null,
        schedulerSchedule: s.hasScheduler ? s.schedulerSchedule : null,
        schedulerAlreadyInPeak: s.hasScheduler
          ? s.schedulerAlreadyInPeak
          : false,
        schedulerCpuCores: s.hasScheduler ? s.schedulerCpuCores : 0,
        schedulerRamGb: s.hasScheduler ? s.schedulerRamGb : 0,
        storageItems: s.storageItems.map((item) => ({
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
    };

    try {
      const endpoint =
        mode === "edit" && projectId
          ? `/api/projects/${projectId}`
          : "/api/projects";
      const method = mode === "edit" ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        project?: { id: string };
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!res.ok || !data.project?.id) {
        const msg =
          data.issues?.[0]?.message ?? data.error ?? "Failed to save project.";
        throw new Error(msg);
      }

      router.push(`/projects/${data.project.id}`);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save project.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (initializing) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs animate-pulse space-y-4">
        <div className="h-6 w-56 rounded bg-slate-200" />
        <div className="h-32 w-full rounded bg-slate-100" />
      </div>
    );
  }

  if (initError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 space-y-3">
        <div className="font-semibold">{initError}</div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-900 underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Stepper */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {mode === "edit"
              ? `Edit Capacity Plan: ${metadata.name || "Project"}`
              : "Add Capacity Planning Project"}
          </h1>
        </div>

        {/* 3-Step Indicator */}
        <ol className="flex items-center gap-2 text-xs font-medium">
          {[
            { num: 1, label: "Metadata & Policy" },
            { num: 2, label: "Select Hosts" },
            { num: 3, label: "Server Criteria" },
          ].map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <li
                key={item.num}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${
                  isCurrent
                    ? "border-teal-700 bg-teal-700 text-white"
                    : isDone
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <span className="tabular-nums">{item.num}.</span>
                )}
                <span>{item.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Active Step */}
      {step === 1 && (
        <ProjectMetadataStep
          value={metadata}
          onChange={setMetadata}
          onNext={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <HostPickerStep
          selectedHostIds={selectedHostIds}
          tierConfigByHostId={tierConfigByHostId}
          existingServers={servers}
          lookbackDays={metadata.lookbackDays}
          peakMetricMode={metadata.peakMetricMode}
          fetchingSnapshot={fetchingSnapshot}
          snapshotError={snapshotError}
          onToggleHost={handleToggleHost}
          onUpdateTierConfig={handleUpdateTierConfig}
          onBack={() => setStep(1)}
          onFetchSnapshotAndNext={() => void handleFetchSnapshotAndNext()}
        />
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  3. Telemetry Snapshot Preview ({servers.length}{" "}
                  {servers.length === 1 ? "Server" : "Servers"})
                </h2>
                <DataSourceBadge dataSource={dataSource} size="sm" />
              </div>
              {fallbackReason && (
                <p className="text-xs text-amber-800">{fallbackReason}</p>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Hostname &amp; Tier</th>
                    <th className="px-4 py-3">Installed CPU / RAM</th>
                    <th className="px-4 py-3">CPU Avg / Peak</th>
                    <th className="px-4 py-3">RAM Avg / Peak</th>
                    <th className="px-4 py-3">Disks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {servers.map((server) => (
                    <tr key={server.hostEntityId}>
                      <td className="px-4 py-3">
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
                      <td className="px-4 py-3 text-slate-700">
                        {server.installedCpuCores} Cores /{" "}
                        {server.installedRamGb} GB
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {server.cpuAvgPct}% /{" "}
                        <span className="font-semibold text-slate-900">
                          {server.cpuPeakPct}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {server.ramAvgPct}% /{" "}
                        <span className="font-semibold text-slate-900">
                          {server.ramPeakPct}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {server.storageItems.length} mounts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {saveError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {saveError}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Host Picker
            </button>

            <button
              type="button"
              onClick={() => void handleSaveProject()}
              disabled={saving}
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
                  ? "Save Changes"
                  : "Create Capacity Plan"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
