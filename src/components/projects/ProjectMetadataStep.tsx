"use client";

import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { WizardMetadataDraft } from "./ProjectWizard";

interface ProjectMetadataStepProps {
  value: WizardMetadataDraft;
  onChange: (next: WizardMetadataDraft) => void;
  onNext: () => void;
}

export function ProjectMetadataStep({
  value,
  onChange,
  onNext,
}: ProjectMetadataStepProps) {
  const [validationError, setValidationError] = useState<string | null>(null);

  function updateField<K extends keyof WizardMetadataDraft>(
    key: K,
    fieldValue: WizardMetadataDraft[K],
  ) {
    setValidationError(null);
    onChange({ ...value, [key]: fieldValue });
  }

  function handleContinue() {
    if (!value.name.trim()) {
      setValidationError("Application / Project Name is required.");
      return;
    }
    if (!value.ownerUnit.trim()) {
      setValidationError("Owner Unit / Division is required.");
      return;
    }
    if (
      !Number.isInteger(value.forecastYears) ||
      value.forecastYears < 1 ||
      value.forecastYears > 5
    ) {
      setValidationError("Forecast Horizon must be between 1 and 5 years.");
      return;
    }
    if (
      value.cpuTargetPct <= 0 ||
      value.cpuTargetPct > 100 ||
      value.ramTargetPct <= 0 ||
      value.ramTargetPct > 100 ||
      value.storageTargetPct <= 0 ||
      value.storageTargetPct > 100
    ) {
      setValidationError(
        "Target Utilization thresholds must be greater than 0% and at most 100%.",
      );
      return;
    }
    setValidationError(null);
    onNext();
  }

  return (
    <div className="space-y-6">
      {/* Core Application Info */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            1. Application Metadata &amp; Ownership
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Identify the application being sized and optional PIC sign-off
            contacts for the executive PDF report.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="projectName"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Application / Project Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="projectName"
              type="text"
              value={value.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g., BSI Mobile & Digital Banking Gateway"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="ownerUnit"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Owner Unit / Division <span className="text-rose-600">*</span>
            </label>
            <input
              id="ownerUnit"
              type="text"
              value={value.ownerUnit}
              onChange={(e) => updateField("ownerUnit", e.target.value)}
              placeholder="e.g., Digital Banking & Channel Operations"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="picAsp"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              PIC ASP
            </label>
            <input
              id="picAsp"
              type="text"
              value={value.picAsp}
              onChange={(e) => updateField("picAsp", e.target.value)}
              placeholder="Optional"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="picIog"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              PIC IOG
            </label>
            <input
              id="picIog"
              type="text"
              value={value.picIog}
              onChange={(e) => updateField("picIog", e.target.value)}
              placeholder="Optional"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="picIdg"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              PIC IDG
            </label>
            <input
              id="picIdg"
              type="text"
              value={value.picIdg}
              onChange={(e) => updateField("picIdg", e.target.value)}
              placeholder="Optional"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="picUser"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              PIC User / Business
            </label>
            <input
              id="picUser"
              type="text"
              value={value.picUser}
              onChange={(e) => updateField("picUser", e.target.value)}
              placeholder="Optional"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>
      </section>

      {/* Horizon, Telemetry Sampling & Policy Overrides */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Forecast Horizon, Telemetry Window &amp; Target Utilization Policy
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Forecast Horizon 1..5 */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Forecast Horizon (1–5 Years)
            </span>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => updateField("forecastYears", yr)}
                  className={`rounded-lg border py-2 text-sm font-semibold tabular-nums transition-colors ${
                    value.forecastYears === yr
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {yr}Y
                </button>
              ))}
            </div>
          </div>

          {/* Lookback Window */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Telemetry Lookback Window
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => updateField("lookbackDays", days)}
                  className={`rounded-lg border py-2 text-sm font-semibold tabular-nums transition-colors ${
                    value.lookbackDays === days
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          {/* Peak Metric Mode */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Peak Aggregation Mode
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "MAX", label: "MAX (Strict)" },
                  { id: "P95", label: "P95 (95th %)" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => updateField("peakMetricMode", mode.id)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                    value.peakMetricMode === mode.id
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Target Utilization Overrides */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="cpuTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              CPU Target Utilization (%)
            </label>
            <input
              id="cpuTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={value.cpuTargetPct}
              onChange={(e) =>
                updateField("cpuTargetPct", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="ramTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              RAM Target Utilization (%)
            </label>
            <input
              id="ramTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={value.ramTargetPct}
              onChange={(e) =>
                updateField("ramTargetPct", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="storageTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Storage Target Utilization (%)
            </label>
            <input
              id="storageTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={value.storageTargetPct}
              onChange={(e) =>
                updateField("storageTargetPct", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="projectNotes"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Planning Notes / Assumptions (Optional)
          </label>
          <textarea
            id="projectNotes"
            rows={2}
            value={value.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            placeholder="e.g., Baseline excludes DR standby nodes; 1-server baseline sizing."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </section>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {validationError}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleContinue}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800"
        >
          Next: Select Hosts
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
