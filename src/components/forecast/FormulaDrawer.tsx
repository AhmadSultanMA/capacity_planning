"use client";

import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import type { CapacityPolicyInput } from "@/lib/capacity/types";

interface FormulaDrawerProps {
  policy: CapacityPolicyInput;
}

export function FormulaDrawer({ policy }: FormulaDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 text-teal-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Formula Methodology &amp; Procurement Rounding Reference
            </h2>
            <p className="text-xs text-slate-500">
              Transparent post-release sizing equations (1-server baseline,
              scheduler double-count guard, zero legacy Excel bugs).
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-4 text-xs text-slate-700 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <div className="font-semibold text-slate-900">
                1. Baseline &amp; Compounded Growth (Year 1..
                {policy.forecastYears})
              </div>
              <pre className="overflow-x-auto rounded bg-slate-900 p-2.5 text-[11px] text-slate-100">
{`Current_Avg  = Installed × (Avg% / 100)
Current_Peak = Installed × (Peak% / 100)
Year_y_Peak  = Current_Peak × (1 + Growth% / 100)^y`}
              </pre>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <div className="font-semibold text-slate-900">
                2. Horizon Required Capacity &amp; Gap (Year{" "}
                {policy.forecastYears})
              </div>
              <pre className="overflow-x-auto rounded bg-slate-900 p-2.5 text-[11px] text-slate-100">
{`Unobserved_Batch = (hasScheduler && !alreadyInPeak) ? BatchLoad : 0
Required_Compute = (Year_N_Peak + Unobserved_Batch) / (Target% / 100)
Required_Storage = Year_N_Peak / (${policy.storageTargetPct}% / 100)
Capacity_Gap     = MAX(0, Required - Installed)`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-semibold text-slate-900">
                3. Scheduler Double-Count Guard
              </div>
              <p className="text-slate-600 leading-relaxed">
                Not all servers run scheduled batch jobs. When{" "}
                <code>hasScheduler = false</code>, no batch load is added. When{" "}
                <code>hasScheduler = true</code> and{" "}
                <strong>Already captured in Dynatrace observed peak</strong> is
                checked, the batch load is documented only and excluded from
                additive math to prevent double-counting. Unobserved batch loads
                are divided by Target Utilization ({policy.cpuTargetPct}% CPU /{" "}
                {policy.ramTargetPct}% RAM) to preserve headroom.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-semibold text-slate-900">
                4. Procurement Spec Rounding Rules (1-Server Baseline)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                <li>
                  If <code>Gap === 0</code>: keep current installed spec.
                </li>
                <li>
                  <strong>CPU:</strong> round up to next even core count (min 2
                  Cores).
                </li>
                <li>
                  <strong>RAM:</strong> 4 GB steps up to 32 GB (min 4 GB); 8 GB
                  steps above 32 GB.
                </li>
                <li>
                  <strong>Storage:</strong> 10 GB steps below 100 GB (min 10
                  GB); 50 GB steps at 100 GB and above.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
