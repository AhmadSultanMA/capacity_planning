"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";

interface ProjectSummaryItem {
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
  serverCount: number;
  serversNeedingActionCount: number;
  serversNeedingComputeUpgradeCount: number;
  serversNeedingStorageExpansionCount: number;
  overallStatus: "OK" | "ACTION_REQUIRED";
  updatedAt: string;
}

type StatusFilter = "ALL" | "ACTION_REQUIRED" | "OK";

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ProjectDashboard() {
  const [projects, setProjects] = useState<ProjectSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummaryItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to fetch projects (HTTP ${response.status}).`);
      }
      const data = (await response.json()) as {
        projects: ProjectSummaryItem[];
      };
      setProjects(data.projects ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load capacity planning projects.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      if (statusFilter !== "ALL" && project.overallStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        project.name,
        project.ownerUnit,
        project.picAsp ?? "",
        project.picIog ?? "",
        project.picIdg ?? "",
        project.picUser ?? "",
      ].some((field) => field.toLowerCase().includes(q));
    });
  }, [projects, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const totalProjects = projects.length;
    const totalServers = projects.reduce((sum, p) => sum + p.serverCount, 0);
    const needingAction = projects.filter(
      (p) => p.overallStatus === "ACTION_REQUIRED",
    ).length;
    const healthy = totalProjects - needingAction;
    return { totalProjects, totalServers, needingAction, healthy };
  }, [projects]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(`Delete failed (HTTP ${response.status}).`);
      }
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete project.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Capacity Planning Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track post-release server utilization, 1–5 year peak projections,
            and procurement upgrade recommendations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadProjects()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Project
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Total Projects
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-semibold tabular-nums text-slate-900">
              {stats.totalProjects}
            </span>
            <span className="text-xs text-slate-500">Tracked apps</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Monitored Servers
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-semibold tabular-nums text-slate-900">
              {stats.totalServers}
            </span>
            <Server className="h-4 w-4 text-slate-400" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Upgrade Needed
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`text-3xl font-semibold tabular-nums ${
                stats.needingAction > 0 ? "text-rose-700" : "text-slate-900"
              }`}
            >
              {stats.needingAction}
            </span>
            <AlertTriangle
              className={`h-4 w-4 ${
                stats.needingAction > 0 ? "text-rose-500" : "text-slate-300"
              }`}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Within Target (OK)
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-semibold tabular-nums text-emerald-700">
              {stats.healthy}
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by application name, owner unit, or PIC..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { key: "ALL", label: "All" },
              { key: "ACTION_REQUIRED", label: "Upgrade Needed" },
              { key: "OK", label: "OK" },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setStatusFilter(option.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === option.key
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadProjects()}
            className="font-medium underline hover:text-rose-950"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Project Table / Empty State */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="space-y-3 animate-pulse">
            <div className="h-4 w-1/3 rounded bg-slate-200" />
            <div className="h-10 w-full rounded bg-slate-100" />
            <div className="h-10 w-full rounded bg-slate-100" />
            <div className="h-10 w-full rounded bg-slate-100" />
          </div>
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
            <Server className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            No capacity planning projects yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Create your first post-release capacity plan using Live Dynatrace or
            simulated Demo Mode hosts, or run{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
              npm run db:seed
            </code>{" "}
            to load the sample project.
          </p>
          <div className="mt-6">
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Add Project
            </Link>
          </div>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <p className="text-sm font-medium text-slate-700">
            No projects match your current search or filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("ALL");
            }}
            className="mt-3 text-xs font-medium text-teal-700 hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Application &amp; Owner Unit</th>
                  <th className="px-4 py-3.5">Horizon</th>
                  <th className="px-4 py-3.5">Servers</th>
                  <th className="px-4 py-3.5">Data Source</th>
                  <th className="px-4 py-3.5">Overall Status</th>
                  <th className="px-4 py-3.5">Updated</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredProjects.map((project) => {
                  const needsAction =
                    project.overallStatus === "ACTION_REQUIRED";
                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/projects/${project.id}`}
                          className="font-semibold text-slate-900 hover:text-teal-700"
                        >
                          {project.name}
                        </Link>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {project.ownerUnit}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap tabular-nums text-slate-700">
                        {project.forecastYears}{" "}
                        {project.forecastYears === 1 ? "Year" : "Years"}
                        <div className="text-[11px] text-slate-400">
                          {project.lookbackDays}d · {project.peakMetricMode}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap tabular-nums text-slate-700">
                        <span className="font-medium">
                          {project.serverCount}
                        </span>
                        <span className="text-xs text-slate-500">
                          {" "}
                          {project.serverCount === 1 ? "host" : "hosts"}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <DataSourceBadge
                          dataSource={project.dataSource}
                          size="sm"
                        />
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {needsAction ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Upgrade Needed ({project.serversNeedingActionCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            OK
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                        {formatShortDate(project.updatedAt)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/projects/${project.id}`}
                            title="View Forecast"
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                          <Link
                            href={`/projects/${project.id}/edit`}
                            title="Edit Project Criteria"
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                          <a
                            href={`/api/projects/${project.id}/export/pdf`}
                            title="Export Executive PDF Report"
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            PDF
                          </a>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(project)}
                            title="Delete Project"
                            className="inline-flex items-center rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete capacity plan?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget.name}
              </span>
              ? This permanently removes all {deleteTarget.serverCount}{" "}
              associated server records and storage projections.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete Project"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
