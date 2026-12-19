"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  FileDown,
  Loader2,
  Pencil,
  RefreshCw,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ForecastCharts } from "@/components/forecast/ForecastCharts";
import { ForecastTable } from "@/components/forecast/ForecastTable";
import { FormulaDrawer } from "@/components/forecast/FormulaDrawer";
import { SpecRecommendationTable } from "@/components/forecast/SpecRecommendationTable";
import { SummaryKpiCards } from "@/components/forecast/SummaryKpiCards";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";
import type { ProjectForecastResult } from "@/lib/capacity/types";

interface ProjectDetailRecord {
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
  dataSource: "DEMO" | "DYNATRACE";
  telemetryFetchedAt: string | null;
  cpuTargetPct: number;
  ramTargetPct: number;
  storageTargetPct: number;
  notes: string | null;
  updatedAt: string;
}

interface ProjectDetailPayload {
  project: ProjectDetailRecord;
  forecast: ProjectForecastResult | null;
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id;

  const [data, setData] = useState<ProjectDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshBanner, setRefreshBanner] = useState<{
    type: "info" | "warning" | "error";
    text: string;
  } | null>(null);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(
          res.status === 404
            ? "Capacity planning project not found."
            : `Failed to load project (HTTP ${res.status}).`,
        );
      }
      const payload = (await res.json()) as ProjectDetailPayload;
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  async function handleRefreshTelemetry() {
    if (!projectId) return;
    setRefreshing(true);
    setRefreshBanner(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/refresh-telemetry`, {
        method: "POST",
      });
      const payload = (await res.json()) as ProjectDetailPayload & {
        error?: string;
        fallbackReason?: string;
        refreshedServerCount?: number;
        unmatchedHostEntityIds?: string[];
      };

      if (!res.ok) {
        throw new Error(payload.error ?? "Failed to refresh telemetry.");
      }

      setData({
        project: payload.project,
        forecast: payload.forecast,
      });

      const refreshedCount = payload.refreshedServerCount ?? 0;
      const unmatched = payload.unmatchedHostEntityIds ?? [];

      if (refreshedCount === 0) {
        setRefreshBanner({
          type: "warning",
          text: `No matching hosts found in the active data source (${unmatched.length} unmatched). Existing telemetry snapshot was preserved.`,
        });
      } else if (payload.fallbackReason) {
        setRefreshBanner({
          type: "warning",
          text: `Refreshed ${refreshedCount} server(s) in Demo Mode fallback: ${payload.fallbackReason}`,
        });
      } else {
        setRefreshBanner({
          type: "info",
          text: `Telemetry refreshed for ${refreshedCount} server(s). Growth rates, manual storage items, and scheduler settings were preserved.`,
        });
      }
    } catch (err) {
      setRefreshBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to refresh project telemetry.",
      });
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-72 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="h-28 rounded-xl bg-slate-200" />
          <div className="h-28 rounded-xl bg-slate-200" />
          <div className="h-28 rounded-xl bg-slate-200" />
          <div className="h-28 rounded-xl bg-slate-200" />
        </div>
        <div className="h-64 rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 space-y-3">
        <div className="font-semibold">{error ?? "Project not found."}</div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects Dashboard
        </Link>
      </div>
    );
  }

  const { project, forecast } = data;

  return (
    <div className="space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {project.name}
            </h1>
            <DataSourceBadge dataSource={project.dataSource} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{project.ownerUnit}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefreshTelemetry()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {refreshing ? "Refreshing..." : "Refresh Telemetry"}
          </button>

          <Link
            href={`/projects/${project.id}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit Criteria
          </Link>

          <a
            href={`/api/projects/${project.id}/export/pdf`}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-800 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Export PDF
          </a>
        </div>
      </div>

      {/* Provenance & Policy Metadata Strip */}
      <div
        className={`rounded-xl border p-4 text-xs space-y-2 ${
          project.dataSource === "DYNATRACE"
            ? "border-emerald-200 bg-emerald-50/50 text-emerald-950"
            : "border-amber-200 bg-amber-50/70 text-amber-950"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Calendar className="h-3.5 w-3.5" />
              {project.dataSource === "DYNATRACE"
                ? "Live Dynatrace Snapshot"
                : "DEMO / SIMULATED DATA Snapshot"}
              {project.telemetryFetchedAt
                ? ` · Fetched ${new Date(project.telemetryFetchedAt).toLocaleString()}`
                : ""}
            </span>
            <span>
              Window: <strong>{project.lookbackDays}d</strong> (
              <strong>{project.peakMetricMode}</strong>)
            </span>
            <span>
              Horizon: <strong>{project.forecastYears} Years</strong>
            </span>
          </div>

          <div className="font-medium tabular-nums">
            Policy Targets: CPU {project.cpuTargetPct}% · RAM{" "}
            {project.ramTargetPct}% · Storage {project.storageTargetPct}%
            (1-Server Baseline)
          </div>
        </div>

        {(project.picAsp ||
          project.picIog ||
          project.picIdg ||
          project.picUser) && (
          <div className="flex flex-wrap items-center gap-4 border-t border-current/15 pt-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Users className="h-3.5 w-3.5" /> PIC Contacts:
            </span>
            {project.picAsp && (
              <span>
                ASP: <strong>{project.picAsp}</strong>
              </span>
            )}
            {project.picIog && (
              <span>
                IOG: <strong>{project.picIog}</strong>
              </span>
            )}
            {project.picIdg && (
              <span>
                IDG: <strong>{project.picIdg}</strong>
              </span>
            )}
            {project.picUser && (
              <span>
                User: <strong>{project.picUser}</strong>
              </span>
            )}
          </div>
        )}

        {project.notes && (
          <div className="border-t border-current/15 pt-2 text-[11px] opacity-90">
            <strong>Notes:</strong> {project.notes}
          </div>
        )}
      </div>

      {refreshBanner && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            refreshBanner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : refreshBanner.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{refreshBanner.text}</span>
        </div>
      )}

      {forecast ? (
        <>
          <SummaryKpiCards
            summary={forecast.summary}
            forecastYears={project.forecastYears}
          />

          <SpecRecommendationTable
            servers={forecast.servers}
            forecastYears={project.forecastYears}
          />

          <ForecastCharts
            servers={forecast.servers}
            forecastYears={project.forecastYears}
            storageTargetPct={forecast.policy.storageTargetPct}
          />

          <ForecastTable
            servers={forecast.servers}
            forecastYears={project.forecastYears}
          />

          <FormulaDrawer policy={forecast.policy} />
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          This project has no servers configured yet. Click{" "}
          <Link
            href={`/projects/${project.id}/edit`}
            className="font-semibold text-teal-700 underline"
          >
            Edit Criteria
          </Link>{" "}
          to add hosts.
        </div>
      )}
    </div>
  );
}
