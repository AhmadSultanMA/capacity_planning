"use client";

import { HardDrive, Plus, Trash2 } from "lucide-react";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type { StorageItemForecast } from "@/lib/capacity/types";
import type { WizardStorageItemDraft } from "./ProjectWizard";

interface StorageItemsEditorProps {
  items: WizardStorageItemDraft[];
  forecasts: StorageItemForecast[];
  defaultGrowthPct: number;
  defaultRetentionYears: number | null;
  onChange: (nextItems: WizardStorageItemDraft[]) => void;
}

const STORAGE_CATEGORIES: Array<{
  value: WizardStorageItemDraft["category"];
  label: string;
}> = [
  { value: "OS_MOUNT", label: "OS Mount" },
  { value: "DB_DATA", label: "DB Data" },
  { value: "DOCUMENT", label: "Document" },
  { value: "AUDIT", label: "Audit Trail" },
  { value: "LOG", label: "Logs / WAL" },
  { value: "BACKUP", label: "Backup" },
  { value: "OTHER", label: "Other" },
];

export function StorageItemsEditor({
  items,
  forecasts,
  defaultGrowthPct,
  defaultRetentionYears,
  onChange,
}: StorageItemsEditorProps) {
  function updateItem(
    localKey: string,
    patch: Partial<WizardStorageItemDraft>,
  ) {
    onChange(
      items.map((item) =>
        item.localKey === localKey ? { ...item, ...patch } : item,
      ),
    );
  }

  function removeItem(localKey: string) {
    onChange(items.filter((item) => item.localKey !== localKey));
  }

  function addManualStorageItem() {
    const nextItem: WizardStorageItemDraft = {
      localKey: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: "MANUAL_LOGICAL",
      category: "BACKUP",
      label: "External Backup / Logical Storage",
      installedGb: 500,
      usedAvgPct: 45,
      usedPeakPct: 55,
      growthPct: defaultGrowthPct,
      retentionYears: defaultRetentionYears,
    };
    onChange([...items, nextItem]);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <HardDrive className="h-4 w-4 text-slate-400" />
          <span>Storage Mounts &amp; Logical Storage ({items.length})</span>
        </div>

        <button
          type="button"
          onClick={addManualStorageItem}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Manual Logical Storage
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
          No disk mounts detected for this server. Click &ldquo;Add Manual
          Logical Storage&rdquo; to include DB, Audit, Document, or Backup
          storage.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2">Mount / Item Label</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Installed (GB)</th>
                <th className="px-3 py-2">Avg %</th>
                <th className="px-3 py-2">Peak %</th>
                <th className="px-3 py-2">Growth %/yr</th>
                <th className="px-3 py-2">Retention (Yr)</th>
                <th className="px-3 py-2">Preview</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white tabular-nums">
              {items.map((item, idx) => {
                const isManual = item.source === "MANUAL_LOGICAL";
                const itemForecast = forecasts[idx];
                const peakInvalid = item.usedPeakPct < item.usedAvgPct;

                return (
                  <tr
                    key={item.localKey}
                    className={isManual ? "bg-sky-50/25" : "bg-white"}
                  >
                    <td className="px-3 py-2 min-w-[180px]">
                      {isManual ? (
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            updateItem(item.localKey, { label: e.target.value })
                          }
                          placeholder="e.g., External NAS Backup"
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      ) : (
                        <div>
                          <div className="font-medium text-slate-900">
                            {item.label}
                          </div>
                          <span className="text-[10px] uppercase tracking-wide text-slate-400">
                            {item.source === "DYNATRACE_DISK"
                              ? "Dynatrace Disk"
                              : "Demo Disk"}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2">
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateItem(item.localKey, {
                            category: e.target
                              .value as WizardStorageItemDraft["category"],
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                      >
                        {STORAGE_CATEGORIES.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-2">
                      {isManual ? (
                        <input
                          type="number"
                          min={1}
                          step="10"
                          value={item.installedGb}
                          onChange={(e) =>
                            updateItem(item.localKey, {
                              installedGb: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      ) : (
                        <span className="font-medium text-slate-700">
                          {item.installedGb}
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2">
                      {isManual ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={item.usedAvgPct}
                          onChange={(e) =>
                            updateItem(item.localKey, {
                              usedAvgPct: Number(e.target.value),
                            })
                          }
                          className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      ) : (
                        <span className="text-slate-600">
                          {item.usedAvgPct}%
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2">
                      {isManual ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={item.usedPeakPct}
                          onChange={(e) =>
                            updateItem(item.localKey, {
                              usedPeakPct: Number(e.target.value),
                            })
                          }
                          className={`w-16 rounded border px-2 py-1 text-xs focus:outline-none ${
                            peakInvalid
                              ? "border-rose-400 bg-rose-50 text-rose-900"
                              : "border-slate-200 bg-white text-slate-900 focus:border-teal-600"
                          }`}
                        />
                      ) : (
                        <span className="font-medium text-slate-800">
                          {item.usedPeakPct}%
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step="1"
                        value={item.growthPct}
                        onChange={(e) =>
                          updateItem(item.localKey, {
                            growthPct: Number(e.target.value),
                          })
                        }
                        className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </td>

                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        step="1"
                        value={item.retentionYears ?? ""}
                        onChange={(e) =>
                          updateItem(item.localKey, {
                            retentionYears: e.target.value
                              ? Number(e.target.value)
                              : null,
                          })
                        }
                        placeholder="-"
                        className="w-14 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                      />
                    </td>

                    <td className="px-3 py-2 whitespace-nowrap">
                      {itemForecast ? (
                        itemForecast.status === "EXPAND_STORAGE" ? (
                          <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                            Expand → {itemForecast.recommendedSpecGb} GB (req{" "}
                            {roundToDecimals(itemForecast.requiredGb, 1)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            OK
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-rose-600">
                          Invalid
                        </span>
                      )}
                    </td>

                    <td className="px-2 py-2 text-right">
                      {isManual && (
                        <button
                          type="button"
                          onClick={() => removeItem(item.localKey)}
                          title="Remove manual storage item"
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
